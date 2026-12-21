import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server/index.mjs';
import { createAuth } from '../server/auth.mjs';
import { googleLogin } from '../server/google-login.mjs';

const credentials = { email:'  ESTUDO@example.com  ', password:'test-auth-session-123' };
const registration = { ...credentials, name:'Ana Estuda', confirmation:credentials.password };
const close = app => new Promise(resolve => app.close(resolve));

async function listen(app) {
    await new Promise(resolve => app.listen(0,'127.0.0.1',resolve));
    return 'http://127.0.0.1:'+app.address().port;
}

function send(base, route, body, headers = {}) {
    return fetch(base+'/api/auth/'+route,{
        method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)
    });
}

test('sala ao vivo sincroniza convidados, esconde notas e só aceita comandos do professor anfitrião',{timeout:30000},async()=>{
    const app=createApp({auth:createAuth(':memory:',null),secureCookies:false});
    const base=await listen(app);
    const streams=new AbortController();
    const signal=AbortSignal.any([streams.signal,AbortSignal.timeout(25000)]);
    const request=(path,options)=>fetch(base+'/api/classroom/'+path,options);
    const post=(path,body,cookie)=>fetch(base+'/api/'+path,{
        method:'POST',headers:{'content-type':'application/json',...(cookie&&{cookie})},body:JSON.stringify(body)
    });
    const account=async(label,role)=>{
        const response=await send(base,'register',{...registration,name:label,email:label+'@example.test',role});
        assert.equal(response.status,201);
        return response.headers.get('set-cookie').split(';')[0];
    };
    const eventReader=response=>{
        assert.equal(response.status,200);
        assert.match(response.headers.get('content-type'),/^text\/event-stream/);
        const reader=response.body.getReader(),decode=new TextDecoder();
        let buffer='';
        return async()=>{
            for(;;) {
                const boundary=buffer.indexOf('\n\n');
                if(boundary>=0) {
                    const chunk=buffer.slice(0,boundary);
                    buffer=buffer.slice(boundary+2);
                    const match=chunk.match(/^event: (\w+)\ndata: (.+)$/);
                    if(match)return {event:match[1],data:JSON.parse(match[2])};
                } else {
                    const result=await reader.read();
                    if(result.done)throw new Error('O stream terminou antes do evento esperado.');
                    buffer+=decode.decode(result.value,{stream:true});
                }
            }
        };
    };
    try {
        const host=await account('professor','teacher');
        const other=await account('colega','teacher');
        const guest=await account('aluno','student');
        const item={id:'aula-ao-vivo',title:'Frações',kind:'slides',sections:[
            {title:'Introdução',body:'A metade',notes:'Nota exclusiva do professor.'},
            {title:'Exemplo',body:'Dois quartos'}
        ]};
        assert.equal((await post('study/workspace/materials',{item,previous:null},host)).status,200);
        assert.equal((await post('classroom/host/start',{itemId:item.id,index:0},guest)).status,403);
        assert.equal((await post('classroom/host/start',{itemId:item.id,index:0},other)).status,404);
        const start=await post('classroom/host/start',{itemId:item.id,index:0},host);
        assert.equal(start.status,201);
        const {room}=await start.json();
        assert.match(room.code,/^[\w-]{22}$/);
        assert.equal((await request('host',{headers:{cookie:host}}).then(r=>r.json())).room.code,room.code);
        const invite='guest/'+room.code;
        const publicRoom=await request(invite).then(r=>r.json());
        assert.deepEqual(publicRoom.slide,{title:'Introdução',body:'A metade'});
        assert.equal(publicRoom.deck,undefined);
        const listenToBoard=eventReader(await request(invite+'/events',{signal}));
        assert.equal((await listenToBoard()).data.index,0);
        const move={code:room.code,index:1,revision:0};
        assert.equal((await post('classroom/host/move',move)).status,401);
        assert.equal((await post('classroom/host/move',move,other)).status,409);
        assert.equal((await post('classroom/host/move',move,host)).status,200);
        const next=await listenToBoard();
        assert.equal(next.event,'slide');
        assert.equal(next.data.slide.title,'Exemplo');
        assert.equal(next.data.revision,1);
        assert.equal((await post('classroom/host/move',move,host)).status,409);
        const reconnected=eventReader(await request(invite+'/events',{signal}));
        assert.equal((await reconnected()).data.index,1);
        assert.equal((await post('classroom/host/end',{code:room.code},other)).status,404);
        assert.equal((await post('classroom/host/end',{code:room.code},host)).status,200);
        assert.equal((await listenToBoard()).event,'ended');
        assert.equal((await reconnected()).event,'ended');
        assert.equal((await request(invite)).status,404);
    } finally {streams.abort();await close(app);}
});

