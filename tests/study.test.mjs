import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.mjs';
import { localReply, studyReply } from '../server/study.mjs';
import { findStudySources } from '../server/study-sources.mjs';
import { generateMaterial } from '../server/study-material.mjs';

const request = (mode, content) => ({ mode, messages: [{ role: 'user', content }] });

test('treino com anexo descarta o gabarito repetido no texto livre do provedor',async t=>{
    const credentials={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_AI_TOKEN:'simulado'};
    for(const [key,value] of Object.entries(credentials)) {
        const previous=process.env[key];
        t.after(()=>{if(previous===undefined)delete process.env[key];else process.env[key]=previous;});
        process.env[key]=value;
    }
    const questions=[{prompt:'Qual código aparece no arquivo?',options:['JATO 714','JATO 715'],correct:0,feedback:'O arquivo identifica a amostra como JATO 714.'}];
    t.mock.method(globalThis,'fetch',async (_url,init)=>{
        const payload=JSON.parse(init.body);
        assert.match(payload.messages[0].content,/explicação exclusivamente em feedback/);
        assert.match(payload.messages.at(-1).content,/JATO 714/);
        return Response.json({success:true,result:{response:JSON.stringify({text:'Gabarito: alternativa A. '+questions[0].feedback,questions})}});
    });
    const result=await studyReply({...request('quiz','Crie questões com gabarito'),context:{document:{kind:'image',passages:[{page:1,text:'Código JATO 714'}]}}});
    assert.equal(result.text,'Responda a cada questão para ver a correção.');
    assert.deepEqual(result.questions,questions);
});

test('biblioteca local oferece correção, plano e continuidade do tema', async t => {
    const original = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    t.after(() => {
        if (original !== undefined) process.env.OPENAI_API_KEY = original;
    });
    const app = createApp({databasePath:':memory:'});
    await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
    t.after(() => app.close());
    const base = 'http://127.0.0.1:' + app.address().port;
    const registration = await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({name:'Estudante',email:'tutor@example.com',password:'teste-tutor-1',confirmation:'teste-tutor-1'})});
    assert.equal(registration.status,201);
    const cookie=registration.headers.get('set-cookie').split(';')[0];
    const url = base+'/api/study';
    assert.deepEqual(await (await fetch(url + '/status',{headers:{cookie}})).json(), { source: 'library' });
    const send = body => fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body)
    });
    const quizResponse = await send(request('quiz', 'Herança em Java'));
    assert.equal(quizResponse.status, 200);
    const quiz = await quizResponse.json();
    assert.equal(quiz.source, 'library');
    assert.equal(quiz.questions.length, 2);
    assert.equal(quiz.questions[0].options[quiz.questions[0].correct], 'A de Circulo');
    const planResponse = await send({
        mode: 'plan', messages: [
            { role: 'user', content: 'Herança em Java' }, { role: 'assistant', content: quiz.text },
            { role: 'user', content: 'Tenho 20 minutos' }
        ]
    });
    assert.match((await planResponse.json()).text, /20 minutos.*herança/);
    const track=await fetch(url+'/material',{
        method:'POST',headers:{'content-type':'application/json',cookie},
        body:JSON.stringify({kind:'trail',topic:'Fotossíntese'})
    });
    assert.equal(track.status,200);
    const draft=await track.json();
    assert.equal(draft.source,'library');
    assert.equal(draft.sections.length,3);
    assert.match(draft.sections[0].body,/fotossíntese/i);
    assert.equal((await send(request('quiz', ' '))).status, 400);
    assert.equal((await send(request('unknown', 'Java'))).status, 400);
});

test('prova no Workers AI recupera uma geração incompleta e mantém o gabarito',async t=>{
    const settings={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_AI_TOKEN:'simulado'};
    for(const [key,value] of Object.entries(settings)) {
        const previous=process.env[key];
        t.after(()=>{if(previous===undefined)delete process.env[key];else process.env[key]=previous;});
        process.env[key]=value;
    }
    const questions=[
        {prompt:'Qual organela realiza a fotossíntese?',options:['Mitocôndria','Cloroplasto'],correct:1,feedback:'O cloroplasto capta a luz.'},
        {prompt:'Explique a conversão de energia no processo.',options:[],correct:-1,feedback:'Identifique luz e energia química.'},
        {prompt:'Qual gás é consumido?',options:['Oxigênio','Dióxido de carbono'],correct:1,feedback:'O carbono entra no processo pelo CO₂.'}
    ];
    let attempts=0;
    t.mock.method(globalThis,'fetch',async (_url,init)=>{
        const body=JSON.parse(init.body);
        assert.equal(body.response_format.json_schema.properties.questions.type,'array');
        const result=attempts++===0?questions.slice(0,2):questions;
        return Response.json({success:true,result:{response:JSON.stringify({questions:result})}});
    });
    const exam=await generateMaterial({kind:'exam',topic:'Fotossíntese',quantity:3,style:'mixed'},true);
    assert.equal(attempts,2);
    assert.equal(exam.questions[0].options[exam.questions[0].correct],'Cloroplasto');
    assert.deepEqual(exam.questions[1],questions[1]);
    assert.equal(exam.questions[2].options[exam.questions[2].correct],'Dióxido de carbono');
});

