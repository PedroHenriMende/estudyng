import { StrictMode, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, BookOpen, Boxes, CalendarDays, ChartNoAxesColumnIncreasing, ChevronDown, ChevronRight, CircleCheck, ClipboardList, Clock3, Code2, FileCode2, FileText, FlaskConical, Gamepad2, GraduationCap, LayoutDashboard, Moon, Network, NotebookPen, Play, Presentation, Search, Sparkles, Sun, Target, Terminal, TriangleAlert, Workflow } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import { api, completed, daysToExam, diagnosis, examScore, initial, latestError, localEdition, localJavaNotice, statusNames, todayDate, useStored } from './state';
import type { Attempt, Diagram, Exercise, Files, Grade, Progress } from './state';
import { exams, fragments, groups, lessonDiagrams, lessons, modules, plan } from './content';
import { Hints, WorkspaceEditor } from './editor';
import { ExamPage } from './exam';
import './styles.css';
import { StudyStudio } from './study';
import { MaterialStudio } from './material-studio';
import { StudyRobot } from './study-companion';
import { AccountMenu, SessionGate } from './auth';
import { ExperienceIndex, ExperienceScene, ProPage, experiences } from './design/experiences';
import './design/site-motion.css';
import './design/study-spaces.css';
import type { Account } from './auth';

const route = () => location.hash.slice(1).replace(/^\//,'') || 'dashboard';
const href = (name:string) => '#/'+name;
const icons:Record<string,LucideIcon>={terminal:Terminal,workflow:Workflow,boxes:Boxes,network:Network};
const categories = [
  {id:'estudo',label:'Estudo',items:[['dashboard/projetos','Meus projetos e trilhas',BookOpen],['trilhas','Trilha de Java',Code2],['exercicios','Exercícios práticos',Code2],['uml','Laboratório UML',Network],['ide','IDE Java',Terminal],['papel','Programação no papel',NotebookPen],['experiencias','Experiências',Boxes],['pro','Estudyng Pro',Sparkles]]},
  {id:'preparacao',label:'Preparação',items:[['java','Preparação Java',LayoutDashboard],['simulados','Simulados',ClipboardList],['consulta','Folha de consulta',FileText],['tutor','Professor virtual',GraduationCap],['erros','Meus erros',TriangleAlert],['plano','Plano de estudos',CalendarDays]]}
] as const;
const routeNames:Record<string,string>=Object.fromEntries([['dashboard','Início'],['desempenho','Meu desempenho'],['jogos','Jogos'],['materiais','Materiais'],['professor','Professor'],...categories.flatMap(c=>c.items.map(i=>[i[0],i[1]]))]);
const lessonCount=lessons.flat().length;

function Tag({children,color='blue'}:{children:React.ReactNode;color?:string}){return <span className={'tag '+color}>{children}</span>;}
function Bar({value,label}:{value:number;label:string}){return <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{width:value+'%'}}/></div>;}
function Header({title,description,action}:{title:string;description:string;action?:React.ReactNode}) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
function IconBox({icon:Icon,color='blue'}:{icon:LucideIcon;color?:string}) {return <span className={'icon-box '+color}><Icon size={19} strokeWidth={1.8}/></span>;}

function Dashboard({progress,exercises}:{progress:Progress;exercises:Exercise[]}) {
  const passed=completed(progress).size;
  const percent=Math.round(100*(progress.lessons.length+passed)/(lessonCount+60));
  const first=modules.findIndex((_,idx)=>lessons[idx].some(l=>!progress.lessons.includes(l.id)));
  const next=first<0?'exercicios':'trilhas/'+modules[first].slug;
  const stats=[
    {label:'Progresso geral',value:percent+'%',detail:'Aulas e exercícios concluídos',icon:Target,color:'blue'},
    {label:'Exercícios concluídos',value:<>{passed}<small> / 60</small></>,detail:'Exercícios práticos',icon:CircleCheck,color:'green'},
    {label:'Tempo de estudo',value:Math.floor(progress.seconds/3600)+'h '+Math.floor(progress.seconds%3600/60)+'min',detail:'Tempo ativo na plataforma',icon:Clock3,color:'violet'},
    {label:'Simulados realizados',value:progress.exams.length,detail:'Simulados entregues',icon:ClipboardList,color:'amber'}
  ];
  return <>
    <Header title="Preparação Java" description="Acompanhe sua preparação para a prova de Backend Java." action={<a href={href('plano')} className="btn date-button"><CalendarDays size={16}/> Prova em 07 dez, 2026</a>}/>
    <section className="hero">
      <div className="hero-grid"/>
      <div className="hero-copy">
        <div className="hero-kicker"><span/> {daysToExam()>0?`FALTAM ${daysToExam()} DIAS PARA A PROVA`:'PROVA DE BACKEND JAVA'}</div>
        <h2>Domine Java na prática.</h2>
        <p>Da primeira linha de código à prova. Estude a teoria, pratique no editor e ganhe confiança para programar no papel.</p>
        <div className="hero-actions">
          <a className="btn primary" href={href(next)}><Play size={16} fill="currentColor"/> Continuar estudando</a>
          <a className="btn hero-secondary" href={href('simulados')}>Fazer simulado <ArrowRight size={16}/></a>
        </div>
      </div>
      <div className="hero-code" aria-label="Exemplo Java que imprime a mensagem Olá, Estudyng!">
        <div className="hero-code-top"><span className="window-dots"><i/><i/><i/></span><span><FileCode2 size={13}/> Main.java</span></div>
        <div className="hero-code-body">
          <div><i>1</i> <em>public class</em> <strong>Main</strong> {'{'}</div>
          <div><i>2</i> &nbsp; <em>public static void</em> <b>main</b>(String[] args) {'{'}</div>
          <div><i>3</i> &nbsp;&nbsp;&nbsp; System.out.<b>println</b>(<mark>"Olá, Estudyng!"</mark>);</div>
          <div><i>4</i> &nbsp; {'}'}</div>
          <div><i>5</i> {'}'}</div>
        </div>
        <div className="hero-code-footer"><span><span/> Java 21</span><Terminal size={13}/></div>
      </div>
    </section>
    <div className="stats">{stats.map(s=><article className="panel stat-card" key={s.label}>
      <div className="stat-top"><span>{s.label}</span><IconBox icon={s.icon} color={s.color}/></div>
      <div className="stat-value">{s.value}</div><div className="muted mini">{s.detail}</div>
    </article>)}</div>
    <div className="dashboard-bottom">
      <section><div className="section-title"><h2>Trilha de estudos</h2><a href={href('trilhas')}>Ver trilha completa <ArrowRight size={15}/></a></div>
        <div className="panel module-list">
          {modules.map((m,i)=>{
            const count=lessons[i].filter(l=>progress.lessons.includes(l.id)).length;
            return <a key={m.slug} className="module-row" href={href('trilhas/'+m.slug)}>
              <IconBox icon={icons[m.icon]} color={m.color}/><div className="module-copy"><h3>{m.title}</h3><p>{m.description}</p></div>
              <div className="module-progress"><span>{count}/{lessons[i].length} aulas</span><Bar label={m.title} value={Math.round(100*count/lessons[i].length)}/></div><ChevronRight size={17} className="muted"/>
            </a>;
          })}
        </div>
      </section>
      <section><div className="section-title"><h2>Acesso rápido</h2></div>
        <div className="panel quick-list">
          {[
            ['ide','Abrir IDE Java','Compile e execute código',Terminal,'blue'],
            ['exercicios','Praticar exercícios',exercises.length?exercises.length+' desafios para resolver':'Banco de exercícios',Code2,'violet'],
            ['uml','Laboratório UML','Interprete diagramas de classes',Network,'green'],
            ['consulta','Folha de consulta','Organize sua folha A4',FileText,'amber']
          ].map(([url,label,detail,Icon,color])=><a key={String(url)} className="quick-row" href={href(String(url))}><IconBox icon={Icon as LucideIcon} color={String(color)}/><div><h3>{String(label)}</h3><p>{String(detail)}</p></div><ArrowUpRight size={16}/></a>)}
        </div>
      </section>
    </div>
  </>;
}