test('cadastro publicado verifica o Gmail antes de criar uma conta única',async t=>{
    const oldCloud=process.env.ESTUDYNG_CLOUD;
    process.env.ESTUDYNG_CLOUD='1';
    t.after(()=>{
        if(oldCloud===undefined)delete process.env.ESTUDYNG_CLOUD;
        else process.env.ESTUDYNG_CLOUD=oldCloud;
    });
    const delivery=[];
    const auth=createAuth(':memory:',{available:true,send:async(email,token)=>delivery.push({email,token})});
    const app=createApp({auth,secureCookies:false});
    const base=await listen(app);
    try{
        assert.equal((await send(base,'requestEmail',{email:'aluno@example.com'})).status,400);
        const gmail={...registration,email:'  Aluno@gmail.com  '};
        assert.equal((await send(base,'register',gmail)).status,400);
        assert.equal((await send(base,'requestEmail',gmail)).status,202);
        assert.equal(delivery[0].email,'aluno@gmail.com');
        const verified={...gmail,verificationToken:delivery[0].token};
        assert.equal((await send(base,'register',verified)).status,201);
        assert.equal((await send(base,'register',verified)).status,400);
        assert.equal((await send(base,'requestEmail',{...gmail,email:'ALUNO@GMAIL.COM',role:'teacher'})).status,202);
        assert.equal(delivery.length,1);
    }finally{await close(app);}
});

