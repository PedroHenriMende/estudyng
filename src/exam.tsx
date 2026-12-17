import { useEffect, useRef, useState } from 'react';
import type { ComponentType, Dispatch, SetStateAction } from 'react';
import { ArrowRight, ClipboardList, Clock3, LoaderCircle } from 'lucide-react';
import { exams } from './content';
import { blank, Editor } from './editor';
import { api, browserJava, examScore, localEdition, localJavaNotice, statusNames, todayDate } from './state';
import type { Diagram, ExamRecord, ExamSession, Exercise, Files, Grade, Progress } from './state';

type Props={
  exercises:Exercise[];theme:'dark'|'light';progress:Progress;
  setProgress:Dispatch<SetStateAction<Progress>>;
  DiagramView:ComponentType<{diagram:Diagram}>;
  record:(id:string,grade:Grade,files:Files,mode:string)=>void;
};
const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s/g,'');
const duration=(ms:number)=>{
  const seconds=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
};

export function ExamPage({exercises,theme,progress,setProgress,DiagramView,record}:Props) {
  const [index,setIndex]=useState(0);
  const [mode,setMode]=useState('Prática');
  const [minutes,setMinutes]=useState(75);
  const [tab,setTab]=useState(0);
  const [now,setNow]=useState(Date.now());
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [confirmation,setConfirmation]=useState(false);
  const [result,setResult]=useState<ExamRecord>();
  const submitted=useRef(false);
  const session=progress.exam;
  const exam=exams[session?.index??index];
  const expired=Boolean(session&&session.end<=now);
  const current=exercises.find(e=>e.id===exam.ids[tab-1]);

  function update(patch: Partial<ExamSession>) {
    if (session && !busy && Date.now()<session.end)
      setProgress(p=>p.exam?{...p,exam:{...p.exam,...patch}}:p);
  }
  function begin() {
    setNow(Date.now());setTab(0);setResult(undefined);setError('');setConfirmation(false);submitted.current=false;
    const exam:ExamSession={index,mode,minutes,end:Date.now()+minutes*60000,answers:['','','',''],projects:{}};
    setProgress(p=>({...p,exam}));
  }
  function answer(i:number,value:string) {
    if (!session) return;
    const answers=[...session.answers];answers[i]=value;update({answers});
  }

  async function submit() {
    if (!session || submitted.current || !exercises.length) return;
    submitted.current=true;setBusy(true);setConfirmation(false);setError('');
    try {
      const answers=session.answers;
      const keywords=exam.keywords.filter(k=>normalize(answers[1]).includes(normalize(k))).length;
      const fixed=normalize(answers[3]).includes(normalize(exam.fix));
      const review:ExamRecord['review']=[
        {label:'Múltipla escolha',earned:answers[0]!==''&&Number(answers[0])===exam.correct?0.5:0,max:0.5,detail:'Resposta: '+exam.options[exam.correct]},
        {label:'Resposta discursiva',earned:0.5*keywords/exam.keywords.length,max:0.5,detail:exam.explanation+' A pontuação automática conta os termos da rubrica: '+exam.keywords.join(', ')+'.'},
        {label:'Previsão de saída',earned:answers[2].trim()===exam.outcome?0.75:0,max:0.75,detail:'Saída: '+exam.outcome},
        {label:'Correção de código',earned:fixed?0.75:0,max:0.75,detail:'Trecho esperado: '+exam.fix+' '+exam.explanation}
      ];
      const graded=[];
      for (const [i,id] of (localEdition||browserJava?[]:exam.ids).entries()) {
        const files=session.projects[id]??blank;
        const exercise=exercises.find(e=>e.id===id);
        const max=[2,2,3.5][i];
        const empty=Object.values(files).every(file=>!file.trim());
        if (empty) {
          review.push({label:exercise?.title??id,earned:0,max,detail:'Código em branco.',exerciseId:id});
          continue;
        }
        const grade=await api<Grade>('grade',{id,files,mode:'all'});
        if (grade.results.some(r=>r.status==='unavailable')) throw new Error('Executor indisponível. Sua prova foi preservada para nova tentativa de correção.');
        const details=grade.results.map(r=>r.name+': '+statusNames[r.status]+(r.error?' — '+r.error.trim():'')).join('\n');
        review.push({label:exercise?.title??id,earned:grade.passed/grade.total*max,max,detail:`${grade.passed}/${grade.total} testes.\n${details}`,exerciseId:id});
        graded.push({id,files,grade});
      }
      const report:ExamRecord={name:exam.name,at:Date.now(),score:Math.round(review.reduce((s,r)=>s+r.earned,0)*100)/100,review};
      if (localEdition||browserJava) report.localProjects=session.projects;
      for(const {id,files,grade} of graded)record(id,grade,files,'simulado');
      setProgress(p=>({...p,exam:undefined,exams:[report,...p.exams]}));setResult(report);
    } catch(e) {setError((e as Error).message);submitted.current=false;}
    finally {setBusy(false);}
  }

  useEffect(()=>{
    if (!session) return;
    const timer=window.setInterval(()=>setNow(Date.now()),500);
    return ()=>window.clearInterval(timer);
  },[session?.end]);
  useEffect(()=>{if (expired&&!error) void submit();},[expired,exercises.length]);

  if (session) return <>
    <div className="page-heading"><div><h1>{exam.name}</h1><p>Simulado · Modo {session.mode.toLowerCase()}</p></div><div className={'timer '+(session.end-now<60000?'error-text':'')}><Clock3 size={18}/>{duration(session.end-now)}</div></div>
    {!!error&&<p className="notice error-text" role="alert">{error}</p>}
    <div className="exam-tabs segmented">{['Leitura e correção','Problema 1','Problema 2','Desafio principal'].map((label,i)=><button className={'btn '+(tab===i?'primary':'')} key={label} onClick={()=>setTab(i)}>{label}</button>)}</div>
    {tab===0?<section className="panel pad prose exam-questions">
      <fieldset disabled={busy||expired}><legend>1. {exam.question}</legend>
      {exam.options.map((option,i)=><label key={option}><input type="radio" name="theory" checked={session.answers[0]===String(i)} onChange={()=>answer(0,String(i))}/>{option}</label>)}</fieldset>
      <label className="input-label">2. {exam.written}<textarea disabled={busy||expired} value={session.answers[1]} onChange={e=>answer(1,e.target.value)} rows={3}/></label>
      <div><h3>3. Qual é a saída deste código?</h3><pre>{exam.predict}</pre><input aria-label="Previsão de saída" disabled={busy||expired} value={session.answers[2]} onChange={e=>answer(2,e.target.value)}/></div>
      <div><h3>4. Identifique o erro e escreva o trecho corrigido</h3><pre>{exam.debug}</pre><textarea aria-label="Correção de código" rows={3} disabled={busy||expired} value={session.answers[3]} onChange={e=>answer(3,e.target.value)}/></div>
    </section>:current?<div className="workbench">
      <section className="panel pad prose"><h2>{current.title}</h2><p>{current.prompt}</p>{current.diagram&&<DiagramView diagram={current.diagram}/>}
      {current.example.input&&<><h3>Entrada de exemplo</h3><pre>{current.example.input}</pre></>}
      <h3>Saída esperada</h3><pre>{current.example.expected}</pre></section>
      <Editor key={current.id} theme={theme} readOnly={busy||expired} mode={session.mode==='Prática'&&!busy&&!expired?'exam':'locked'} files={session.projects[current.id]??blank}
        onChange={files=>update({projects:{...session.projects,[current.id]:files}})}/>
    </div>:<p className="notice">Carregando a questão…</p>}
    <div className="inline exam-submit">{confirmation?<><span>Entregar todas as respostas agora?</span><button className="btn primary" onClick={submit}>Confirmar entrega</button><button className="btn" onClick={()=>setConfirmation(false)}>Continuar prova</button></>:
      <button className="btn primary" disabled={busy||!exercises.length} onClick={()=>expired||error?void submit():setConfirmation(true)}>{busy&&<LoaderCircle size={16} className="spin"/>}{busy?'Corrigindo…':error?'Tentar corrigir novamente':'Entregar simulado'}</button>}</div>
  </>;

  return <>
    <div className="page-heading"><div><h1>Simulados</h1><p>{localEdition?'Pratique e revise suas respostas. '+localJavaNotice:browserJava?'Pratique com cinco provas e revise o código salvo após a entrega.':'Prepare-se com cinco provas. Cada uma vale 10 pontos, com 90% dedicados à prática.'}</p></div></div>
    {result&&<ReviewExam report={result} />}
    <div className="two-column">
      <section className="panel pad prose"><h2>Escolha um simulado</h2><div className="exam-options">{exams.map((ex,i)=><button className={i===index?'selected':''} key={ex.name} onClick={()=>setIndex(i)}><ClipboardList size={18}/><span>{ex.name}</span><ArrowRight size={16}/></button>)}</div></section>
      <section className="panel pad prose"><h2>Configuração</h2>
        <label className="input-label">Modo de prova<select value={mode} onChange={e=>setMode(e.target.value)}><option>Prática</option><option>Manuscrita</option></select></label>
        <p>{localEdition||browserJava?'A entrega corrige a parte de leitura e guarda o código para revisão.':mode==='Prática'?'Compile e execute durante a prova. A correção fica disponível após a entrega.':'Escreva em papel e transcreva. A compilação e a correção acontecem após a entrega.'}</p>
        <label className="input-label">Duração em minutos<input type="number" min={5} max={180} value={minutes} onChange={e=>setMinutes(Number(e.target.value))}/></label>
        <button className="btn primary" disabled={!exercises.length||minutes<5||minutes>180||!Number.isInteger(minutes)} onClick={begin}>Iniciar simulado <ArrowRight size={16}/></button>
      </section>
    </div>
    <section className="panel pad prose exam-history"><h2>Histórico de simulados</h2>
      {progress.exams.length?progress.exams.map(record=><details key={record.at}><summary>{record.name} · {todayDate.format(record.at)} · {examScore(record)}</summary><ReviewExam report={record}/></details>):<p className="muted">Nenhum simulado entregue.</p>}</section>
  </>;
}
function ReviewExam({report}:{report:ExamRecord}) {
  const [solutions,setSolutions]=useState<Record<string,Files>>({});
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  async function reveal(id:string) {
    if (solutions[id]) {
      setSolutions(current=>Object.fromEntries(Object.entries(current).filter(([key])=>key!==id)));
      return;
    }
    setBusy(id);setError('');
    try {
      const files=await api<Files>('solution',{id});
      setSolutions(current=>({...current,[id]:files}));
    } catch(e) {setError((e as Error).message);}
    finally {setBusy('');}
  }
  return <section className="panel pad prose exam-result"><h2>Resultado · {examScore(report)}</h2>
    {report.review.map(r=><details key={r.label}><summary>{r.label} · {r.earned.toFixed(2).replace('.',',')} / {r.max.toFixed(2).replace('.',',')}</summary><pre>{r.detail}</pre>
      {r.exerciseId&&<><button className="btn tiny" disabled={!!busy} onClick={()=>void reveal(r.exerciseId!)}>{solutions[r.exerciseId]?'Ocultar gabarito':'Ver solução de referência'}</button>
      {Object.entries(solutions[r.exerciseId]??{}).map(([name,code])=><div key={name}><h3>{name}</h3><pre>{code}</pre></div>)}
      <p><a className="back" href={'#/exercicios/'+r.exerciseId}>Praticar este exercício</a></p></>}
      </details>)}
    {report.localProjects&&Object.entries(report.localProjects).map(([id,files],index)=><details key={id}>
      <summary>Código entregue {index+1}</summary>
      {Object.entries(files).map(([name,code])=><div key={name}><h3>{name}</h3><pre>{code}</pre></div>)}
      <button type="button" className="btn tiny" disabled={!!busy} onClick={()=>void reveal(id)}>{solutions[id]?'Ocultar gabarito':'Ver solução de referência'}</button>
      {Object.entries(solutions[id]??{}).map(([name,code])=><div key={name}><h3>{name}</h3><pre>{code}</pre></div>)}
    </details>)}
    {error&&<p className="error-text" role="alert">{error}</p>}
    <p>Revise os itens com pontuação parcial e pratique novamente nas trilhas ou em Meus erros.</p>
  </section>;
}