function Trails({slug,lesson,progress,mark}:{slug?:string;lesson?:string;progress:Progress;mark:(id:string)=>void}) {
  const idx=modules.findIndex(m=>m.slug===slug);
  const mod=modules[idx];
  const chosen=idx>=0?lessons[idx].find(l=>l.id===lesson):undefined;
  if (mod&&chosen) return <>
    <a className="back" href={href('trilhas/'+mod.slug)}><ArrowLeft size={16}/> {mod.full}</a>
    <Header title={chosen.title} description={chosen.simple} action={<Tag>{chosen.level}</Tag>}/>
    <div className="two-column lesson">
      <article className="panel pad prose"><h2>Como funciona</h2><p>{chosen.technical}</p><h3>Como reconhecer no enunciado</h3><p>{chosen.recognition}</p>
      <h3>Sintaxe e exemplo</h3><pre>{chosen.code}</pre><h3>Linha por linha</h3><ol>{chosen.lines.map((line,i)=><li key={i}>{line}</li>)}</ol>
      <h3>Conceitos próximos</h3><p>{chosen.comparison}</p><h3>Erros comuns</h3><p>{chosen.pitfalls}</p><h3>Treino</h3><p>{chosen.practice}</p><a className="btn" href={href('exercicios/'+chosen.exercise)}>Abrir exercício <ArrowRight size={15}/></a></article>
      <aside><div className="panel pad prose"><h3>Diagrama</h3><div className="flow">{lessonDiagrams[chosen.id].map((node,index)=><div key={node}>{index>0&&<ChevronDown size={15}/>}<span>{node}</span></div>)}</div>
      <h3>Resumo para revisão</h3><p>{chosen.comparison}</p><button className={'btn '+(!progress.lessons.includes(chosen.id)?'primary':'')} onClick={()=>mark(chosen.id)}><CircleCheck size={17}/>{progress.lessons.includes(chosen.id)?'Aula concluída':'Marcar aula como concluída'}</button></div></aside>
    </div>
  </>;
  if (mod) return <>
    <a className="back" href={href('trilhas')}><ArrowLeft size={16}/> Todas as trilhas</a>
    <Header title={mod.full} description={mod.description}/>
    <div className="panel module-list">{lessons[idx].map((l,i)=><a className="module-row" key={l.id} href={href('trilhas/'+slug+'/'+l.id)}>
      <IconBox icon={progress.lessons.includes(l.id)?CircleCheck:BookOpen} color={mod.color}/>
      <div className="module-copy"><h3>{l.title}</h3><p>Aula {i+1} · {l.level}</p></div><ChevronRight size={17}/>
    </a>)}</div>
  </>;
  return <><Header title="Trilhas de estudo" description="Quatro módulos para avançar da sintaxe à modelagem orientada a objetos."/>
  <div className="card-grid">{modules.map((m,i)=>{
    const count=lessons[i].filter(l=>progress.lessons.includes(l.id)).length;
    return <article key={m.slug} className="panel pad trail-card"><IconBox icon={icons[m.icon]} color={m.color}/><h2>{m.full}</h2><p>{m.description}</p><Bar value={Math.round(100*count/lessons[i].length)} label={m.title}/><small className="muted">{count} de {lessons[i].length} aulas concluídas</small><a className="btn" href={href('trilhas/'+m.slug)}>Ver módulo <ArrowRight size={16}/></a></article>;
  })}</div></>;
}