test('link de acesso é único e a conta de professor tem permissões próprias',async()=>{
    let signup,magic;
    const mailer={available:true,send:async(_email,token)=>{signup=token;},sendLogin:async(_email,token)=>{magic=token;}};
    const auth=createAuth(':memory:',mailer);
    const app=createApp({auth,secureCookies:false});
    const base=await listen(app);
    try {
        await send(base,'requestEmail',{email:credentials.email});
        const created=await send(base,'register',{...registration,verificationToken:signup});
        assert.equal(created.status,201);
        const request=await send(base,'requestLoginLink',{email:credentials.email});
        assert.equal(request.status,202);
        assert.equal((await send(base,'resetPassword',{token:magic,password:credentials.password,confirmation:credentials.password})).status,400);
        const response=await send(base,'loginLink',{token:magic});
        assert.equal(response.status,200);
        assert.equal((await send(base,'loginLink',{token:magic})).status,400);
        const cookie=response.headers.get('set-cookie').split(';')[0];
        const exam=await fetch(base+'/api/study/material',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({kind:'exam',topic:'História'})});
        assert.equal(exam.status,403);
        const worksheet=await fetch(base+'/api/study',{method:'POST',headers:{cookie,'content-type':'application/json'},
            body:JSON.stringify({mode:'worksheet',messages:[{role:'user',content:'Crie uma lista de História.'}]})});
        assert.equal(worksheet.status,403);
        assert.equal((await send(base,'teacher',{role:'manager'},{cookie})).status,404);
        assert.equal((await send(base,'login',{...credentials,role:'teacher'})).status,401);
        const teacher={...registration,email:'professor@gmail.com',role:'teacher'};
        await send(base,'requestEmail',teacher);
        const createdTeacher=await send(base,'register',{...teacher,role:'student',verificationToken:signup});
        assert.equal(createdTeacher.status,201);
        assert.equal((await createdTeacher.json()).user.teacherMode,true);
        assert.equal((await send(base,'login',{...teacher,role:'student'})).status,401);
        const selected=await send(base,'login',teacher);
        assert.equal(selected.status,200);
        const {user}=await selected.json();
        assert.equal(user.role,'student');assert.equal(user.teacherMode,true);
        const headers={cookie:selected.headers.get('set-cookie').split(';')[0]};
        for(const page of ['sala','tutor','apresentacoes','materiais','provas']) {
            const route='/professor/'+page;
            for(const [session,expected] of [[{},'/#/professor/entrar'],[{cookie},'/#/dashboard'],[headers,'/#'+route]]) {
                const response=await fetch(base+route,{headers:session,redirect:'manual'});
                assert.equal(response.headers.get('location'),expected);
                assert.equal(response.headers.get('x-frame-options'),'DENY');
            }
        }
        assert.equal((await fetch(base+'/api/manager/audit',{headers:{cookie}})).status,403);
        assert.equal((await (await fetch(base+'/api/auth/session',{headers:{cookie}})).json()).user.teacherMode,undefined);
        assert.equal((await (await fetch(base+'/api/auth/session',{headers})).json()).user.teacherMode,true);
        assert.equal((await fetch(base+'/api/study/workspace/projects',{headers})).status,403);
        assert.equal((await fetch(base+'/api/study/workspace/sessions',{headers})).status,200);
        const path=base+'/api/study/workspace/materials', share=base+'/api/class-game/share';
        const item={id:'game-1',title:'Frações',kind:'game',sections:[],questions:[{prompt:'Quanto é a metade de 8?',options:['2','4','6'],correct:1,feedback:'Divida 8 por 2.'}]};
        const post=(url,body,session={})=>fetch(url,{method:'POST',headers:{'content-type':'application/json',...session},body:JSON.stringify(body)});
        assert.equal((await post(path,{item,previous:null},{cookie})).status,403);
        assert.equal((await post(path,{item,previous:null},headers)).status,200);
        assert.deepEqual(await (await fetch(path,{headers:{cookie}})).json(),[]);
        assert.equal((await post(share,{itemId:item.id},{cookie})).status,403);
        const {code}=await (await post(share,{itemId:item.id},headers)).json();
        assert.equal((await (await post(share,{itemId:item.id},headers)).json()).code,code);
        const publicPath=base+'/api/class-game/'+code;
        assert.deepEqual(await (await fetch(publicPath)).json(),{title:item.title,questions:[{prompt:item.questions[0].prompt,options:item.questions[0].options}]});
        assert.equal((await post(publicPath,{answers:[1]}).then(response=>response.json())).results[0].passed,true);
        const memory={id:'memory-1',title:'Termos',kind:'memory',rows:[{values:['A','a']},{values:['B','b']}]};
        const quiz={id:'quiz-1',title:'Revisão',kind:'quiz',rows:[1,2].map(n=>({values:[String(n),'A','B','C','D'],correct:n}))};
        for(const game of [memory,quiz])assert.equal((await post(base+'/api/study/workspace/games',{item:game,previous:null},{cookie})).status,200);
        assert.equal((await (await fetch(base+'/api/study/workspace/games',{headers:{cookie}})).json()).length,2);
        const slides={id:'slides-1',title:'Funções',kind:'slides',sections:[{title:'Exemplo',body:'f(x)=2x',layout:'example',image:'https://example.com/photo.webp'}]};
        assert.equal((await post(path,{item:slides,previous:null},headers)).status,200);
        assert.deepEqual((await (await fetch(path,{headers})).json()).find(item=>item.id===slides.id),slides);
    } finally {await close(app);}
});

