import { randomInt, randomUUID } from 'node:crypto';
import { localReply, studyReply } from './study.mjs';

const formats={slides:'uma apresentação para aula com introdução, exemplos e revisão', guide:'um guia de estudo com explicações, exemplos e revisão', video:'um roteiro de vídeo curto com cenas, legendas sugeridas e narração',trail:'uma trilha de estudo em etapas progressivas com tarefas práticas e uma etapa final de revisão'};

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

export async function generateMaterial({kind,topic,reference,stage,quantity,style,document}, teacher, signal) {
    const assessment=kind==='exam'||kind==='quiz'||kind==='game';
    if ((!assessment&&!Object.hasOwn(formats,kind)) || typeof topic!=='string'||topic.trim().length<3||topic.length>350)
        throw new TypeError('Escolha um formato e informe um tema entre 3 e 350 caracteres.');
    if (assessment&&!teacher) return null;
    const context={reference,document,stage,quantity,level:assessment?'avançado':'intermediário'};
    const objective=kind==='game'||style==='objective'?'Somente questões objetivas.':style==='written'?'Somente questões discursivas.':'Combine questões objetivas e discursivas.';
    const prompt=assessment
        ? `${objective} Tema e objetivos: ${topic}. Crie uma ${kind==='exam'?'prova':'atividade'} exigente. Use situações novas e combine raciocínio, aplicação e interpretação. Para alternativas, use distratores baseados em erros verossímeis, extensão e estrutura similares, uma única resposta defensável e gabarito comentado. Resolva cada questão e confira todas as alternativas antes de devolver. Quando houver frações, simplifique-as para descartar alternativas de mesmo valor. Evite pistas de comprimento, opções absurdas e «todas as anteriores». Nas discursivas, peça justificativa e inclua critérios de correção.`
        : `Crie ${formats[kind]} sobre: ${topic}. Devolva apenas JSON com {"title":"título curto","sections":[{"title":"título","body":"texto"}]}. Use de 4 a 7 seções. ${kind==='video'?'Cada seção representa uma cena. Em body, inclua o que aparece em tela e a fala.':''} Se houver material fornecido, indique os trechos ou páginas que sustentam as afirmações e sinalize lacunas.`;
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