export function UmlDiagram({diagram}:{diagram:Diagram}) {
  const name=(n:string)=> <span className="uml-name">{n}</span>;
  return <div className="uml-wrap"><div className="uml-relation" aria-label={'Relação de '+diagram.relation}>
    {name(diagram.from)}{diagram.relation==='associação'?<><span>{diagram.left}</span><i className="uml-line"/><span>{diagram.right}</span></>:<i className="uml-line inheritance"/>}{name(diagram.to)}
    {diagram.other&&<><i className="uml-line reverse"/>{name(diagram.other)}</>}
  </div><div className="uml-boxes">{diagram.boxes.map(b=><div className="uml-box" key={b.name}>
    <b>{diagram.relation==='herança'&&b.name===diagram.to?'«abstrata» ':''}{b.name}</b>
    {!!b.fields.length&&<div>{b.fields.map(f=><code key={f}>{f}</code>)}</div>}
    <div>{b.methods.map(m=><code key={m}>{m}</code>)}</div>
  </div>)}</div></div>;
}

function InverseUml({exercises}:{exercises:Exercise[]}) {
  const choices=exercises.filter(e=>e.diagram).slice(0,6);
  const [id,setId]=useState('');
  const exercise=choices.find(e=>e.id===id)??choices[0];
  const [solution,setSolution]=useState<Files>();
  const [shown,setShown]=useState(false);
  const [text,setText]=useStored<Record<string,string>>('uml.reverse',{});
  const [error,setError]=useState('');
  useEffect(()=>{
    let valid=true;
    setSolution(undefined);setShown(false);setError('');
    if (exercise) api<Files>('solution',{id:exercise.id}).then(data=>{if(valid)setSolution(data);}).catch(e=>{if(valid)setError(e.message);});
    return ()=>{valid=false;};
  },[exercise]);
  return <section className="panel pad prose"><h2>Do código para o diagrama</h2><p>Leia as classes, desenhe a relação em papel e anote nomes, atributos, tipos, visibilidade, assinaturas e multiplicidades. Reveja a resposta ao finalizar.</p>
  {exercise&&<><label className="input-label">Projeto<select value={exercise.id} onChange={e=>setId(e.target.value)}>{choices.map(ex=><option key={ex.id} value={ex.id}>{ex.title}</option>)}</select></label>
  {error&&<p className="error-text">{error}</p>}
  {solution&&Object.entries(solution).filter(([file])=>file!=='Main.java').map(([file,code])=><div key={file}><h3>{file}</h3><pre>{code}</pre></div>)}
  <label className="input-label">Minha interpretação<textarea rows={4} value={text[exercise.id]||''} onChange={e=>setText({...text,[exercise.id]:e.target.value})}/></label>
  <button className="btn" onClick={()=>setShown(!shown)}>{shown?'Ocultar diagrama':'Conferir diagrama'}</button>
  {shown&&exercise.diagram&&<UmlDiagram diagram={exercise.diagram}/>}</>}
  </section>;
}

function PaperReading() {
  const [index,setIndex]=useState(0);
  const [drafts,setDrafts]=useStored<Record<number,string>>('paper.reading',{});
  const [submitted,setSubmitted]=useStored<Record<number,string>>('paper.reading.submitted',{});
  const question=exams[index];
  const draft=drafts[index]??'';
  const previous=submitted[index];
  return <section className="panel pad prose">
    <h2>Previsão de saída</h2><p>Faça um teste de mesa no papel. Digite exatamente a saída que você previu e entregue para conferir.</p>
    <label className="input-label">Questão<select value={index} onChange={e=>setIndex(Number(e.target.value))}>{exams.map((ex,i)=><option key={ex.name} value={i}>{i+1}. {ex.name}</option>)}</select></label>
    <pre>{question.predict}</pre>
    <label className="input-label">Saída prevista<textarea rows={2} value={draft} onChange={e=>setDrafts({...drafts,[index]:e.target.value})}/></label>
    <button className="btn primary" disabled={!draft.trim()} onClick={()=>setSubmitted({...submitted,[index]:draft})}>Entregar previsão</button>
    {previous!==undefined&&<div className="notice" role="status">
      <b className={previous.trim()===question.outcome?'green-text':'error-text'}>{previous.trim()===question.outcome?'Resposta correta.':'A saída prevista diverge do programa.'}</b>
      <p>Sua previsão: <code>{previous}</code> · Saída esperada: <code>{question.outcome}</code></p>
    </div>}
  </section>;
}