test('OAuth exige o estado do navegador e restaura conversas e trilhas da conta confirmada',async t=>{
    let token;
    const auth=createAuth(':memory:',{available:true,send:async(_email,value)=>{token=value;}});
    const email='estudante@gmail.com';
    const clientId='qa-oauth.apps.googleusercontent.com', clientSecret='qa-oauth-secret';
    const google=googleLogin({GOOGLE_OAUTH_CLIENT_ID:clientId,GOOGLE_OAUTH_CLIENT_SECRET:clientSecret,ESTUDYNG_PUBLIC_ORIGIN:'https://estudyng.example.test'});
    let identity={email,name:'Estudante',sub:'123456789',email_verified:true};
    let tokenExchanges=0;
    const request=globalThis.fetch;
    t.mock.method(globalThis,'fetch',(url,opts)=>{
        if (url==='https://oauth2.googleapis.com/token') {
            tokenExchanges++;
            assert.equal(opts.body.get('client_secret'),clientSecret);
            assert.match(opts.body.get('code_verifier'),/^[A-Za-z0-9_-]{43}$/);
            return Response.json({access_token:'qa-access-token'});
        }
        if (url==='https://openidconnect.googleapis.com/v1/userinfo') {
            assert.equal(opts.headers.Authorization,'Bearer qa-access-token');
            return Response.json(identity);
        }
        return request(url,opts);
    });
    const app=createApp({auth,secureCookies:false,google});
    const base=await listen(app);
    async function startGoogle(access='') {
        const start=await request(base+'/api/auth/google'+access,{redirect:'manual'});
        const target=new URL(start.headers.get('location'));
        const pending=start.headers.getSetCookie()[0];
        assert.equal(target.origin,'https://accounts.google.com');
        assert.equal(target.searchParams.get('client_id'),clientId);
        assert.equal(target.searchParams.get('redirect_uri'),'https://estudyng.example.test/api/auth/google/callback');
        assert.equal(target.searchParams.get('code_challenge_method'),'S256');
        assert.match(pending,/HttpOnly; Secure; SameSite=Lax/);
        const callback=state=>request(base+'/api/auth/google/callback?'+new URLSearchParams({code:'qa-code',state}),{
            redirect:'manual',headers:{cookie:pending.split(';')[0]}
        });
        return {callback,state:target.searchParams.get('state')};
    }
    try {
        await send(base,'requestEmail',{email});
        const response=await send(base,'register',{...registration,email,verificationToken:token});
        const {user}=await response.json();
        const headers={cookie:response.headers.get('set-cookie').split(';')[0],'content-type':'application/json'};
        const trail={id:'trail-1',title:'Matemática',goal:'Revisar frações',steps:[]};
        const chat={id:'chat-1',title:'Revisão',messages:[{role:'user',text:'O que é uma fração?'}]};
        for (const [kind,item] of [['projects',trail],['sessions',chat]]) {
            const saved=await fetch(base+'/api/study/workspace/'+kind,{method:'POST',headers,body:JSON.stringify({item,previous:null})});
            assert.equal(saved.status,200);
        }
        const teacherAttempt=await startGoogle('?access=teacher');
        assert.equal((await teacherAttempt.callback(teacherAttempt.state)).headers.get('location'),'/#/professor/entrar?google=failed');
        const exchangesBefore=tokenExchanges;
        const {callback,state}=await startGoogle();
        const rejected=await callback('a'.repeat(43));
        assert.equal(rejected.headers.get('location'),'/#/entrar?google=failed');
        assert.equal(tokenExchanges,exchangesBefore);
        const entered=await callback(state);
        assert.equal(entered.headers.get('location'),'/#/dashboard');
        const nextHeaders={cookie:entered.headers.getSetCookie()[1].split(';')[0]};
        const session=await (await fetch(base+'/api/auth/session',{headers:nextHeaders})).json();
        assert.equal(session.user.id,user.id);
        assert.equal(session.user.teacherMode,undefined);
        for (const [kind,item] of [['projects',trail],['sessions',chat]]) {
            const items=await (await fetch(base+'/api/study/workspace/'+kind,{headers:nextHeaders})).json();
            assert.deepEqual(items,[item]);
        }
        identity={...identity,sub:'987456123'};
        const other=await startGoogle();
        const rejectedIdentity=await other.callback(other.state);
        assert.equal(rejectedIdentity.headers.get('location'),'/#/entrar?google=failed');
        assert.equal(rejectedIdentity.headers.getSetCookie().length,1);
    } finally {await close(app);}
});