test('provedor recebe contexto adaptativo e devolve perguntas estruturadas', async t => {
    const original = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'mock-for-test';
    t.after(() => {
        if (original === undefined) delete process.env.OPENAI_API_KEY;
        else process.env.OPENAI_API_KEY = original;
    });
    const questions = [{ prompt: 'Quanto é 1/2 de 30?', options: ['15', '20'], correct: 0, feedback: 'Divida por dois.' }];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        assert.equal(url, 'https://api.openai.com/v1/responses');
        const body = JSON.parse(init.body);
        assert.equal(body.store, false);
        assert.match(body.instructions, /intermediário.*1 de 3/);
        assert.equal(body.input[0].content, 'Frações');
        assert.equal(body.text.format.type, 'json_schema');
        return Response.json({
            output: [{ type: 'message', content: [
                { type: 'output_text', text: JSON.stringify({ text: 'Pratique frações.', questions }) }
            ] }]
        });
    });
    const result = await studyReply({
        ...request('quiz', 'Frações'), context: { level: 'intermediário', correct: 1, total: 3 }
    });
    assert.deepEqual(result, { source: 'ai', text: 'Responda a cada questão para ver a correção.', questions });
});

test('biblioteca oferece atividades escolares e universitárias sem misturar matérias', () => {
    for (const [prompt, expected] of [
        ['Frações para o 6º ano', /frações/i],
        ['Função quadrática para o ensino médio', /função quadrática/i],
        ['Derivadas para Cálculo I', /derivadas/i],
        ['Herança genética', /genética/i]
    ]) {
        const result = localReply('worksheet', request('worksheet', prompt).messages);
        assert.match(result.text, expected);
        assert.equal(result.questions.length, 2);
        assert.ok(result.questions.every(question => question.options[question.correct] && question.feedback));
    }
    const context = [...request('quiz', 'Herança em Java').messages, { role:'user', content:'Explique orbitais moleculares' }];
    assert.equal(localReply('quiz', context).questions.length, 0);
});

test('lista de professor aceita questões discursivas e envia a etapa da turma', async t => {
    const original = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'mock-for-test';
    t.after(() => {
        if (original === undefined) delete process.env.OPENAI_API_KEY;
        else process.env.OPENAI_API_KEY = original;
    });
    const questions = [
        { prompt:'Quanto é 1/2 de 20?', options:['10','20'], correct:0, feedback:'Divida 20 por dois.' },
        { prompt:'Explique como comparar 3/4 e 2/3.', options:[], correct:-1, feedback:'Use o denominador 12 e compare 9/12 com 8/12.' },
        { prompt:'Desenhe uma representação de 1/4.', options:[], correct:-1, feedback:'Divida um inteiro em quatro partes iguais e marque uma.' }
    ];
    t.mock.method(globalThis, 'fetch', async (_url, init) => {
        const body = JSON.parse(init.body);
        assert.match(body.instructions, /Ensino fundamental brasileiro/);
        assert.match(body.instructions, /exatamente 3 questões/);
        return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({text:'Lista de frações',questions})}]}]});
    });
    const result = await studyReply({...request('worksheet', 'Frações para o 6º ano'),context:{stage:'fundamental',quantity:3}});
    assert.deepEqual(result, {text:'Lista de frações',questions,source:'ai'});
});

test('jogo para a turma substitui pergunta cujas alternativas têm o mesmo valor',async t=>{
    const original=process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY='mock-for-test';
    t.after(()=>{if(original===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=original;});
    const make=(prompt,options)=>({prompt,options,correct:0,feedback:'Compare as frações.'});
    const ambiguous=make('Selecione a metade',['1/2','2/4']);
    const valid=[make('Selecione um quarto',['1/4','1/2']),make('Selecione três oitavos',['3/8','5/8']),make('Selecione três quartos',['3/4','3/8'])];
    const mock=t.mock.method(globalThis,'fetch',async()=>{
        const questions=mock.mock.callCount()===0?[ambiguous,...valid.slice(0,2)]:valid;
        return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({text:'Jogo de frações',questions})}]}]});
    });
    const game=await generateMaterial({kind:'game',topic:'Frações',quantity:3},true);
    assert.equal(mock.mock.callCount(),2);
    assert.deepEqual(game.questions.map(({prompt})=>prompt),valid.map(({prompt})=>prompt));
    assert.deepEqual(game.questions.map(question=>question.options[question.correct]),valid.map(({options})=>options[0]));
});