function ExerciseList({exercises,kind,progress}:{exercises:Exercise[];kind:'exercicios'|'uml'|'papel';progress:Progress}) {
  const [search,setSearch]=useState('');
  const [group,setGroup]=useState('');
  const [level,setLevel]=useState('');
  const [inverse,setInverse]=useState(false);
  const [reading,setReading]=useState(false);
  const done=completed(progress);
  const scoped=kind==='uml'?exercises.filter(ex=>ex.diagram):exercises;
  const visible=scoped.filter(ex=>(!group||ex.group===Number(group))&&(!level||ex.difficulty===level)&&[ex.title,ex.context,...ex.concepts].some(s=>s.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))));
  const meta={
    exercicios:['Exercícios práticos','Pratique com 60 desafios e valide seu código com testes reais.'],
    uml:['Laboratório UML','Interprete diagramas de classes e transforme os contratos em código Java.'],
    papel:['Programação no papel','Resolva à mão, transcreva exatamente o que escreveu e entregue para corrigir.']
  }[kind];
  return <><Header title={meta[0]} description={meta[1]}/>
    {kind==='uml'&&<div className="segmented"><button className={'btn '+(!inverse?'primary':'')} onClick={()=>setInverse(false)}>Diagrama → Código</button><button className={'btn '+(inverse?'primary':'')} onClick={()=>setInverse(true)}>Código → Diagrama</button></div>}
    {kind==='papel'&&<><div className="panel paper-steps"><span><b>1</b> Resolva em uma folha</span><span><b>2</b> Transcreva o código</span><span><b>3</b> Entregue para corrigir</span></div><div className="segmented"><button className={'btn '+(!reading?'primary':'')} onClick={()=>setReading(false)}>Escrever código</button><button className={'btn '+(reading?'primary':'')} onClick={()=>setReading(true)}>Prever saída</button></div></>}
    {reading?<PaperReading/>:inverse?<InverseUml exercises={exercises}/>:<>
      <div className="filters"><label className="search"><Search size={17}/><input aria-label="Buscar exercícios" placeholder="Buscar exercício…" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <select aria-label="Filtrar por assunto" value={group} onChange={e=>setGroup(e.target.value)}><option value="">Todos os assuntos</option>{groups.map((g,i)=><option key={g} value={i}>{g}</option>)}</select>
      <select aria-label="Filtrar por nível" value={level} onChange={e=>setLevel(e.target.value)}><option value="">Todas as dificuldades</option>{['Iniciante','Intermediário','Avançado','Nível de prova'].map(l=><option key={l}>{l}</option>)}</select></div>
      <p className="muted mini">{visible.length} {visible.length===1?'atividade':'atividades'}</p>
      <div className="panel exercise-list">{visible.map(ex=><a key={ex.id} href={href(kind+'/'+ex.id)} className="exercise-row">
        <IconBox icon={done.has(ex.id)?CircleCheck:kind==='uml'?Network:kind==='papel'?NotebookPen:Code2} color={done.has(ex.id)?'green':'blue'}/>
        <div className="exercise-row-copy"><h3>{ex.title}</h3><p>{groups[ex.group]} · {ex.context}</p></div>
        <Tag color={ex.difficulty==='Iniciante'?'green':ex.difficulty==='Nível de prova'?'amber':'violet'}>{ex.difficulty}</Tag>
        <span className="row-time"><Clock3 size={14}/> {ex.minutes} min</span><ChevronRight size={17}/>
      </a>)}{!visible.length&&<p className="pad muted">Nenhuma atividade corresponde aos filtros.</p>}</div>
    </>}
  </>;
}

function ExercisePage({exercise,kind,theme,record}:{exercise:Exercise;kind:'exercicios'|'uml'|'papel';theme:'light'|'dark';record:(id:string,grade:Grade,files:Files,mode:string)=>void}) {
  const paper=kind==='papel';
  return <>
    <a className="back" href={href(kind)}><ArrowLeft size={16}/> {routeNames[kind]}</a>
    <Header title={exercise.title} description={exercise.context} action={<div className="inline"><Tag>{exercise.difficulty}</Tag><span className="muted inline"><Clock3 size={15}/> {exercise.minutes} min</span></div>}/>
    <div className="workbench">
      <div className="stack">
        <section className="panel pad prose"><h2>Enunciado</h2><p>{exercise.prompt}</p>
          {exercise.diagram&&<UmlDiagram diagram={exercise.diagram}/>}
          <h3>Critérios de avaliação</h3><ul>{exercise.criteria.map(c=><li key={c}>{c}</li>)}</ul>
          {exercise.example.input&&<><h3>Entrada de exemplo</h3><pre>{exercise.example.input}</pre></>}
          <h3>Saída esperada</h3><pre>{exercise.example.expected||'Sem saída'}</pre>
          {!paper&&<><h3>Testes</h3><ul>{exercise.tests.map(t=><li key={t}>{t}</li>)}<li>{exercise.hidden} {exercise.hidden===1?'caso oculto':'casos ocultos'} na correção completa</li></ul></>}
          <h3>Arquivos esperados</h3><div className="inline wrap">{exercise.files.map(f=><Tag key={f}>{f}</Tag>)}</div>
        </section>
        {!paper&&<Hints exercise={exercise}/>}
      </div>
      <WorkspaceEditor key={kind+exercise.id} mode={paper?'paper':'practice'} theme={theme} exercise={exercise}
        onGrade={(g,f)=>record(exercise.id,g,f,paper?'papel':'prática')}/>
    </div>
  </>;
}