test('gerência edita e exclui alunos, encerra sessões e consulta auditoria e banco',async()=>{
    const auth=createAuth(':memory:');
    const manager={name:'Gerência de teste',email:'gerencia@example.test',password:'senha-administrativa-123',role:'manager'};
    const {user:admin}=await auth.provisionManager({...manager,confirmation:manager.password});
    const app=createApp({auth,secureCookies:false});
    const base=await listen(app);
    try {
        const student=await send(base,'register',registration);
        const {user}=await student.json();
        const login=await send(base,'login',manager);
        const headers=response=>({cookie:response.headers.get('set-cookie').split(';')[0],'content-type':'application/json'});
        const request=(path,response,body)=>fetch(base+'/api/'+path,{
            headers:response?headers(response):{},...(body&&{method:'POST',body:JSON.stringify(body)})
        });
        assert.equal((await request('manager/health')).status,401);
        assert.equal((await request('manager/audit',student)).status,403);
        assert.equal((await request('manager/accounts/delete',student,{id:user.id,confirmation:user.email})).status,403);
        assert.equal((await request('manager/accounts/delete',login,{id:admin.id,confirmation:admin.email})).status,404);
        assert.equal((await request('manager/accounts/edit',login,{id:user.id,name:'Novo nome'})).status,200);
        const search=await (await request('manager/dashboard?q=novo',login)).json();
        assert.deepEqual(search.accounts.map(profile=>profile.name),['Novo nome']);
        const before=await (await request('manager/health',login)).json();
        assert.equal(before.database.counts.users,2);
        const project={id:'project-test',title:'Projeto',goal:'Estudar',steps:[]};
        assert.equal((await request('study/workspace/projects',student,{item:project,previous:null})).status,200);
        assert.equal((await request('manager/accounts/revoke',login,{id:user.id})).status,200);
        assert.equal((await request('study/workspace/projects',student)).status,401);
        assert.equal((await request('manager/accounts/delete',login,{id:user.id,confirmation:admin.email})).status,404);
        assert.equal((await request('manager/accounts/delete',login,{id:user.id,confirmation:user.email})).status,200);
        const after=await (await request('manager/health',login)).json();
        assert.equal(after.database.counts.users,1);
        assert.equal(after.database.counts.projects,0);
        const audit=await (await request('manager/audit',login)).json();
        assert.deepEqual(audit.events.filter(event=>event.actorId===admin.id).map(event=>event.action).sort(),
            ['manager-login','student-delete','student-edit','student-revoke']);
        assert.equal(audit.events.find(event=>event.action==='student-delete').targetName,null);
    } finally {await close(app);}
});

test('edição de perfil altera somente a conta da sessão e rejeita imagens externas',async()=>{
    const app=createApp({databasePath:':memory:',secureCookies:false});
    const base=await listen(app);
    try {
        const created=await send(base,'register',registration);
        const second=await send(base,'register',{...registration,email:'outra-conta@example.com'});
        const session = response=>({cookie:response.headers.get('set-cookie').split(';')[0]});
        const {user:other}=await second.json();
        const payload={name:'Ana de Lima',avatar:null,avatarIcon:'planet',id:other.id};
        assert.equal((await send(base,'profile',payload)).status,401);
        assert.equal((await send(base,'profile',{...payload,avatar:'https://example.com/photo.jpg'},session(created))).status,400);
        const {user}=await (await send(base,'profile',payload,session(created))).json();
        assert.equal(user.name,'Ana de Lima');
        assert.equal(user.avatarIcon,'planet');
        assert.deepEqual((await (await fetch(base+'/api/auth/session',{headers:session(second)})).json()).user,other);
        const signedIn=await send(base,'login',credentials);
        assert.deepEqual((await signedIn.json()).user,user);
    } finally { await close(app); }
});

