import { randomInt, randomUUID } from 'node:crypto';
import { localReply, studyArtifact, studyReply } from './study.mjs';

const formats={
    slides:'Abra com um objetivo concreto. Apresente os conceitos em sequência, com pelo menos um exemplo resolvido, uma atividade com resposta nas notas e uma revisão final. Use frases ou tópicos curtos em body. Em notes, aprofunde a explicação e coloque a resolução das atividades. Use os layouts cover, intro, example, exercise, code e review conforme a função de cada slide. Use code somente quando o corpo for código.',
    guide:'Explique os conceitos em ordem. Inclua um exemplo desenvolvido passo a passo, um erro comum e sua correção, exercícios e respostas comentadas em uma seção final. Prefira exemplos com dados concretos em vez de listas genéricas.',
    video:'Monte cenas que evoluam em sequência. Em cada body, indique o que aparece em tela, a narração pronta para ler e uma duração aproximada. Inclua um exemplo concreto e uma pergunta de revisão.',
    trail:'uma trilha de estudo em etapas progressivas com tarefas práticas e uma etapa final de revisão'
};
const layouts=['cover','intro','example','exercise','code','review'];
const field={type:'string'};
const object=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const list=items=>({type:'array',items});
const content=(value,limit)=>typeof value==='string'?value.trim().slice(0,limit):'';
const searchKey=value=>value.normalize('NFKC').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim();

function optionKey(option) {
    const text=option.trim().toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
    const fraction=/^(-?\d{1,12})\s*\/\s*(\d{1,12})$/.exec(text);
    if (!fraction || Number(fraction[2])===0) return text;
    const numerator=Number(fraction[1]), denominator=Number(fraction[2]);
    let a=Math.abs(numerator), b=denominator;
    while (b) [a,b]=[b,a%b];
    return `${numerator/a}/${denominator/a}`;
}

function uniqueOptions(question) {
    return new Set(question.options.map(optionKey)).size===question.options.length;
}

function balanceOptions(question) {
    if (!question.options.length) return question;
    const options=question.options.map((value,index)=>({value,index}));
    for(let i=options.length-1;i>0;i--) {
        const j=randomInt(i+1);
        [options[i],options[j]]=[options[j],options[i]];
    }
    return {...question,options:options.map(item=>item.value),correct:options.findIndex(item=>item.index===question.correct)};
}

function deckFromArtifact(data,kind,count,topic) {
    if(!Array.isArray(data?.rows)||data.rows.length!==count)return null;
    const seen=new Set();
    const rows=[];
    for(const row of data.rows) {
        if(kind==='memory') {
            const values=[content(row?.term,240),content(row?.definition,240)];
            const keys=values.map(searchKey);
            if(values.some(value=>!value)||keys[0]===keys[1]||keys.some(key=>seen.has(key)))return null;
            keys.forEach(key=>seen.add(key));
            rows.push({values,correct:0});
        } else {
            const prompt=content(row?.prompt,240), feedback=content(row?.feedback,600);
            const options=Array.isArray(row?.options)?row.options.map(option=>content(option,240)):[];
            if(!prompt||!feedback||seen.has(searchKey(prompt))||options.length!==4||options.some(option=>!option)||
                !Number.isInteger(row.correct)||row.correct<0||row.correct>3||!uniqueOptions({options}))return null;
            seen.add(searchKey(prompt));
            const balanced=balanceOptions({options,correct:row.correct});
            rows.push({values:[prompt,...balanced.options],correct:balanced.correct,feedback});
        }
    }
    return {id:randomUUID(),title:content(data.title,100)||content(topic,100),kind,rows};
}

function sectionsFromArtifact(data,kind,count,topic,pages) {
    if(!Array.isArray(data?.sections)||data.sections.length!==count)return null;
    const sections=[];
    const titles=new Set();
    for(const item of data.sections) {
        const title=content(item?.title,120),body=content(item?.body,kind==='slides'?620:2300);
        if(!title||!body||titles.has(searchKey(title)))return null;
        titles.add(searchKey(title));
        const section={title,body};
        if(kind==='slides') {
            const notes=content(item.notes,2000);
            if(!layouts.includes(item.layout)||!notes)return null;
            Object.assign(section,{layout:item.layout,notes});
        }
        if(pages.has(item.page))section.sourcePage=item.page;
        sections.push(section);
    }
    if(kind==='slides') {
        const sequence=sections.map(section=>section.layout);
        if(sequence[0]!=='cover'||sequence.at(-1)!=='review'||!sequence.includes('example')||!sequence.includes('exercise'))return null;
    }
    return {id:randomUUID(),title:content(data.title,100)||content(topic,100),kind,sections};
}