function Review({progress,exercises,tutor=false}:{progress:Progress;exercises:Exercise[];tutor?:boolean}) {
  const errors=progress.attempts.filter(a=>a.passed<a.total);
  const [selection,setSelection]=useState('');
  const [step,setStep]=useState(1);
  const attempt=errors.find(a=>String(a.at)+a.id===selection)??errors[0];
  const ex=exercises.find(e=>e.id===attempt?.id);
  const fail=attempt?.results.find(r=>r.status!=='pass');
  const info=fail&&attempt?diagnosis(latestError(attempt),fail.status):undefined;
  return <><Header title={tutor?'Professor Virtual Java':'Meus erros'} description={tutor?'Dicas cadastradas e explicações a partir dos resultados do seu código.':'Consulte diagnósticos reais e acompanhe suas novas tentativas.'}/>
    {!errors.length&&<div className="panel empty"><IconBox icon={tutor?GraduationCap:CircleCheck}/><h2>Você ainda não registrou erros</h2><p>Entregue um exercício para receber um diagnóstico e orientações.</p><a className="btn primary" href={href('exercicios')}>Escolher exercício <ArrowRight size={16}/></a></div>}
    {!!errors.length&&attempt&&info&&<div className="two-column">
      <div className="panel pad prose"><h2>{tutor?'Diagnóstico e próxima tentativa':'Tentativa registrada'}</h2>
      <label className="input-label">Tentativa<select value={String(attempt.at)+attempt.id} onChange={e=>{setSelection(e.target.value);setStep(1);}}>{errors.map(a=><option key={String(a.at)+a.id} value={String(a.at)+a.id}>{exercises.find(e=>e.id===a.id)?.title||a.id} · {new Date(a.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</option>)}</select></label>
      <h3>{info.topic}</h3><p>{info.why}</p>
      {latestError(attempt)&&<pre>{latestError(attempt)}</pre>}
      {!latestError(attempt)&&fail&&<p className="muted">{fail.name} · {statusNames[fail.status]}</p>}
      <ol><li><b>Dica conceitual.</b> {info.tip}</li>
        {step>=2&&<li><b>Orientação de raciocínio.</b> {ex?.hints[1]||'Faça um teste de mesa e compare cada estado com o contrato.'}</li>}
        {step>=3&&<li><b>Fragmento de sintaxe.</b> {ex?.hints[2]||'Confira a assinatura e os tipos de cada parâmetro.'}</li>}
      </ol>
      <div className="inline wrap">
        {step<3&&<button className="btn" onClick={()=>setStep(step+1)}>Mostrar nível {step+1}</button>}
        {ex&&<a className="btn primary" href={href((attempt.mode==='papel'?'papel/':'exercicios/')+ex.id)}>Tentar novamente <ArrowRight size={15}/></a>}
      </div>
      {!tutor&&<><h3>Código entregue</h3>{Object.entries(attempt.files).map(([name,code])=><details key={name}><summary>{name}</summary><pre>{code}</pre></details>)}</>}
      </div>
      <div className="stack"><div className="panel pad prose"><h3>Histórico do exercício</h3>{progress.attempts.filter(a=>a.id===attempt.id).map(a=><p key={a.at}><span className={a.passed===a.total?'green-text':'error-text'}>{a.passed}/{a.total} testes</span> · {todayDate.format(a.at)} · {a.mode}</p>)}
        {ex&&<a href={href('trilhas/'+modules[ex.module].slug)} className="btn">Revisar {modules[ex.module].title}</a>}
      </div>{ex&&<Hints exercise={ex}/>}</div>
    </div>}
  </>;
}

type SheetBlock={id:number;title:string;body:string;side:0|1;enabled:boolean};
const defaultSheet:SheetBlock[]=fragments.map(([title,body],id)=>({id,title,body,side:id<11?0:1,enabled:true}));
function Consultation({progress}:{progress:Progress}) {
  const [blocks,setBlocks]=useStored('sheet.v1',defaultSheet);
  const [side,setSide]=useState<0|1>(0);
  const [edit,setEdit]=useState<number>();
  function change(id:number,update:Partial<SheetBlock>){setBlocks(b=>b.map(row=>row.id===id?{...row,...update}:row));}
  function move(id:number,direction:number) {
    setBlocks(current=>{
      const items=current.filter(row=>row.side===side);
      const item=items.findIndex(row=>row.id===id);
      const other=items[item+direction];
      if (!other) return current;
      const copy=[...current],a=copy.findIndex(row=>row.id===id),b=copy.findIndex(row=>row.id===other.id);
      [copy[a],copy[b]]=[copy[b],copy[a]];
      return copy;
    });
  }
  const recent=progress.attempts.find(a=>a.passed<a.total);
  const recommended=recent?diagnosis(latestError(recent),recent.results.find(r=>r.status!=='pass')?.status||''):undefined;
  return <><Header title="Folha de consulta" description="Organize fragmentos independentes para copiar em uma folha A4 frente e verso." action={<button className="btn" onClick={()=>window.print()}>Imprimir prévia</button>}/>
    <div className="two-column sheet-layout">
      <div className="panel pad prose sheet-controls"><h2>Conteúdo da folha</h2>
        {recommended&&<p className="notice">Prioridade de revisão: {recommended.topic}.</p>}
        <div className="segmented"><button className={'btn '+(side===0?'primary':'')} onClick={()=>setSide(0)}>Frente</button><button className={'btn '+(side===1?'primary':'')} onClick={()=>setSide(1)}>Verso</button></div>
        {blocks.filter(b=>b.side===side).map((block,idx,arr)=><div className="sheet-control" key={block.id}>
          <div className="inline"><label><input type="checkbox" checked={block.enabled} onChange={e=>change(block.id,{enabled:e.target.checked})}/> {block.title}</label>
          <button className="icon-btn" aria-label={'Subir '+block.title} disabled={idx===0} onClick={()=>move(block.id,-1)}><ArrowUp size={15}/></button>
          <button className="icon-btn" aria-label={'Descer '+block.title} disabled={idx===arr.length-1} onClick={()=>move(block.id,1)}><ArrowDown size={15}/></button>
          <button className="btn tiny flat" onClick={()=>setEdit(edit===block.id?undefined:block.id)}>Editar</button></div>
          {edit===block.id&&<div className="stack edit-block"><input aria-label="Título do fragmento" maxLength={80} value={block.title} onChange={e=>change(block.id,{title:e.target.value})}/>
          <textarea aria-label="Fragmento" rows={3} maxLength={450} value={block.body} onChange={e=>change(block.id,{body:e.target.value})}/>
          <div className="inline"><button className="btn tiny" onClick={()=>{change(block.id,{side:side===0?1:0});setEdit(undefined);}}>Mover de lado</button>
          <button className="btn tiny flat" onClick={()=>{setBlocks(list=>list.filter(b=>b.id!==block.id));setEdit(undefined);}}>Remover bloco</button></div></div>}
        </div>)}
        <button className="btn" onClick={()=>{const id=Date.now();setBlocks([...blocks,{id,title:'Novo fragmento',body:'',side,enabled:true}]);setEdit(id);}}>Adicionar bloco</button>
      </div>
      <div className="sheet-previews">{([0,1] as const).map(i=>{
        const shown=blocks.filter(b=>b.enabled&&b.side===i);
        const lines=shown.reduce((n,b)=>n+2+b.body.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length/37)),0),0);
        return <section key={i} className="sheet-page"><header><h3>{i===0?'Frente':'Verso'}</h3><span>{lines} / 100 linhas estimadas</span></header><div className="sheet-columns">{shown.map(b=><article key={b.id}><b>{b.title}</b><pre>{b.body}</pre></article>)}</div>
        {lines>100&&<p>Espaço estimado excedido. Reduza os fragmentos ou mova blocos.</p>}</section>;
      })}</div>
    </div>
  </>;
}