test('recuperação usa resposta genérica, link de uso único e encerra sessões anteriores',async()=>{
    let deliverReset;
    const delivery=new Promise(resolve=>{deliverReset=resolve;});
    let verificationToken;
    const mailer={available:true,send:async (_email,token)=>{verificationToken=token;},
        sendReset:async (email,token,role)=>{deliverReset({email,token,role});}};
    const app=createApp({auth:createAuth(':memory:',mailer),secureCookies:false});
    const base=await listen(app);
    try {
        await send(base,'requestEmail',{email:credentials.email});
        const registered=await send(base,'register',{...registration,verificationToken});
        assert.equal(registered.status,201);
        const cookie=registered.headers.get('set-cookie').split(';')[0];
        const existing=await send(base,'requestReset',{email:credentials.email});
        const missing=await send(base,'requestReset',{email:'ausente@example.com'});
        assert.equal(existing.status,202);
        assert.equal(missing.status,202);
        assert.deepEqual(await existing.json(),await missing.json());
        const {token,email,role}=await delivery;
        assert.equal(email,'estudo@example.com');
        assert.equal(role,'student');
        const update={token,password:'nova-senha-estudyng-123',confirmation:'nova-senha-estudyng-123'};
        assert.equal((await send(base,'resetPassword',{...update,confirmation:'errada'})).status,400);
        const outcomes=await Promise.all([send(base,'resetPassword',update),send(base,'resetPassword',update)]);
        assert.deepEqual(outcomes.map(response=>response.status).sort(),[200,400]);
        assert.deepEqual(await (await fetch(base+'/api/auth/session',{headers:{cookie}})).json(),{user:null,emailVerification:true,passwordRecovery:true});
        assert.equal((await send(base,'login',credentials)).status,401);
        assert.equal((await send(base,'login',{...credentials,password:update.password})).status,200);
    } finally { await close(app); }
});

test('conversas e projetos pertencem à conta e preservam gravações concorrentes', async () => {
    const app = createApp({databasePath:':memory:',secureCookies:false});
    const base = await listen(app);
    try {
        const owner = await send(base,'register',registration);
        const other = await send(base,'register',{...registration,email:'outro-aluno@example.com'});
        const headers = response => ({cookie:response.headers.get('set-cookie').split(';')[0],'content-type':'application/json'});
        const path = base+'/api/study/workspace/';
        const request = (kind, response, body) => fetch(path+kind,{
            headers:headers(response),...(body && {method:'POST',body:JSON.stringify(body)})
        });
        const session = {id:'conversation-1',title:'Fotossíntese',projectId:'project-1',messages:[{role:'user',text:'Como funciona?',researchQuery:'fotossíntese'}]};
        const project = {id:'project-1',title:'Ciências',goal:'Prova',steps:[{id:'first',title:'Fotossíntese',done:false}]};
        assert.equal((await fetch(path+'sessions')).status,401);
        assert.equal((await request('sessions',owner,{item:session,previous:null})).status,200);
        assert.equal((await request('projects',owner,{item:project,previous:null})).status,200);
        assert.deepEqual(await (await request('sessions',owner)).json(),[session]);
        assert.deepEqual(await (await request('projects',other)).json(),[]);
        assert.deepEqual(await (await request('sessions',other)).json(),[]);
        const updated = {...project,steps:[{...project.steps[0],done:true}]};
        assert.equal((await request('projects',owner,{item:updated,previous:JSON.stringify(project)})).status,200);
        assert.equal((await request('projects',owner,{item:{...project,title:'Atrasado'},previous:JSON.stringify(project)})).status,409);
        assert.deepEqual(await (await request('projects',owner)).json(),[updated]);
    } finally {
        await close(app);
    }
});

