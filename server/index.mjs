import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { byId, publicCatalog } from './catalog.mjs';
import { runJava, grade, validateFiles } from './runner.mjs';
import { studyProvider, studyReply, studyStatus } from './study.mjs';
import { findStudySources } from './study-sources.mjs';
import { generateMaterial } from './study-material.mjs';
import { createAuth, createPostgresAuth, sessionCookie } from './auth.mjs';
import { serveJavaBrowser } from './java-browser.mjs';

const dist = fileURLToPath(new URL('../dist',import.meta.url));
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.woff2':'font/woff2','.gz':'application/gzip'};
const json = (res,status,data)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(data));

async function readBody(req, maxBytes = 450000) {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
        length+=chunk.length;
        if (length>maxBytes) throw new RangeError('Envio grande demais.');
        chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const privatePage = /^\/(?:dashboard|java|trilhas|exercicios|uml|ide|papel|simulados|consulta|tutor|erros|plano|desempenho|experiencias|pro|jogos|materiais|professor)(?:\/[A-Za-z0-9_-]+)*\/?$/;

function validateStudyItem(kind, item) {
    if (!item || typeof item.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(item.id) ||
        typeof item.title !== 'string' || !item.title.trim() || item.title.length > 100) return false;
    if (kind==='materials') return ['slides','guide','video','exam','quiz'].includes(item.kind) &&
        Array.isArray(item.sections)&&item.sections.length<=8&&item.sections.every(section=>typeof section?.title==='string'&&typeof section.body==='string') &&
        (item.questions===undefined||(Array.isArray(item.questions)&&item.questions.length<=10&&item.questions.every(question=>
            typeof question?.prompt==='string'&&typeof question.feedback==='string'&&Array.isArray(question.options)&&question.options.every(option=>typeof option==='string')&&Number.isInteger(question.correct))));
    if (kind === 'projects') return typeof item.goal === 'string' && item.goal.length <= 300 &&
        Array.isArray(item.steps) && item.steps.length <= 30 &&
        item.steps.every(step=>step && typeof step.id === 'string' && typeof step.done === 'boolean' &&
            typeof step.title === 'string' && step.title.length <= 140);
    return Array.isArray(item.messages) && item.messages.length <= 160 && item.messages.every(message=>
        message && ['user','assistant'].includes(message.role) && typeof message.text === 'string' &&
        (!message.research || (Array.isArray(message.research.results) && message.research.results.every(result=>
            result && typeof result.url === 'string' && /^https?:\/\//i.test(result.url)))));
}

function createProviderProbe() {
    let last=null;
    let inFlight=null;
    return async function probe() {
        if (inFlight) return inFlight;
        if (last && Date.now()-last.checkedAt<60000) return last;
        const signal=AbortSignal.timeout(12000);
        const provider=studyProvider();
        const ai=provider==='library'?Promise.resolve('not-configured'):(async()=>{
            try {
                const reply=await studyReply({mode:'chat',messages:[{role:'user',content:'Responda apenas com a palavra pronto.'}]},signal);
                return reply.text && reply.source!=='library' ? 'ok' : 'unavailable';
            } catch(error) {
                return ['AI_LIMIT','GROQ_LIMIT'].includes(error.code)?'limited':'unavailable';
            }
        })();
        const sources=findStudySources('fotossíntese',signal).then(result=>({
            wikipedia:result.results.some(item=>item.provider==='Wikipédia'),
            crossref:result.results.some(item=>item.provider==='Crossref')
        })).catch(()=>({wikipedia:false,crossref:false}));
        inFlight=Promise.all([ai,sources]).then(([ai,result])=>last={ai,...result,checkedAt:Date.now()})
            .finally(()=>{inFlight=null;});
        return inFlight;
    };
}

export function createApp({ databasePath, auth = createAuth(databasePath), secureCookies = process.env.ESTUDYNG_HTTPS === '1' } = {}) {
    const probe=createProviderProbe();
    const app = createServer(async(req,res)=>{
        try {
            const url = new URL(req.url,'http://localhost');
            const path = url.pathname;
            const secure = secureCookies || Boolean(req.socket.encrypted);
            if (path==='/healthz' && req.method==='GET') return json(res,200,{ok:true});
            if (path.startsWith('/api/')) {
                if (path==='/api/auth/session' && req.method==='GET') return json(res,200,{
                    user:await auth.user(req), ...(auth.emailVerification && {emailVerification:true}),
                    ...(auth.passwordRecovery && {passwordRecovery:true}), ...(auth.emailLogin&&{emailLogin:true})
                });
                const authAction = req.method==='POST' && path.match(/^\/api\/auth\/(register|login|logout|requestEmail|requestReset|resetPassword|requestLoginLink|loginLink)$/)?.[1];
                const profile = path==='/api/auth/profile' && req.method==='POST';
                const managerRoute=path.startsWith('/api/manager/');
                const studyKind = path.match(/^\/api\/study\/workspace\/(sessions|projects|materials)$/)?.[1];
                let user;
                if (!authAction) {
                    user = await auth.user(req);
                    if (!user) return json(res,401,{error:'Entre para continuar.'});
                    if (managerRoute && user.role!=='manager') return json(res,403,{error:'Acesso exclusivo da gerência.'});
                    if (managerRoute && req.method==='GET') {
                        const page=Number(url.searchParams.get('page')??'1');
                        if (path==='/api/manager/dashboard') return json(res,200,await auth.managerDashboard(page,url.searchParams.get('q')??''));
                        if (path==='/api/manager/audit') return json(res,200,await auth.managerAudit(page));
                        if (path==='/api/manager/health') return json(res,200,{
                            database:await auth.databaseHealth(),provider:studyProvider(),brevo:auth.passwordRecovery,
                            browserJava:process.env.ESTUDYNG_JAVA_DISABLED==='1',checkedAt:Date.now()
                        });
                    }
                    if (user.role==='manager' && !profile && !managerRoute) return json(res,403,{error:'O perfil de gerente tem acesso apenas ao painel da gerência.'});
                }
                if (path==='/api/exercises' && req.method==='GET') return json(res,200,publicCatalog);
                if (path==='/api/study/status' && req.method==='GET') return json(res,200,await studyStatus());
                if (studyKind && req.method==='GET') return json(res,200,await auth.studyItems(user.id,studyKind));
                if (req.method!=='POST') return json(res,404,{error:'Rota indisponível.'});
                const origin = req.headers.origin;
                const ownOrigin = (secure?'https://':'http://') + req.headers.host;
                if (req.headers['sec-fetch-site']==='cross-site' || (origin && origin!==ownOrigin) ||
                    !/^application\/json\b/.test(req.headers['content-type']??'')) {
                    return json(res,403,{error:'Envie JSON a partir do Estudyng.'});
                }
                const body=await readBody(req,authAction||managerRoute?8192:profile?65536:studyKind?2500000:undefined);
                if (!body || typeof body!=='object' || Array.isArray(body)) throw new TypeError('Envio inválido.');
                if (authAction==='logout') {
                    await auth.revoke(req);
                    res.setHeader('Set-Cookie',sessionCookie(null,secure));
                    return json(res,200,{user:null});
                }
                if (authAction) {
                    const result = await auth[authAction](req,body);
                    if (result.error) return json(res,result.status,{error:result.error});
                    if (['requestEmail','requestReset','requestLoginLink'].includes(authAction)) return json(res,202,{ok:true});
                    if (authAction==='resetPassword') {
                        res.setHeader('Set-Cookie',sessionCookie(null,secure));
                        return json(res,200,{ok:true});
                    }
                    res.setHeader('Set-Cookie',sessionCookie(result.token,secure));
                    return json(res,authAction==='register'?201:200,{user:result.user});
                }
                if (path==='/api/auth/teacher') return json(res,200,{user:await auth.enableTeacher(user.id)});
                if (path==='/api/study/material') {
                    const request=new AbortController();
                    res.once('close',()=>{if(!res.writableEnded)request.abort();});
                    try {
                        const material=await generateMaterial(body,user.teacherEnabled,request.signal);
                        return material?json(res,200,material):json(res,403,{error:'Ative a área do professor para gerar avaliações.'});
                    } catch(error) {
                        if(request.signal.aborted)return;
                        if(error instanceof TypeError)throw error;
                        console.error('Materiais:',error.code??error.name);
                        return json(res,503,{error:'Não foi possível gerar o material agora. Tente novamente em instantes.'});
                    }
                }
                if (profile) {
                    const result=await auth.updateProfile(user.id,body);
                    return json(res,result.status,result.error?{error:result.error}:{user:result.user});
                }
                if (managerRoute) {
                    const action=path.match(/^\/api\/manager\/accounts\/(edit|delete|revoke)$/)?.[1];
                    if (action) {
                        const result=await auth.manageStudent(user.id,action,body);
                        return json(res,result.status,result.error?{error:result.error}:{ok:true});
                    }
                    if(path==='/api/manager/probe') return json(res,200,await probe());
                    return json(res,404,{error:'Rota indisponível.'});
                }
                if (path==='/api/study') {
                    const request=new AbortController();
                    res.once('close',()=>{if (!res.writableEnded) request.abort();});
                    try { return json(res,200,await studyReply(body,request.signal)); }
                    catch (error) {
                        if (request.signal.aborted) return;
                        if (error instanceof TypeError) throw error;
                        if (error.code==='AI_LIMIT' || error.code==='GROQ_LIMIT') return json(res,429,{error:'A cota da IA na nuvem foi atingida. Tente novamente mais tarde.'});
                        console.error('Tutor:', error.message);
                        const errorMessage = studyProvider()==='local-ai'
                            ? 'A IA local não concluiu a atividade. Confirme que o Ollama está rodando e tente com um pedido mais curto.'
                            : 'A IA de estudos está indisponível. Tente novamente em instantes.';
                        return json(res,503,{error:errorMessage});
                    }
                }
                if (studyKind) {
                    const { item, previous } = body;
                    if (!validateStudyItem(studyKind,item) || (previous !== null && typeof previous !== 'string'))
                        return json(res,400,{error:'Dados de estudo inválidos.'});
                    return await auth.saveStudyItem(user.id,studyKind,item,previous)
                        ? json(res,200,{ok:true})
                        : json(res,409,{error:'Este item foi alterado em outro dispositivo. Atualize a página para ver a versão salva.'});
                }
                const exercise=byId.get(body.id);
                if (path==='/api/solution' && exercise) return json(res,200,exercise.solution);
                if (path==='/api/run') {
                    const {files,input='',entry='Main'}=body;
                    validateFiles(files,input,entry);
                    return json(res,200,await runJava(files,input,entry));
                }
                if (path==='/api/grade' && exercise) {
                    validateFiles(body.files);
                    return json(res,200,await grade(exercise,body.files,body.mode==='public'?'public':'all'));
                }
                return json(res,404,{error:'Exercício ou rota não encontrado.'});
            }
            if (req.method!=='GET' && req.method!=='HEAD') return json(res,405,{error:'Método inválido.'});
            if (process.env.ESTUDYNG_JAVA_DISABLED === '1' && await serveJavaBrowser(req,res,path,secure)) return;
            const managerPage = /^\/gerente(?:\/(?:entrar|painel))?\/?$/.test(path);
            if (privatePage.test(path) || path==='/entrar' || path==='/cadastro' || managerPage) {
                const user = await auth.user(req);
                let target;
                if (user?.role==='manager') target='/gerente/painel';
                else if (managerPage) target=user?'/dashboard':'/gerente/entrar';
                else target=user || path==='/cadastro'?path.replace(/\/$/,''):'/entrar';
                return res.writeHead(302,{Location:'/#'+target,'Cache-Control':'no-store'}).end();
            }
            const decoded=decodeURIComponent(path);
            const filename=resolve(dist,'.'+(extname(decoded)?decoded:'/index.html'));
            if (!filename.startsWith(dist+sep)) return json(res,404,{error:'Arquivo indisponível.'});
            try {
                const body=await readFile(filename);
                const headers = {'Content-Type':mime[extname(filename)]??'application/octet-stream','X-Content-Type-Options':'nosniff'};
                if (filename.endsWith('.html')) {
                    headers['Cache-Control']='no-cache';
                    headers['Referrer-Policy']='no-referrer';
                }
                return res.writeHead(200,headers).end(req.method==='GET'?body:undefined);
            } catch(e) {
                if (e.code!=='ENOENT' && e.code!=='EISDIR') throw e;
                return json(res,404,{error:'Arquivo não encontrado. Gere o frontend com npm run build.'});
            }
        } catch(error) {
            if (error instanceof TypeError || error instanceof SyntaxError || error instanceof URIError || error instanceof RangeError)
                return json(res,error instanceof RangeError?413:400,{error:error instanceof SyntaxError?'JSON inválido.':error.message});
            console.error(error);
            return json(res,503,{error:'Executor ocupado ou indisponível. Tente novamente.'});
        }
    });
    app.on('close',async()=>{
        try { await auth.close(); }
        catch (error) { console.error('Erro ao fechar o banco:',error.code ?? 'falha de conexão'); }
    });
    return app;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
    try { loadEnvFile(fileURLToPath(new URL('../.env',import.meta.url))); }
    catch (error) { if (error.code!=='ENOENT') throw error; }
    const port=Number(process.env.PORT||3000);
    const host=process.env.ESTUDYNG_HOST || '127.0.0.1';
    const databaseUrl=process.env.DATABASE_URL?.trim();
    if (process.env.ESTUDYNG_CLOUD==='1' && (!databaseUrl || !['cloudflare','groq'].includes(studyProvider()))) {
        throw new Error('Configure DATABASE_URL e as credenciais da Cloudflare Workers AI ou da Groq para iniciar a edição na nuvem.');
    }
    const auth=databaseUrl ? await createPostgresAuth(databaseUrl) : undefined;
    const managerEmail=process.env.ESTUDYNG_MANAGER_BOOTSTRAP_EMAIL?.trim();
    if (auth && managerEmail) {
        if (await auth.ensureManager(managerEmail)) console.log('A conta de gerência configurada está disponível.');
        else console.error('A conta de gerência não pôde ser ativada com a configuração informada.');
    }
    createApp({auth}).listen(port,host,()=>console.log('Estudyng ativo na porta '+port));
}