function Plan({progress,exercises}:{progress:Progress;exercises:Exercise[]}) {
  const [tasks,setTasks]=useStored('study-plan.v1',plan.map(([day,title,url],id)=>({day,title,url,id,done:false})));
  function move(i:number,by:number){
    const reordered=[...tasks];[reordered[i],reordered[i+by]]=[reordered[i+by],reordered[i]];setTasks(reordered);
  }
  const weakness=progress.attempts.find(a=>a.passed<a.total);
  const suggested=exercises.find(e=>e.id===weakness?.id);
  return <><Header title="Plano de estudos" description="Organize sua preparação até a prova de 7 de dezembro de 2026."/>
    <div className="panel pad plan-head"><div className="inline"><IconBox icon={CalendarDays}/><div><h2>Preparação para a prova</h2><p className="muted">{tasks.filter(t=>t.done).length} de {tasks.length} tarefas concluídas</p></div></div>
    <Bar value={Math.round(100*tasks.filter(t=>t.done).length/tasks.length)} label="Tarefas concluídas"/>
    {suggested&&<div className="notice inline wrap">Sugestão com base na última dificuldade: <a href={href('exercicios/'+suggested.id)}>{suggested.title}</a>.
      <button className="btn tiny" onClick={()=>{
        const url='exercicios/'+suggested.id;
        setTasks(current=>{
          const existing=current.find(task=>task.url===url);
          const day=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit'}).format(Date.now());
          return [{id:existing?.id??Date.now(),day,title:'Revisar '+suggested.title,url,done:false},...current.filter(task=>task.url!==url)];
        });
      }}>Priorizar revisão</button>
    </div>}</div>
    <div className="panel plan-list">{tasks.map((t,i)=><div className="plan-row" key={t.id}>
      <input type="checkbox" aria-label={'Concluir '+t.title} checked={t.done} onChange={()=>setTasks(tasks.map(row=>row.id===t.id?{...row,done:!row.done}:row))}/>
      <span className="mono muted">{t.day}</span><a className={t.done?'struck':''} href={href(t.url)}>{t.title} <ArrowUpRight size={13}/></a>
      <button className="icon-btn" aria-label={'Subir '+t.title} disabled={!i} onClick={()=>move(i,-1)}><ArrowUp size={16}/></button>
      <button className="icon-btn" aria-label={'Descer '+t.title} disabled={i===tasks.length-1} onClick={()=>move(i,1)}><ArrowDown size={16}/></button>
    </div>)}</div>
  </>;
}

function Performance({progress,exercises}:{progress:Progress;exercises:Exercise[]}) {
  const done=completed(progress).size;
  const gradedExams=progress.exams.filter(exam=>!exam.localProjects);
  const average=gradedExams.length?gradedExams.reduce((s,e)=>s+e.score,0)/gradedExams.length:0;
  const pass=progress.attempts.length?Math.round(100*progress.attempts.filter(a=>a.passed===a.total).length/progress.attempts.length):0;
  const prep=Math.round(25*progress.lessons.length/lessonCount+45*done/60+30*average/10);
  const problems=Object.entries(progress.attempts.filter(a=>a.passed<a.total).reduce<Record<string,number>>((obj,a)=>{
    const name=diagnosis(latestError(a),a.results.find(r=>r.status!=='pass')?.status||'').topic;obj[name]=(obj[name]||0)+1;return obj;
  },{})).sort((a,b)=>b[1]-a[1]);
  const recommended=exercises.find(ex=>ex.id===progress.attempts.find(a=>a.passed<a.total)?.id);
  return <><Header title="Meu desempenho" description="Veja o progresso calculado a partir das aulas, entregas e simulados registrados neste navegador."/>
    <div className="stats">{[
      ['Preparação estimada',prep+'%','25% aulas · 45% exercícios · 30% simulados'],
      ['Exercícios concluídos',done+' / 60',`${60-done} pendentes`],
      ['Taxa de aprovação',progress.attempts.length?pass+'%':'—',`${progress.attempts.length} tentativas corrigidas`],
      ['Média dos simulados',gradedExams.length?average.toFixed(1).replace('.',','):'—',`${Math.floor(progress.seconds/60)} min de estudo ativo`]
    ].map(([label,value,note])=><div className="panel pad" key={label}><span className="muted">{label}</span><div className="stat-value">{value}</div><small>{note}</small></div>)}</div>
    <div className="two-column">
     <div className="panel pad prose"><h2>Progresso por módulo</h2>
     {modules.map((m,idx)=>{
       const total=lessons[idx].length, finished=lessons[idx].filter(l=>progress.lessons.includes(l.id)).length;
       const relevant=exercises.filter(ex=>ex.module===idx);
       return <div key={m.slug} className="performance-row"><div className="inline split"><b>{m.title}</b><span className="muted">{finished}/{total} aulas{relevant.length>0&&' · '+relevant.filter(ex=>completed(progress).has(ex.id)).length+'/'+relevant.length+' exercícios'}</span></div><Bar label={m.title} value={Math.round(100*finished/total)}/></div>;
     })}<h3>Evolução nas últimas entregas</h3>
      {!progress.attempts.length?<p className="muted">A evolução aparece após sua primeira entrega.</p>:<div className="evolution">{progress.attempts.slice(0,12).reverse().map(a=><div key={a.at} title={a.passed+'/'+a.total+' testes'}><span style={{height:Math.max(4,100*a.passed/a.total)+'%'}}/><small>{todayDate.format(a.at).slice(0,5)}</small></div>)}</div>}
     </div>
     <div className="panel pad prose"><h2>Prioridades de revisão</h2>
      {problems.length?<ul>{problems.map(([topic,count])=><li key={topic}>{topic} · {count} {count===1?'registro':'registros'}</li>)}</ul>:<p className="muted">As dificuldades serão identificadas nas próximas entregas.</p>}
      {recommended&&<a className="btn" href={href('exercicios/'+recommended.id)}>Revisar {recommended.title} <ArrowRight size={15}/></a>}
      <h3>Histórico de simulados</h3>{progress.exams.length?progress.exams.map(e=><p key={e.at}>{e.name} · {examScore(e)} · {todayDate.format(e.at)}</p>):<p className="muted">Nenhum simulado entregue.</p>}
     </div>
    </div>
  </>;
}