test('apresentações usam um esquema próprio e guardam exemplos, notas e páginas reais',async t=>{
    const original=process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY='mock-for-test';
    t.after(()=>{if(original===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=original;});
    const sections=[
        {title:'Frações no cotidiano',body:'Compare partes do mesmo inteiro.',layout:'cover',notes:'Mostre duas pizzas do mesmo tamanho.',page:2},
        {title:'Denominador comum',body:'- Encontre um múltiplo comum.\n- Reescreva as frações.',layout:'intro',notes:'Use denominadores 2 e 4.',page:2},
        {title:'Comparação resolvida',body:'1/2 = 2/4; 2/4 > 1/4.',layout:'example',notes:'Represente os dois resultados lado a lado.',page:2},
        {title:'Sua vez',body:'Compare 2/3 e 3/4.',layout:'exercise',notes:'8/12 < 9/12, logo 2/3 < 3/4.',page:99},
        {title:'Retome a estratégia',body:'Explique o que manteve cada fração equivalente.',layout:'review',notes:'Peça uma justificativa oral.',page:0}
    ];
    let calls=0;
    t.mock.method(globalThis,'fetch',async(_url,init)=>{
        const body=JSON.parse(init.body);
        assert.equal(body.text.format.name,'estudyng_slides');
        assert.deepEqual(body.text.format.schema.properties.sections.items.required,['title','body','page','layout','notes']);
        assert.match(body.input[0].content,/\bquantidadeExataDeSecoes":5/);
        assert.match(body.input[0].content,/"page":2/);
        const response=calls++===0?sections.slice(0,4):sections;
        return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({title:'Frações',sections:response})}]}]});
    });
    const slides=await generateMaterial({kind:'slides',topic:'Comparação de frações',quantity:5,
        document:{passages:[{page:2,text:'Compare partes de inteiros do mesmo tamanho.'}]}},false);
    assert.equal(calls,2);
    assert.deepEqual(slides.sections.map(({layout})=>layout),sections.map(({layout})=>layout));
    assert.equal(slides.sections[3].notes,sections[3].notes);
    assert.equal(slides.sections[0].sourcePage,2);
    assert.equal(slides.sections[3].sourcePage,undefined);
});

test('jogos de estudo descartam pares repetidos e preservam a resposta do quiz depois do embaralhamento',async t=>{
    const original=process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY='mock-for-test';
    t.after(()=>{if(original===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=original;});
    const memory=[
        {term:'Clorofila',definition:'Pigmento que absorve luz.'},
        {term:'Estômato',definition:'Poro de troca de gases.'},
        {term:'Glicose',definition:'Açúcar produzido no processo.'},
        {term:'Cloroplasto',definition:'Organela em que ocorre o processo.'}
    ];
    const quiz=[1,2,3,4].map(n=>({prompt:'Quanto vale a metade de '+n*2+'?',options:[String(n),String(n+7),String(n+8),String(n+9)],
        correct:0,feedback:'Divida por dois para achar a metade.'}));
    const ambiguous={...quiz[3],options:['1/2','2/4','3/4','1/4']};
    let memoryAttempts=0,quizAttempts=0;
    t.mock.method(globalThis,'fetch',async(_url,init)=>{
        const body=JSON.parse(init.body);
        const data=body.text.format.name==='estudyng_memory'
            ?{title:'Jogo de revisão',rows:memoryAttempts++===0?[...memory.slice(0,3),memory[0]]:memory}
            :{text:'Quiz',questions:quizAttempts++===0?[...quiz.slice(0,3),ambiguous]:[quiz[3]]};
        return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify(data)}]}]});
    });
    const matching=await generateMaterial({kind:'memory-deck',topic:'Fotossíntese',quantity:4},false);
    const questions=await generateMaterial({kind:'quiz-deck',topic:'Divisão por dois',quantity:4},false);
    assert.equal(memoryAttempts,2);
    assert.equal(quizAttempts,2);
    assert.deepEqual(matching.rows.map(({values})=>values),memory.map(({term,definition})=>[term,definition]));
    assert.deepEqual(questions.rows.map(({values,correct})=>values[correct+1]),['1','2','3','4']);
    assert.equal(questions.rows[0].feedback,quiz[0].feedback);
});