test('cadastro, sessão persistente, rotas protegidas, expiração e logout', async () => {
    const directory = mkdtempSync(join(tmpdir(),'estudyng-auth-test-'));
    const databasePath = join(directory,'accounts.sqlite');
    let app = createApp({ databasePath, secureCookies:false });
    let base = await listen(app);
    try {
        for (const endpoint of ['exercises','study/status','study','run','grade','solution']) {
            assert.equal((await fetch(base+'/api/'+endpoint)).status,401);
        }
        const blockedPage = await fetch(base+'/trilhas/sintaxe/basico',{redirect:'manual'});
        assert.equal(blockedPage.status,302);
        assert.equal(blockedPage.headers.get('location'),'/#/entrar');
        assert.equal((await send(base,'register',{...registration,confirmation:'diferente'})).status,400);
        assert.equal((await send(base,'register',registration,{origin:'https://example.com'})).status,403);

        const created = await send(base,'register',registration);
        assert.equal(created.status,201);
        const {user} = await created.json();
        assert.deepEqual(Object.keys(user).sort(),['email','id','name','role']);
        assert.equal(user.role,'student');
        assert.equal(user.email,'estudo@example.com');
        const header = created.headers.get('set-cookie');
        assert.match(header,/HttpOnly; SameSite=Lax; Max-Age=1209600/);
        assert.doesNotMatch(header,/; Secure/);
        const cookie = header.split(';')[0];
        const headers = {cookie};
        assert.equal((await send(base,'register',{...registration,email:user.email})).status,409);
        const wrong = await send(base,'login',{...credentials,password:'senha-errada'});
        const unknown = await send(base,'login',{...credentials,email:'outro@example.com'});
        assert.equal(wrong.status,401);
        assert.equal(unknown.status,401);
        assert.deepEqual(await wrong.json(),await unknown.json());

        await close(app);
        app=createApp({databasePath,secureCookies:false});
        base=await listen(app);
        assert.deepEqual(await (await fetch(base+'/api/auth/session',{headers})).json(),{user});
        const privatePage=await fetch(base+'/trilhas/sintaxe/basico',{headers,redirect:'manual'});
        assert.equal(privatePage.headers.get('location'),'/#/trilhas/sintaxe/basico');
        assert.equal((await fetch(base+'/api/exercises',{headers})).status,200);
        const signedOut=await send(base,'logout',{},headers);
        assert.match(signedOut.headers.get('set-cookie'),/Max-Age=0/);
        assert.deepEqual(await (await fetch(base+'/api/auth/session',{headers})).json(),{user:null});
        assert.equal((await fetch(base+'/api/exercises',{headers})).status,401);
        const signedIn=await send(base,'login',credentials);
        assert.equal(signedIn.status,200);
        const newCookie=signedIn.headers.get('set-cookie').split(';')[0];
        assert.notEqual(newCookie,cookie);
        const inspect = new DatabaseSync(databasePath);
        try {
            const stored=inspect.prepare('SELECT password_hash,password_salt FROM users WHERE id=?').get(user.id);
            assert.equal(stored.password_hash.length,64);
            assert.equal(stored.password_salt.length,16);
            assert.notEqual(inspect.prepare('SELECT token_hash FROM sessions').get().token_hash,newCookie.split('=')[1]);
            inspect.prepare('UPDATE sessions SET expires_at=?').run(Date.now()-1);
        } finally { inspect.close(); }
        assert.deepEqual(await (await fetch(base+'/api/auth/session',{headers:{cookie:newCookie}})).json(),{user:null});
    } finally {
        if (app.listening) await close(app);
        unlinkSync(databasePath);
        rmdirSync(directory);
    }
});

test('limita tentativas e emite cookie Secure com HTTPS configurado', async () => {
    const app=createApp({databasePath:':memory:',secureCookies:true});
    const base=await listen(app);
    try {
        const created=await send(base,'register',registration);
        assert.match(created.headers.get('set-cookie'),/; Secure$/);
        for (let count=0;count<5;count++) {
            assert.equal((await send(base,'login',{...credentials,password:'incorreta'})).status,401);
        }
        assert.equal((await send(base,'login',credentials)).status,429);
    } finally { await close(app); }
});

test('cadastro exige link de e-mail válido e consome o token uma única vez', async () => {
    const delivered=[];
    const auth=createAuth(':memory:',{available:true,send:async(email,token)=>{delivered.push({email,token});}});
    const app=createApp({auth,secureCookies:false});
    const base=await listen(app);
    try {
        assert.deepEqual(await (await fetch(base+'/api/auth/session')).json(),{user:null,emailVerification:true});
        assert.equal((await send(base,'register',registration)).status,400);
        const requested=await send(base,'requestEmail',{email:credentials.email});
        assert.equal(requested.status,202);
        assert.deepEqual(await requested.json(),{ok:true});
        assert.equal(delivered[0].email,'estudo@example.com');
        assert.equal((await send(base,'login',credentials)).status,401);
        assert.equal((await send(base,'requestEmail',{email:credentials.email})).status,202);
        assert.equal(delivered.length,1);

        const registered=await send(base,'register',{
            ...registration,email:'outro@example.com',verificationToken:delivered[0].token
        });
        assert.equal(registered.status,201);
        assert.equal((await registered.json()).user.email,'estudo@example.com');
        assert.equal((await send(base,'register',{...registration,verificationToken:delivered[0].token})).status,400);
    } finally { await close(app); }
});