function App({ account, logout, onProfile }: {account?: Account; logout?: () => Promise<void>;onProfile?:(account:Account)=>void}) {
  const [path,setPath]=useState(route);
  const [theme,setTheme]=useStored<'dark'|'light'>('theme','light');
  const [progress,setProgress]=useStored('progress.v1',initial);
  const [catalog,setCatalog]=useState<Exercise[]>([]);
  const [error,setError]=useState('');
  const [storage,setStorage]=useState(false);
  const [openGroup,setOpenGroup]=useState<string|null>(null);
  const navRef=useRef<HTMLElement>(null);
  const viewRef=useRef<HTMLDivElement>(null);
  const examLockRef=useRef(false);
  const [page,id,detail]=path.split('?')[0].split('/');
  const query=new URLSearchParams(path.split('?')[1]??'');
  const examLocked=Boolean(progress.exam);
  const activePage=examLocked?'simulados':page;
  const scene=activePage==='experiencias' ? experiences.find(item=>item.id===id) : undefined;
  const isPractice=page==='exercicios'||page==='uml'||page==='papel';
  const exercise=catalog.find(x=>x.id===id);
  const load=()=>{setError('');api<Exercise[]>('exercises').then(setCatalog).catch(e=>setError(e.message));};
  useEffect(()=>{examLockRef.current=examLocked;},[examLocked]);
  useEffect(()=>{
    load();
    let current=route();
    let entrance:Animation|undefined;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const hash=()=>{
      const next=route();
      if (next===current) return;
      const sameView=next.split('?')[0]===current.split('?')[0];
      current=next;
      entrance?.cancel();
      window.scrollTo({top:0,behavior:'instant'});
      flushSync(()=>{setPath(next);setOpenGroup(null);});
      if (reduced.matches || sameView || examLockRef.current) return;
      entrance=viewRef.current?.animate?.([
        {opacity:0,translate:'0 24px',clipPath:'inset(7% 0 0 round 16px)'},
        {opacity:1,translate:'0 0',clipPath:'inset(0 round 0px)'}
      ],{duration:430,easing:'cubic-bezier(.18,.75,.23,1)'});
    };
    const reduceMotion=()=>{if (reduced.matches) entrance?.cancel();};
    const unavailable=()=>setStorage(true);
    window.addEventListener('hashchange',hash);
    reduced.addEventListener('change',reduceMotion);
    window.addEventListener('javalab.storage',unavailable);
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible' && document.hasFocus())setProgress(p=>({...p,seconds:p.seconds+15}));},15000);
    return ()=>{
      entrance?.cancel();
      reduced.removeEventListener('change',reduceMotion);
      window.removeEventListener('hashchange',hash);
      window.removeEventListener('javalab.storage',unavailable);
      window.clearInterval(timer);
    };
  },[setProgress]);
  useEffect(()=>{
    if(!openGroup)return;
    const closeOutside=(event:PointerEvent)=>{
      if(!navRef.current?.contains(event.target as Node))setOpenGroup(null);
    };
    document.addEventListener('pointerdown',closeOutside);
    return ()=>document.removeEventListener('pointerdown',closeOutside);
  },[openGroup]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;},[theme]);
  useEffect(()=>{document.title=(routeNames[activePage]||'Início')+' · Estudyng';},[activePage]);
  function moveGlass(item:Element|null|undefined) {
    const nav=navRef.current;
    if (!nav) return;
    if (!item) {
      nav.style.setProperty('--lens-opacity','0');
      return;
    }
    const lens=item.getBoundingClientRect();
    const dock=nav.getBoundingClientRect();
    nav.style.setProperty('--lens-left',`${lens.left-dock.left-nav.clientLeft}px`);
    nav.style.setProperty('--lens-top',`${lens.top-dock.top-nav.clientTop}px`);
    nav.style.setProperty('--lens-width',`${lens.width}px`);
    nav.style.setProperty('--lens-height',`${lens.height}px`);
    nav.style.setProperty('--lens-opacity','1');
  }
  const resetGlass=()=>moveGlass(navRef.current?.querySelector(':scope > .nav-item.selected, :scope > .nav-group > button.selected'));
  useEffect(()=>{
    const nav=navRef.current;
    if (!nav) return;
    resetGlass();
    const resize=new ResizeObserver(resetGlass);
    resize.observe(nav);
    return ()=>resize.disconnect();
  },[activePage]);
  function record(exerciseId:string,g:Grade,files:Files,mode:string){
    const attempt:Attempt={id:exerciseId,at:Date.now(),passed:g.passed,total:g.total,files,results:g.results,mode};
    setProgress(p=>({...p,attempts:[attempt,...p.attempts]}));
  }
  const item=(url:string,label:string,Icon:LucideIcon)=>{
    const selected=url.includes('/') ? !examLocked && (path.split('?')[0]===url || path.startsWith(url+'/')) : activePage===url && !(url==='dashboard' && id);
    const disabled=examLocked&&url!=='simulados';
    return <a key={url} className={'nav-item'+(selected?' selected':'')} href={href(url)} aria-current={selected?'page':undefined} aria-disabled={disabled||undefined} onClick={e=>{
      if(disabled)e.preventDefault();
      else {
        e.currentTarget.closest('.nav-group')?.querySelector('button')?.focus();
        setOpenGroup(null);
      }
    }}><Icon size={17} strokeWidth={1.8}/><span>{label}</span></a>;
  };
  return <div className={'shell'+(activePage==='dashboard'?' studio-shell':'')+(scene?' scene-shell':'')}>
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href={href('dashboard')} aria-disabled={examLocked||undefined} onClick={e=>{if(examLocked)e.preventDefault();}}><span className="brand-icon"><BookOpen size={20} strokeWidth={2.1}/></span><b>estudyng<span>.</span></b></a>
        <nav ref={navRef} className="top-nav glass-nav" aria-label="Navegação principal" onPointerLeave={resetGlass}
          onPointerMove={event=>{
            const item=(event.target as HTMLElement).closest('.nav-item');
            if (item&&!item.closest('.nav-dropdown')) moveGlass(item);
          }} onFocus={event=>{
            const item=(event.target as HTMLElement).closest('.nav-item');
            if (item&&!item.closest('.nav-dropdown')&&item.matches(':focus-visible')) moveGlass(item);
          }} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))resetGlass();}}>
          <span className="glass-lens" aria-hidden="true"/>
          {item('dashboard','Início',Sparkles)}
          {item('dashboard/tutor','Tutor',BookOpen)}
          {item('materiais','Materiais',Presentation)}
          {item('professor','Professor',GraduationCap)}
          {item('jogos','Jogos',Gamepad2)}
          {categories.map(group=>{
            const expanded=openGroup===group.id;
            const selected=group.items.some(([url])=>url===activePage||(!examLocked && url===path));
            return <div className="nav-group" key={group.id} onBlur={e=>{
              if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpenGroup(current=>current===group.id?null:current);
            }} onKeyDown={e=>{
              if(e.key==='Escape'&&expanded){
                e.currentTarget.querySelector('button')?.focus();
                setOpenGroup(null);
              }
            }}>
              <button type="button" className={'nav-item'+(selected?' selected':'')} aria-expanded={expanded} aria-controls={'nav-'+group.id} onClick={e=>{
                e.currentTarget.focus();
                setOpenGroup(current=>current===group.id?null:group.id);
              }}>
                {group.label}<ChevronDown size={14}/>
              </button>
              <div className="nav-dropdown" id={'nav-'+group.id} hidden={!expanded}>
                {group.items.map(([url,label,Icon])=>item(url,label,Icon))}
              </div>
            </div>;
          })}
          {item('desempenho','Progresso',ChartNoAxesColumnIncreasing)}
        </nav>
        <div className="top-actions">
          {localEdition&&<span className="live-label">Modo local</span>}
          <button className="icon-btn theme-toggle" aria-label={theme==='dark'?'Ativar tema claro':'Ativar tema escuro'} title={theme==='dark'?'Tema claro':'Tema escuro'} onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
          {account&&logout&&onProfile&&<AccountMenu account={account} logout={logout} onProfile={onProfile}/>}
        </div>
      </div>
      {activePage!=='experiencias'&&<div className="site-reading-progress" aria-hidden="true"/>}
    </header>
    <main className="content">
      <div className="route-view" ref={viewRef}>
      {storage&&<div className="notice" role="alert">O navegador não conseguiu gravar todos os dados locais. As alterações recentes podem ser perdidas ao fechar a página.</div>}
      {error&&page!=='dashboard'&&<div className="notice error-text" role="alert">{error} <button className="btn tiny" onClick={load}>Tentar novamente</button></div>}
      <div hidden={activePage!=='dashboard'&&activePage!=='jogos'}><StudyStudio progress={progress} visible={activePage==='dashboard'||activePage==='jogos'}
        section={activePage==='jogos'?'minijogos':activePage==='dashboard'?id:undefined} projectRoute={id==='projetos'?detail:undefined}
        sessionRoute={id==='tutor'?detail:undefined} incoming={query.get('pergunta')??undefined}/></div>
      <div key={scene?.id??activePage} hidden={activePage==='dashboard'||activePage==='jogos'}>
      {activePage==='simulados'?<ExamPage exercises={catalog} theme={theme} progress={progress} setProgress={setProgress} DiagramView={UmlDiagram} record={record}/>:<>
        {page==='java'&&<Dashboard progress={progress} exercises={catalog}/>}
        {page==='trilhas'&&<Trails slug={id} lesson={detail} progress={progress} mark={lesson=>setProgress(p=>({...p,lessons:p.lessons.includes(lesson)?p.lessons.filter(l=>l!==lesson):[...p.lessons,lesson]}))}/>}
        {isPractice&&(exercise?<ExercisePage key={page+id} exercise={exercise} kind={page} theme={theme} record={record}/>:<ExerciseList key={page} exercises={catalog} kind={page} progress={progress}/>)}
        {page==='ide'&&<><Header title="IDE Java" description={localEdition?localJavaNotice:'Escreva, compile e execute Java 21 com vários arquivos e entrada padrão.'}/><WorkspaceEditor mode="free" theme={theme}/></>}
        {page==='erros'&&<Review progress={progress} exercises={catalog}/>}
        {page==='tutor'&&<Review key="tutor" progress={progress} exercises={catalog} tutor/>}
        {page==='consulta'&&<Consultation progress={progress}/>}
        {page==='plano'&&<Plan exercises={catalog} progress={progress}/>}
        {page==='desempenho'&&<Performance progress={progress} exercises={catalog}/>}
        {page==='experiencias'&&(scene?<ExperienceScene id={scene.id}/>:<ExperienceIndex progress={progress}/>)}
        {page==='pro'&&<ProPage/>}
        {(page==='materiais'||page==='professor')&&<MaterialStudio teacher={page==='professor'} account={account} onAccount={onProfile}
          onAsk={topic=>{location.hash='#/dashboard/tutor?pergunta='+encodeURIComponent('Me ajude a revisar '+topic);}}/>}
        {!routeNames[page]&&<div className="panel empty"><h2>Página indisponível</h2><a className="btn" href={href('dashboard')}>Voltar ao início</a></div>}
      </>}
      </div>
      </div>
      <footer className="page-footer"><span>Estudyng</span>{activePage==='java'&&<span>Material de Backend Java <b>·</b> SENAI Ribeirão Preto</span>}</footer>
    </main>
    {account?.role==='student'&&!examLocked&&<StudyRobot/>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><SessionGate>{(account,logout,onProfile)=><App account={account} logout={logout} onProfile={onProfile}/>}</SessionGate></StrictMode>);