test('Ollama recebe o material da turma e as dificuldades recentes no contexto', async t => {
    const original = process.env.ESTUDYNG_OLLAMA_MODEL;
    process.env.ESTUDYNG_OLLAMA_MODEL = 'qwen3:4b';
    t.after(() => {
        if (original === undefined) delete process.env.ESTUDYNG_OLLAMA_MODEL;
        else process.env.ESTUDYNG_OLLAMA_MODEL = original;
    });
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        assert.equal(url,'http://127.0.0.1:11434/api/chat');
        const body = JSON.parse(init.body);
        assert.equal(body.model,'qwen3:4b');
        assert.equal(body.think,false);
        assert.equal(body.format.type,'object');
        assert.ok(body.format.properties.questions.items.properties.resposta);
        assert.match(body.messages[0].content,/Ensino médio brasileiro/);
        assert.match(body.messages.at(-1).content,/Anotações sobre pressão atmosférica/);
        assert.match(body.messages.at(-1).content,/Como a altitude altera a pressão\?/);
        assert.match(body.messages.at(-1).content,/"page":7,"text":"Na troposfera, a pressão diminui com a altitude."/);
        assert.doesNotMatch(body.messages.at(-1).content,/página inválida/);
        assert.match(body.messages[0].content,/Use os trechos do PDF como fonte principal/);
        return Response.json({message:{content:JSON.stringify({
            text:'A pressão atmosférica tende a diminuir à medida que a altitude aumenta.',
            questions:[{
                enunciado:'O que acontece com a pressão atmosférica ao subir uma montanha?',
                resposta:'Diminui', opcoes_erradas:['Aumenta','Diminui','Permanece igual'],
                comentario:'Há menos ar acima do observador.'
            }]
        })}});
    });
    const result = await studyReply({
        ...request('explain','Me explique pressão atmosférica'),
        context:{stage:'medio',reference:'Anotações sobre pressão atmosférica.',missed:['Como a altitude altera a pressão?'],
            document:{name:'Apostila.pdf',passages:[
                {page:7,text:'Na troposfera, a pressão diminui com a altitude.'},
                {page:999,text:'página inválida'}
            ]}}
    });
    assert.equal(result.source,'local-ai');
    const [question] = result.questions;
    assert.equal(question.options[question.correct],'Diminui');
    assert.equal(question.options.length,3);
});

test('chat pesquisa somente o tema informado e guarda links vindos das bases', async t => {
    const original = process.env.ESTUDYNG_OLLAMA_MODEL;
    process.env.ESTUDYNG_OLLAMA_MODEL = 'qwen3:4b';
    t.after(() => {
        if (original === undefined) delete process.env.ESTUDYNG_OLLAMA_MODEL;
        else process.env.ESTUDYNG_OLLAMA_MODEL = original;
    });
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        if (url instanceof URL) {
            assert.ok(!url.href.includes('apostila'));
            assert.ok(!url.href.includes('mensagem'));
            if (url.hostname === 'pt.wikipedia.org') {
                assert.equal(url.searchParams.get('srsearch'), 'fotossíntese');
                return Response.json({query:{search:[{pageid:11,title:'Fotossíntese',snippet:'<b>Produção</b> de açúcares.'}]}});
            }
            assert.equal(url.hostname, 'api.crossref.org');
            assert.equal(url.searchParams.get('query.bibliographic'), 'fotossíntese');
            return Response.json({message:{items:[{DOI:'10.1234/abc',title:['Artigo sobre fotossíntese']}]}});
        }
        assert.equal(url,'http://127.0.0.1:11434/api/chat');
        const body = JSON.parse(init.body);
        assert.deepEqual(body.format.required,['text']);
        assert.match(body.messages[1].content,/mensagem anterior/);
        assert.match(body.messages.at(-1).content,/Dados de uma apostila/);
        assert.match(body.messages.at(-1).content,/Artigo sobre fotossíntese/);
        return Response.json({message:{content:'{"text":"A luz fornece energia ao processo [1]."}'}});
    });
    const result = await studyReply({
        mode:'chat',
        messages:[{role:'user',content:'mensagem anterior'},{role:'assistant',content:'Vamos revisar.'},{role:'user',content:'Qual o papel da luz?'}],
        context:{research:'fotossíntese',reference:'Dados de uma apostila'}
    });
    assert.equal(result.text,'A luz fornece energia ao processo [1].');
    assert.deepEqual(result.questions,[]);
    assert.deepEqual(result.research.results.map(entry => entry.url),['https://pt.wikipedia.org/?curid=11','https://doi.org/10.1234/abc']);
});