test('aplica o perfil de aluno ao banco legado e mantém as sessões', async () => {
    const directory = mkdtempSync(join(tmpdir(),'estudyng-migration-test-'));
    const databasePath = join(directory,'accounts.sqlite');
    const db = new DatabaseSync(databasePath);
    db.exec(
        'CREATE TABLE users (id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_salt BLOB NOT NULL,password_hash BLOB NOT NULL,created_at INTEGER NOT NULL);' +
        'CREATE TABLE sessions (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL);' +
        'CREATE TABLE auth_attempts (bucket TEXT PRIMARY KEY,hits INTEGER NOT NULL,expires_at INTEGER NOT NULL); PRAGMA user_version=1'
    );
    db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?)').run('original','Aluno Antigo','old@example.com',Buffer.alloc(16),Buffer.alloc(64),123);
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run('original-session','original',Date.now()+60000);
    db.close();
    const auth = createAuth(databasePath);
    try {
        const record = (await auth.managerDashboard(1)).accounts[0];
        assert.equal(record.id,'original');
        assert.equal(record.role,'student');
        assert.equal(record.sessions,1);
        assert.equal(record.online,false);
    } finally {
        auth.close();
        unlinkSync(databasePath);
        rmdirSync(directory);
    }
});

test('somente gerente consulta perfis e somente aluno usa os recursos de estudo', async () => {
    const directory = mkdtempSync(join(tmpdir(),'estudyng-roles-test-'));
    const databasePath = join(directory,'accounts.sqlite');
    const manager = {...registration,name:'Gerência Estudyng',email:'gerencia@example.com'};
    const auth = createAuth(databasePath);
    try { assert.equal((await auth.provisionManager(manager)).user.role,'manager'); }
    finally { auth.close(); }
    const app = createApp({databasePath,secureCookies:false});
    const base = await listen(app);
    try {
        assert.equal((await fetch(base+'/gerente',{redirect:'manual'})).headers.get('location'),'/#/gerente/entrar');
        const registered=await send(base,'register',{...registration,role:'manager'});
        assert.equal(registered.status,201);
        assert.equal((await registered.json()).user.role,'student');
        assert.equal((await send(base,'login',{...credentials,role:'manager'})).status,401);
        assert.equal((await send(base,'login',manager)).status,401);
        const studentCookie=registered.headers.get('set-cookie').split(';')[0];
        assert.equal((await fetch(base+'/api/manager/dashboard',{headers:{cookie:studentCookie}})).status,403);
        assert.equal((await fetch(base+'/api/manager/dashboard')).status,401);
        assert.equal((await fetch(base+'/api/exercises',{headers:{cookie:studentCookie}})).status,200);
        const signedIn = await send(base,'login',{...manager,role:'manager'});
        assert.equal(signedIn.status,200);
        const cookie=signedIn.headers.get('set-cookie').split(';')[0];
        assert.equal((await fetch(base+'/api/exercises',{headers:{cookie}})).status,403);
        assert.equal((await fetch(base+'/api/run',{method:'POST',headers:{cookie,'content-type':'application/json'},body:'{}'})).status,403);
        assert.equal((await fetch(base+'/ide',{headers:{cookie},redirect:'manual'})).headers.get('location'),'/#/gerente/painel');
        const report=await (await fetch(base+'/api/manager/dashboard',{headers:{cookie}})).json();
        assert.deepEqual(report.totals,{totalAccounts:2,students:1,teachers:0,onlineAccounts:2,activeSessions:2});
        assert.deepEqual(report.accounts.map(row=>row.role).sort(),['manager','student']);
        assert.ok(report.accounts.every(row=>row.online && row.sessions===1));
        assert.doesNotMatch(JSON.stringify(report),/password_hash|password_salt|token_hash/);
        await send(base,'logout',{},{cookie:studentCookie});
        const updated=await (await fetch(base+'/api/manager/dashboard',{headers:{cookie}})).json();
        assert.equal(updated.totals.onlineAccounts,1);
        assert.equal(updated.accounts.find(row=>row.role==='student').online,false);
    } finally {
        await close(app);
        unlinkSync(databasePath);
        rmdirSync(directory);
    }
});