export async function generateMaterial({kind,topic,reference,stage,quantity,style,document}, teacher, signal) {
    const assessment=kind==='exam'||kind==='quiz'||kind==='game';
    const deckKind=kind==='memory-deck'?'memory':kind==='quiz-deck'?'quiz':null;
    if ((!assessment&&!deckKind&&!Object.hasOwn(formats,kind)) || typeof topic!=='string'||topic.trim().length<3||topic.length>350)
        throw new TypeError('Escolha um formato e informe um tema entre 3 e 350 caracteres.');
    if (assessment&&!teacher) return null;
    const context={reference,document,stage,quantity,level:assessment?'avançado':'intermediário'};
    if(deckKind) {
        const count=[4,6,8].includes(quantity)?quantity:6;
        const memory=deckKind==='memory';
        const row=memory?object({term:field,definition:field}):
            object({prompt:field,options:list(field),correct:{type:'integer'},feedback:field});
        return studyArtifact({
            name:'estudyng_'+deckKind,schema:object({title:field,rows:list(row)}),tokens:3400,context,
            instructions:memory?'Faça pares inequívocos de conceito e definição, evento e consequência ou símbolo e significado, adequados ao tema. Use termos curtos e definições específicas. Não repita textos nem entregue a resposta dentro da definição.':
                'Crie perguntas que exijam compreensão e aplicação. Para cada pergunta use exatamente quatro opções distintas e de comprimento semelhante, uma única correta, índice correct entre 0 e 3 e feedback que explique o raciocínio sem citar letras. Use erros plausíveis nas opções incorretas. Confira o gabarito. Cada opção e enunciado deve caber em 240 caracteres.',
            prompt:JSON.stringify({tema:topic.trim(),quantidadeExata:count}),
            validate:data=>deckFromArtifact(data,deckKind,count,topic)
        },signal);
    }
    if(!assessment&&kind!=='trail') {
        const slides=kind==='slides';
        const count=slides&&[5,7,9].includes(quantity)?quantity:slides?7:5;
        const section=object({title:field,body:field,page:{type:'integer'},...(slides&&{layout:{type:'string',enum:layouts},notes:field})});
        return studyArtifact({
            name:'estudyng_'+kind,schema:object({title:field,sections:list(section)}),tokens:4400,context,
            instructions:formats[kind]+(slides?' Use no máximo 500 caracteres em body. Separe tópicos com quebras de linha e um hífen no início. As notas ficam fora do slide.':''),
            prompt:JSON.stringify({tema:topic.trim(),quantidadeExataDeSecoes:count}),
            validate:(data,pages)=>sectionsFromArtifact(data,kind,count,topic,pages)
        },signal);
    }
    const objective=kind==='game'||style==='objective'?'Somente questões objetivas.':style==='written'?'Somente questões discursivas.':'Combine questões objetivas e discursivas.';
    const prompt=assessment
        ? `${objective} Tema e objetivos: ${topic}. Crie uma ${kind==='exam'?'prova':'atividade'} exigente. Use situações novas e combine raciocínio, aplicação e interpretação. Para alternativas, use distratores baseados em erros verossímeis, extensão e estrutura similares, uma única resposta defensável e gabarito comentado. Resolva cada questão e confira todas as alternativas antes de devolver. Quando houver frações, simplifique-as para descartar alternativas de mesmo valor. Evite pistas de comprimento, opções absurdas e «todas as anteriores». Nas discursivas, peça justificativa e inclua critérios de correção.`
        : `Crie ${formats.trail} sobre: ${topic}. Devolva apenas JSON com {"title":"título curto","sections":[{"title":"título","body":"texto"}]}. Use de 4 a 7 seções. Se houver material fornecido, indique os trechos ou páginas que sustentam as afirmações e sinalize lacunas.`;
    const ai=await studyReply({mode:assessment?'worksheet':'chat',messages:[{role:'user',content:prompt}],context},signal);
    if(ai.source==='library') {
        if(kind!=='trail')throw new Error('É necessário conectar a IA para gerar este material.');
        const summary=localReply('explain',[{role:'user',content:topic}]);
        const match=summary.questions.length>0;
        return {id:randomUUID(),title:topic.trim().slice(0,100),kind,source:'library',sections:[
            {title:'Entenda os conceitos',body:match?summary.text:`Escolha uma fonte confiável sobre ${topic} e escreva uma explicação de três frases com suas próprias palavras.`},
            {title:'Pratique com um exemplo',body:match?summary.questions[0].prompt:`Resolva um exercício sobre ${topic} e anote por que escolheu cada passo.`},
            {title:'Revise e confira seu objetivo',body:`Sem consultar suas anotações, explique ${topic} com um exemplo novo. Marque o ponto a que precisa voltar.`}
        ]};
    }
    if(assessment) {
        const count=[3,5,8,10].includes(quantity)?quantity:5;
        const eligible=question=>uniqueOptions(question)&&(kind!=='game'||(question.correct>=0&&question.correct<question.options.length&&question.options.length>=2));
        const questions=ai.questions.filter(eligible);
        if (questions.length<count && questions.length<ai.questions.length) {
            const retry=await studyReply({mode:'worksheet',messages:[{role:'user',content:prompt+' Elabore novos enunciados. Garanta que cada alternativa tenha valor distinto.'}],
                context},signal);
            if (retry.source!=='library') for (const question of retry.questions.filter(eligible)) {
                if (!questions.some(existing=>existing.prompt===question.prompt)) questions.push(question);
            }
        }
        if(!questions.length)throw new Error('A IA não completou a avaliação.');
        return {id:randomUUID(),title:topic.trim().slice(0,100),kind,sections:[],questions:questions.slice(0,count).map(balanceOptions)};
    }
    let parsed;
    try {const start=ai.text.indexOf('{'),end=ai.text.lastIndexOf('}'); parsed=JSON.parse(ai.text.slice(start,end+1));}
    catch {throw new Error('A IA não concluiu o material no formato esperado. Tente novamente.');}
    const sections=Array.isArray(parsed?.sections)?parsed.sections.slice(0,8).flatMap(section=>
        typeof section?.title==='string'&&typeof section.body==='string'&&section.title.trim()&&section.body.trim()
            ? [{title:section.title.trim().slice(0,120),body:section.body.trim().slice(0,3500)}]:[]):[];
    if(sections.length<2)throw new Error('A IA devolveu um material incompleto. Tente novamente.');
    return {id:randomUUID(),title:(typeof parsed.title==='string'&&parsed.title.trim()||topic.trim()).slice(0,100),kind,sections};
}