test('referências de uma fonte são preservadas quando a outra falha', async t => {
    t.mock.method(globalThis, 'fetch', async url => {
        if (url.hostname === 'pt.wikipedia.org') return new Response(null,{status:503});
        return Response.json({message:{items:[{DOI:'10.1234/a',title:['Artigo']},{DOI:'https://exemplo.org/',title:['Inválido']}]}});
    });
    const research = await findStudySources('biologia');
    assert.equal(research.incomplete,true);
    assert.equal(research.results.length,1);
    assert.equal(research.results[0].provider,'Crossref');
});

test('Groq gera lista a partir dos trechos do PDF e sinaliza o limite gratuito', async t => {
    const original = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = 'mock-groq';
    t.after(() => {
        if (original === undefined) delete process.env.GROQ_API_KEY;
        else process.env.GROQ_API_KEY = original;
    });
    const question = {prompt:'Explique a condensação.',options:[],correct:-1,feedback:'É a passagem do vapor para o estado líquido.'};
    let requests = 0;
    t.mock.method(globalThis,'fetch',async (url,init) => {
        assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
        assert.equal(init.headers.Authorization,'Bearer mock-groq');
        const body = JSON.parse(init.body);
        assert.equal(body.model,'openai/gpt-oss-20b');
        assert.equal(body.response_format.json_schema.strict,true);
        assert.match(body.messages.at(-1).content,/"page":3,"text":"O vapor muda para o estado líquido."/);
        if (++requests > 1) return new Response(null,{status:429});
        return Response.json({choices:[{message:{content:JSON.stringify({
            text:'Atividade de Ciências',
            questions:[question,{...question,prompt:'Defina mudança de estado.'},{...question,prompt:'Dê um exemplo de condensação.'}]
        })}}]});
    });
    const input = {...request('worksheet','Crie uma lista de Ciências'),context:{quantity:3,
        document:{name:'Apostila.pdf',passages:[{page:3,text:'O vapor muda para o estado líquido.'}]}}};
    const result = await studyReply(input);
    assert.equal(result.source,'groq');
    assert.equal(result.questions.length,3);
    assert.equal(result.questions[0].feedback,question.feedback);
    await assert.rejects(studyReply(input),{code:'GROQ_LIMIT'});
});

test('Workers AI usa o texto do PDF e distingue cota esgotada de capacidade temporária', async t => {
    t.mock.method(globalThis,'fetch',async (url,init) => {
        assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/0123456789abcdef0123456789abcdef/ai/run/@cf/openai/gpt-oss-20b');
        assert.equal(init.headers.Authorization,'Bearer token-de-teste');
        const body = JSON.parse(init.body);
        assert.equal(body.response_format,undefined);
        assert.match(body.messages.at(-1).content,/"page":4,"text":"O vapor se transforma em gotículas."/);
        if (body.messages.at(-1).content.includes('cota')) {
            return Response.json({errors:[{code:3036}]},{status:429});
        }
        if (body.messages.at(-1).content.includes('capacidade')) {
            return Response.json({errors:[{code:3040}]},{status:429});
        }
        const reply = 'Esse processo é a condensação.';
        const result = body.messages.at(-1).content.includes('formato nativo')
            ? {response:reply}
            : {choices:[{message:{content:reply}}]};
        return Response.json({success:true,result});
    });
    const account = process.env.CLOUDFLARE_ACCOUNT_ID;
    const token = process.env.CLOUDFLARE_AI_TOKEN;
    process.env.CLOUDFLARE_ACCOUNT_ID = '0123456789abcdef0123456789abcdef';
    process.env.CLOUDFLARE_AI_TOKEN = 'token-de-teste';
    t.after(() => {
        if (account === undefined) delete process.env.CLOUDFLARE_ACCOUNT_ID;
        else process.env.CLOUDFLARE_ACCOUNT_ID=account;
        if (token === undefined) delete process.env.CLOUDFLARE_AI_TOKEN;
        else process.env.CLOUDFLARE_AI_TOKEN=token;
    });
    const send = content => studyReply({...request('chat',content),context:{
        document:{name:'Ciências.pdf',passages:[{page:4,text:'O vapor se transforma em gotículas.'}]}
    }});
    assert.deepEqual(await send('Que processo é esse?'),{
        source:'cloudflare',text:'Esse processo é a condensação.',questions:[]
    });
    assert.deepEqual(await send('Responda em formato nativo'),{
        source:'cloudflare',text:'Esse processo é a condensação.',questions:[]
    });
    await assert.rejects(send('cota'),{code:'AI_LIMIT'});
    await assert.rejects(send('capacidade'),/HTTP 429/);
});
