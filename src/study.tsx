import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, ArrowUp, BookOpen, CalendarDays, ChevronRight, CircleCheck, CircleHelp, ClipboardList, Clock3, Download, ExternalLink, Globe2, Layers3, MessageCircle, Paperclip, Plus, Sparkles, Square } from 'lucide-react';
import { api, completed, daysToExam, localEdition, useStored } from './state';
import type { Progress } from './state';
import type { StudyMessage, StudyProject, StudyQuestion, StudyReply, StudySession, StudyStage } from './study-types';
import { useStudyWorkspace } from './study-workspace';
import { StudyProjects } from './study-projects';
import type { StudyAttachment } from './study-pdf';
import { StudyGames } from './study-games';
import { QuestionPractice } from './question-practice';
import { StudyLoader } from './design/study-motion';
import { StudyWorkflow } from './design/experiences';
import { ImmersiveStudy } from './design/immersive-study';
import { StudyPanorama } from './study-companion';
import { useAppearance } from './appearance';
import './study.css';

const modes = [
  { id: 'chat', label: 'Conversar com a IA', icon: MessageCircle },
  { id: 'explain', label: 'Explicar', icon: BookOpen },
  { id: 'quiz', label: 'Treinar para prova', icon: CircleHelp },
  { id: 'plan', label: 'Montar plano', icon: CalendarDays }
] as const;
type StudentMode=typeof modes[number]['id'];

const stages = {
  general: 'Formação livre',
  fundamental: 'Ensino fundamental',
  medio: 'Ensino médio',
  superior: 'Ensino superior'
} satisfies Record<StudyStage, string>;

const examples = {
  general: ['Me explique frações com um exemplo.', 'Quero praticar fotossíntese com perguntas comentadas.', 'Tenho 30 minutos para revisar estatística.', 'Crie exercícios de interpretação de texto com dificuldade progressiva.'],
  fundamental: ['Explique frações para o 6º ano com um exemplo do cotidiano.', 'Gere questões de interpretação de texto para o 8º ano.', 'Tenho 30 minutos para revisar frações antes da prova.', 'Crie uma lista de frações para minha turma do 6º ano.'],
  medio: ['Como encontro as raízes de uma função quadrática?', 'Gere questões sobre Revolução Industrial para o ensino médio.', 'Tenho 30 minutos para revisar função quadrática.', 'Prepare exercícios de função quadrática para o 1º ano.'],
  superior: ['Explique derivadas com um exemplo resolvido.', 'Gere exercícios de estatística descritiva para minha prova.', 'Tenho 30 minutos para revisar derivadas.', 'Crie uma lista de derivadas para minha turma de Cálculo I.']
} satisfies Record<StudyStage, string[]>;

const subjects = [
  ['Matemática','Explique porcentagens com um exemplo do cotidiano.'],
  ['Ciências','Como a fotossíntese ajuda uma planta a crescer?'],
  ['Português','Me ajude a distinguir informação explícita e inferência em um texto.'],
  ['História','Quais foram as principais mudanças da Revolução Industrial?'],
  ['Geografia','Como funcionam os fusos horários no Brasil?'],
  ['Inglês','Me ensine a usar o simple past com frases curtas.']
];

type Level = 'iniciante' | 'intermediário' | 'avançado';
const conversationLimit = 160;

function score(messages: StudyMessage[]) {
  let correct = 0;
  let total = 0;
  const missed: string[] = [];
  messages.forEach(message => message.questions?.forEach((question, index) => {
    const answer = message.answers?.[index];
    if (answer === undefined) return;
    total++;
    if (answer === question.correct) correct++;
    else missed.push(question.prompt);
  }));
  return { correct, total, missed:missed.slice(-3).reverse() };
}

function Worksheet({text,questions}: {text:string;questions:StudyQuestion[]}) {
  function answerKey(question:StudyQuestion) {
    return question.options.length ? question.options[question.correct] + ' — ' + question.feedback : question.feedback;
  }

  function download(includeAnswers:boolean) {
    const activity = questions.map((question,index)=>[
      (index+1) + '. ' + question.prompt,
      ...question.options.map((option,index)=>String.fromCharCode(65+index) + ') ' + option)
    ].join('\n')).join('\n\n');
    const key = questions.map((question,index)=>(index+1) + '. ' + answerKey(question)).join('\n');
    const contents = text + '\n\n' + activity + (includeAnswers ? '\n\nGABARITO COMENTADO\n\n' + key : '');
    const url=URL.createObjectURL(new Blob([contents],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;
    link.download=includeAnswers?'estudyng-lista-com-gabarito.txt':'estudyng-lista-da-turma.txt';
    link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  return <div className="study-worksheet">
    <ol className="worksheet-questions">{questions.map((question,index)=><li key={index}>
      <strong>{question.prompt}</strong>
      {question.options.length>0&&<ol type="A">{question.options.map((option,index)=><li key={index}>{option}</li>)}</ol>}
    </li>)}</ol>
    <details>
      <summary>Ver gabarito comentado</summary>
      <ol>{questions.map((question,index)=><li key={index}>{answerKey(question)}</li>)}</ol>
    </details>
    <div className="inline wrap">
      <button className="btn tiny" type="button" onClick={()=>download(false)}><Download size={14}/> Baixar lista da turma</button>
      <button className="btn tiny" type="button" onClick={()=>download(true)}><Download size={14}/> Baixar com gabarito</button>
    </div>
  </div>;
}

export function StudyStudio({ progress, section, visible, projectRoute, sessionRoute, incoming }: {
  progress: Progress; section?:string; visible:boolean; projectRoute?:string; sessionRoute?:string; incoming?:string;
}) {
  const {t,reduced}=useAppearance();
  const [studyChoice,setStudyChoice]=useState<'java'|'other'>();
  const history = useStudyWorkspace<StudySession>('sessions','estudyng.sessions.v1');
  const workspace = useStudyWorkspace<StudyProject>('projects','estudyng.projects.v1');
  const [selectedProject, setProjectId] = useStored<string|null>('estudyng.project.active',null);
  const [level, setLevel] = useStored<Level>('estudyng.level.v1', 'iniciante');
  const [stage, setStage] = useState<StudyStage>('general');
  const [source, setSource] = useState<StudyReply['source']>();
  const [localAvailable, setLocalAvailable] = useState<boolean>();
  const [active, setActive] = useStored<string|undefined>('estudyng.session.active',undefined);
  const [allChats,setAllChats]=useState(false);
  const [mode, setMode] = useState<StudentMode>('chat');
  const [prompt, setPrompt] = useState('');
  const [reference, setReference] = useState('');
  const [showResearch, setShowResearch] = useState(false);
  const [searchTopic, setSearchTopic] = useState('');
  const [pdf, setPdf] = useState<StudyAttachment>();
  const [pdfProgress, setPdfProgress] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [pending, setPending] = useState(false);
  const [planning,setPlanning]=useState(false);
  const [planError,setPlanError]=useState('');
  const [planNotice,setPlanNotice]=useState('');
  const [error, setError] = useState('');
  const busy = useRef(false);
  const pdfRead = useRef<AbortController>(null);
  const request = useRef<AbortController>(null);
  const studio = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const promptField = useRef<HTMLDivElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const project = workspace.items.find(item=>item.id === selectedProject);
  const projectId = project?.id;
  const sessions = history.items.filter(item=>item.projectId===projectId);
  const session = sessions.find(item => item.id === active);
  const visibleSessions=allChats?history.items:sessions;
  const messages = session?.messages ?? [];
  const lastMessage = messages.at(-1);
  const retryingMessage = lastMessage?.role === 'user' && lastMessage.text === prompt.trim();
  const conversationFull = messages.length >= conversationLimit || (messages.length === conversationLimit - 1 && !retryingMessage);
  const performance = score(messages);
  const days = daysToExam();
  const javaDone = completed(progress).size;
  const canAttach = Boolean(source && source !== 'library');
  const cloudProvider = source === 'cloudflare' ? 'Cloudflare' : source === 'groq' ? 'Groq' : undefined;
  const readingPdf = Boolean(pdfProgress);
  const gamesPage=section==='minijogos';
  const workspacePage=Boolean(section)&&!gamesPage;
  const homePage=!section;
  const projectsPage=section==='projetos';

  const projectExists=workspace.items.some(item=>item.id===projectRoute);
  useEffect(()=>{
    if (projectRoute && projectExists) {
      setProjectId(projectRoute);
    }
  },[projectRoute,projectExists,setProjectId]);

  useEffect(()=>{
    if(section==='tutor'&&incoming) {setMode('chat');setPrompt(incoming.slice(0,1200));}
  },[section,incoming]);

  useEffect(()=>{
    const resumed=history.items.find(item=>item.id===sessionRoute);
    if(resumed) {setProjectId(resumed.projectId??null);startSession(resumed);}
  },[sessionRoute,history.ready]);

  useEffect(()=>{
    if (section==='materias'||section==='projetos') {
      const target=document.getElementById(section);
      target?.focus({preventScroll:true});
      target?.scrollIntoView({block:'start'});
    } else if (section==='tutor'||section==='fontes'||section==='pdf') {
      if (section==='fontes' && canAttach) setShowResearch(true);
      input.current?.focus({preventScroll:true});
      input.current?.scrollIntoView({block:'center'});
    }
  },[section,canAttach]);

  useEffect(() => {
    let current = true;
    api<{ source: StudyReply['source']; available?:boolean }>('study/status')
      .then(result => {
        if (current) {
          setSource(result.source);
          setLocalAvailable(result.available);
        }
      })
      .catch(() => {});
    return () => { current = false; };
  }, []);

  useEffect(() => () => { pdfRead.current?.abort();request.current?.abort(); }, []);

  useEffect(()=>{
    if(reduced)return;
    const animation=promptField.current?.animate?.([{opacity:.65,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:220,easing:'ease-out'});
    return ()=>animation?.cancel();
  },[mode,reduced]);

  useEffect(() => {
    const root = studio.current;
    if (!root || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sections = root.querySelectorAll('[data-study-reveal]');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('study-in-view');
        observer.unobserve(entry.target);
      });
    }, {rootMargin:'0px 0px 12% 0px',threshold:.08});
    root.classList.add('study-reveals');
    sections.forEach(section => observer.observe(section));
    return () => { observer.disconnect(); root.classList.remove('study-reveals'); };
  }, []);

  function focusComposer() {
    input.current?.focus({ preventScroll: true });
    input.current?.scrollIntoView({ block: 'center', behavior:reduced?'instant':'smooth' });
  }

  function startSession(session?: StudySession) {
    setActive(session?.id);
    setMode(session?.mode==='worksheet'?'chat':session?.mode??'chat');
    pdfRead.current?.abort();pdfRead.current=null;setPdfProgress('');
    setStage(session?.stage ?? 'general');
    setReference(session?.reference ?? '');
    setPdf(undefined);
    setPdfError('');
    setShowResearch(false);
    setSearchTopic('');
    setPrompt('');
    setError('');
    if (session) conversation.current?.scrollIntoView({ block: 'start' });
    else focusComposer();
  }

  function selectProject(id?: string) {
    setProjectId(id ?? null);
    setAllChats(false);
    startSession(history.items.find(item=>item.projectId===(id||undefined)));
  }

  function openChat(item?:StudySession) {
    if(item)setProjectId(item.projectId??null);
    startSession(item);
    if(section!=='tutor')location.hash='#/dashboard/tutor';
  }

  function exportBackup() {
    const file=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),conversations:history.items,projects:workspace.items},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(file),link=document.createElement('a');
    link.href=url;link.download='estudyng-backup-'+new Date().toISOString().slice(0,10)+'.json';link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  async function generateTrail(item:StudyProject,openAfter=false) {
    if (planning||localEdition) return;
    setPlanning(true);setPlanError('');setPlanNotice('');
    try {
      const result=await api<{source?:'library';sections:{title:string;body:string}[]}>('study/material',{
        kind:'trail',topic:[item.title,item.goal].filter(Boolean).join(' — ').slice(0,350),
        reference:item.steps.length?'Etapas existentes; sugira próximas etapas sem repetir: '+item.steps.map(step=>step.title).join('; '):undefined
      });
      const used=new Set(item.steps.map(step=>step.title.toLocaleLowerCase()));
      const additions=result.sections.flatMap(({title,body})=>{
        const name=title.slice(0,140),key=name.toLocaleLowerCase();
        if(used.has(key))return [];
        used.add(key);return [{id:crypto.randomUUID(),title:name,activity:body.slice(0,2000),done:false}];
      });
      if(!additions.length)throw new Error('A IA repetiu as etapas existentes. Ajuste o objetivo e tente novamente.');
      workspace.save({...item,steps:[...item.steps,...additions].slice(0,30)});
      if(result.source==='library')setPlanNotice(t('Trilha básica criada com a biblioteca local.','Basic track created from the local library.'));
      if(openAfter)location.hash='#/dashboard/projetos/'+item.id;
    } catch(reason) {setPlanError(reason instanceof Error?reason.message:'Não foi possível gerar a trilha.');}
    finally {setPlanning(false);}
  }

  function choosePrompt(next: StudentMode, index:number) {
    setMode(next);
    setPrompt(examples[stage][index]);
    focusComposer();
  }

  async function attachFile(file: File) {
    if (pdfRead.current || busy.current) return;
    const controller = new AbortController();
    pdfRead.current = controller;
    setPdfProgress('Lendo o arquivo…');
    setPdfError('');
    try {
      const { readStudyAttachment } = await import('./study-pdf');
      const document = await readStudyAttachment(file, controller.signal, (page, total) => {
        setPdfProgress(total===1?'Reconhecendo texto…':'Reconhecendo texto da página ' + page + ' de ' + total + '…');
      });
      if (!controller.signal.aborted) setPdf(document);
    } catch (reason) {
      if (!controller.signal.aborted) setPdfError(reason instanceof Error ? reason.message : 'Não foi possível abrir o arquivo.');
    } finally {
      if (pdfRead.current===controller) {pdfRead.current = null;setPdfProgress('');}
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = prompt.trim() || (pdf ? 'Use o arquivo anexado como base para a atividade.' : '');
    if (!text || busy.current || pdfRead.current || !history.ready || conversationFull) return;
    busy.current = true;
    const controller=new AbortController();
    request.current=controller;
    setPending(true);
    setError('');
    const researchQuery = showResearch ? searchTopic.trim() : '';
    const last=messages.at(-1);
    const nextMessages: StudyMessage[] = last?.role==='user'&&last.text===text&&last.researchQuery===(researchQuery||undefined)
      ?messages:[...messages, { role: 'user', text, ...(researchQuery && {researchQuery}) }];
    const id = session?.id ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(36)).join('-');
    const next = { id, title: session?.title ?? text.slice(0, 80), mode, stage, reference, projectId };
    history.save({...next,messages:nextMessages});
    setActive(next.id);
    try {
      const document = pdf ? (await import('./study-pdf')).pdfContext(pdf, text, session?.title) : undefined;
      const reply = await api<StudyReply>('study', {
        mode,
        messages: nextMessages.slice(-9).map(message => ({ role: message.role, content: message.text.slice(0, 6000) })),
        context: { level, stage, reference:[project && `Projeto: ${project.title}\nObjetivo: ${project.goal}`,reference].filter(Boolean).join('\n\n').slice(0,6000), document, research:researchQuery || undefined, ...performance }
      },controller.signal);
      controller.signal.throwIfAborted();
      setSource(reply.source);
      if (reply.source === 'local-ai') setLocalAvailable(true);
      const assistant: StudyMessage = {
        role: 'assistant', text: reply.text, questions: reply.questions,
        presentation: mode==='quiz'?'quiz':'lesson',
        research:reply.research
      };
      history.save({ ...next, messages: [...nextMessages, assistant] });
      setActive(next.id);
      setPrompt('');
      setSearchTopic('');
      requestAnimationFrame(() => conversation.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }));
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Tente enviar sua pergunta novamente.');
    } finally {
      request.current=null;
      busy.current = false;
      setPending(false);
    }
  }

  function answer(messageIndex: number, questionIndex: number, optionIndex: number, duration:number) {
    if (!session) return;
    history.save({
      ...session,
      messages: session.messages.map((message, index) => index !== messageIndex || message.answers?.[questionIndex] !== undefined
        ? message : { ...message, answers: { ...message.answers, [questionIndex]: optionIndex },
          answerTimes:{...message.answerTimes,[questionIndex]:duration} })
    });
  }

  return <div className="studio" ref={studio}>
    {homePage&&<><ImmersiveStudy/><section className="learning-tools panel" aria-labelledby="study-choice">
      <h2 id="study-choice">{t('O que você quer aprender?','What do you want to learn?')}</h2>
      <div className="inline wrap"><button className="btn" aria-pressed={studyChoice==='java'} onClick={()=>setStudyChoice('java')}>{t('Programação','Programming')}</button>
        <button className="btn" aria-pressed={studyChoice==='other'} onClick={()=>setStudyChoice('other')}>{t('Outro assunto','Another subject')}</button></div>
      {studyChoice==='java'&&<a className="btn" href="#/java">{t('Abrir trilha de Java','Open the Java track')}</a>}
      {studyChoice==='other'&&<form className="learning-panel" onSubmit={event=>{
        event.preventDefault();const fields=new FormData(event.currentTarget);const title=String(fields.get('topic')).trim();
        if(title)void generateTrail({id:crypto.randomUUID(),title,goal:String(fields.get('goal')).trim(),steps:[]},true);
      }}><label>{t('Assunto','Subject')}<input name="topic" required minLength={3} maxLength={100}/></label>
        <label>{t('Objetivo','Goal')}<input name="goal" maxLength={300}/></label>
        <button className="btn primary" disabled={!workspace.ready||planning||localEdition}>{planning?t('Gerando trilha…','Generating track…'):t('Gerar e salvar trilha','Generate and save track')}</button>
        {localEdition&&<p>{t('A geração automática está disponível na edição com servidor.','Automatic generation is available in the server edition.')}</p>}
        {planError&&<p role="alert">{planError}</p>}</form>}
    </section><StudyPanorama projects={workspace.items} sessions={history.items}/></>}

    <nav className="study-jumps" aria-label="Atalhos de estudo" data-study-reveal hidden={gamesPage}>
      <a href="#/dashboard/tutor"><MessageCircle size={16}/> Tutor</a>
      <a href="#/dashboard/projetos"><Layers3 size={16}/> Projetos e trilhas</a>
      <a href="#/dashboard/materias"><BookOpen size={16}/> Matérias</a>
      <a href="#/materiais"><ClipboardList size={16}/> Gerar material</a>
    </nav>

    <div className={'studio-workspace'+(projectsPage?' studio-workspace-projects':'')} hidden={!workspacePage}>
      <section className="study-main" hidden={projectsPage} aria-labelledby="study-title" data-study-reveal>
        <div className="studio-section-heading">
          <div><span className="studio-icon tutor-icon"><Sparkles size={20}/></span><div><h2 id="study-title">Seu tutor de estudos</h2>{project && <p className="study-active-project">{project.title}</p>}</div></div>
          {source && <span className="studio-status"><i/>{cloudProvider ? 'IA na nuvem · ' + cloudProvider : source==='local-ai'?'IA local · Ollama':source==='ai'?'IA conectada':'Biblioteca local'}</span>}
        </div>

        <div ref={conversation} className="study-conversation" aria-live="polite" aria-busy={pending}>
          {messages.map((message, messageIndex) => {
            const legacyPractice=message.role==='assistant'&&!message.presentation&&Boolean(message.questions?.length);
            const hidePracticeText=message.presentation==='quiz'||legacyPractice;
            const finishedLegacyPractice=legacyPractice&&message.questions?.every((_,index)=>message.answers?.[index]!==undefined);
            return <article className={'study-message ' + message.role} key={`${session?.id}-${messageIndex}`}>
            <span className="study-speaker">{message.role === 'user' ? 'Você' : 'Estudyng'}</span>
            <p>{hidePracticeText?'Responda a cada questão para ver a correção.':message.text}</p>
            {message.researchQuery && <span className="study-research-query"><Globe2 size={14}/> {message.researchQuery}</span>}
            {message.research && <div className="study-sources">
              {message.research.results.length > 0 ? <>
                <strong>Fontes encontradas</strong>
                <ol>{message.research.results.map((result,index) => <li key={result.url+index}>
                  {/^https?:\/\//i.test(result.url) && <a href={result.url} target="_blank" rel="noopener noreferrer">{result.title} <ExternalLink size={13} aria-hidden="true"/></a>}
                  <span>{result.provider}{result.excerpt && ' · ' + result.excerpt}</span>
                </li>)}</ol>
              </> : <p>{message.research.incomplete ? 'A busca externa ficou indisponível.' : 'Nenhuma fonte encontrada para esse tema.'}</p>}
              {message.research.incomplete && message.research.results.length > 0 && <p>Uma das bases de pesquisa ficou indisponível.</p>}
            </div>}
            {message.presentation==='worksheet' && !!message.questions?.length
              ? <Worksheet text={message.text} questions={message.questions}/>
              : message.questions?.map((question, questionIndex) => <QuestionPractice key={questionIndex} question={question}
                chosen={message.answers?.[questionIndex]} time={message.answerTimes?.[questionIndex]} watchVisibility
                active={visible&&message.questions?.findIndex((_,index)=>message.answers?.[index]===undefined)===questionIndex} disabled={pending}
                onAnswer={(option,duration)=>answer(messageIndex,questionIndex,option,duration)}/>)}
            {finishedLegacyPractice&&<details><summary>Texto original da atividade</summary><p>{message.text}</p></details>}
          </article>})}
        </div>

        <form className="study-composer glass-composer" onSubmit={submit}>
          <div className="study-modes" role="group" aria-label="Tipo de estudo">
            {modes.map(option => <button key={option.id} type="button" aria-pressed={mode === option.id}
              disabled={pending} onClick={() => setMode(option.id)}><option.icon size={16}/>{option.label}</button>)}
          </div>
          <div className="study-prompt-field" data-thinking={pending} ref={promptField}>
          <span className="study-prompt-orb" aria-hidden="true"><i/><i/><i/></span>
          <textarea ref={input} aria-label="Seu objetivo de estudo" value={prompt} onChange={event => setPrompt(event.target.value)}
            onPaste={event=>{
              const file=Array.from(event.clipboardData.files).find(item=>/^image\/(png|jpeg|webp)$/i.test(item.type));
              if(!file||localEdition||pending||readingPdf)return;
              event.preventDefault();void attachFile(file);
            }}
            onKeyDown={event => {
              if (mode==='chat' && event.key==='Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={mode==='chat'?'Envie uma dúvida ou continue a conversa…':'Qual matéria ou tema você quer estudar?'}
            maxLength={1200} disabled={pending} />
          </div>
          {!localEdition && <div className="study-pdf">
            {pdf && cloudProvider && <span>Apenas os trechos de texto usados na atividade serão enviados à {cloudProvider}.</span>}
            {pdf && <span className="study-pdf-file" title={pdf.name}>
              {pdf.name} · {pdf.kind==='pdf'?`${pdf.pageCount} ${pdf.pageCount===1?'página':'páginas'}`:pdf.kind==='image'?'Imagem com texto reconhecido':'Documento Word'}
              {pdf.kind==='pdf'&&pdf.ocrPages > 0 && ' · OCR em ' + pdf.ocrPages + (pdf.ocrPages === 1 ? ' página' : ' páginas')}
            </span>}
            <div className="study-pdf-actions">
              <label className="study-pdf-picker">
                <input type="file" accept=".pdf,.docx,.png,.jpg,.jpeg,.webp" aria-label={pdf ? 'Trocar arquivo' : 'Anexar arquivo'}
                  disabled={pending || readingPdf} onChange={event => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) void attachFile(file);
                  }}/>
                <Paperclip size={16} aria-hidden="true"/>{pdf ? 'Trocar arquivo' : 'Anexar arquivo'}
              </label>
              {pdf && <button type="button" className="btn tiny" disabled={pending || readingPdf}
                onClick={() => { setPdf(undefined); setPdfError(''); }}>Remover</button>}
              {readingPdf && <button type="button" className="btn tiny" onClick={() => {
                pdfRead.current?.abort();
                setPdfProgress('Cancelando a leitura…');
              }}>Cancelar leitura</button>}
            </div>
            {!pdf&&!readingPdf&&<small>PDF, Word (.docx), PNG, JPEG ou WebP. Você também pode colar um print no campo da mensagem.</small>}
            {readingPdf && <span className="study-loading-line" role="status"><StudyLoader variant="trace"/>{pdfProgress}</span>}
            {pdfError && <span className="study-error" role="alert">{pdfError}</span>}
          </div>}
          {canAttach && <details className="study-reference" key={session?.id ?? 'new'}>
            <summary>{reference?'Material de referência incluído':'Adicionar material de referência'}</summary>
            <textarea aria-label="Material de referência" value={reference}
              onChange={event=>setReference(event.target.value)} disabled={pending} maxLength={6000}
              placeholder="Cole o conteúdo da prova, suas anotações ou um trecho da apostila."/>
          </details>}
          {canAttach && <div className="study-web-search">
            <button type="button" className="btn tiny" aria-expanded={showResearch} aria-controls="study-search-field"
              disabled={pending} onClick={() => setShowResearch(value => !value)}><Globe2 size={15} aria-hidden="true"/> Pesquisar fontes</button>
            <div id="study-search-field" hidden={!showResearch}>
              <label htmlFor="study-search-topic">Tema para pesquisa na Wikipédia e no Crossref</label>
              <input id="study-search-topic" type="search" value={searchTopic} maxLength={160}
                placeholder="Ex.: fotossíntese" disabled={pending} onChange={event => setSearchTopic(event.target.value)} />
            </div>
          </div>}
          <div className="study-composer-bottom">
            <div className="study-settings">
              <label className="study-level">Etapa <select value={stage} disabled={pending} onChange={event=>setStage(event.target.value as StudyStage)}>
                {Object.entries(stages).map(([value,label])=><option key={value} value={value}>{label}</option>)}
              </select></label>
              <label className="study-level">Dificuldade <select value={level} disabled={pending} onChange={event => setLevel(event.target.value as Level)}>
                <option value="iniciante">Iniciante</option><option value="intermediário">Intermediária</option><option value="avançado">Avançada</option>
              </select></label>
            </div>
            {pending ? <button className="study-send study-stop" type="button" aria-label="Parar resposta" onClick={()=>request.current?.abort()}><Square size={17} fill="currentColor"/></button>
              : <button className="study-send" type="submit" disabled={!history.ready || conversationFull || readingPdf || (!prompt.trim() && !pdf)} aria-label="Enviar objetivo"><ArrowUp size={20}/></button>}
          </div>
        </form>
        {pending && <p className="study-note study-loading-line" role="status">{showResearch && searchTopic.trim() ? 'Pesquisando fontes e preparando a resposta…' : mode==='chat' ? 'O tutor está respondendo…' : 'Preparando sua atividade…'}</p>}
        {error && <p className="study-note study-error" role="alert">{error}</p>}
        {conversationFull && <p className="study-note">Esta conversa chegou ao limite. <button className="btn tiny" type="button" onClick={()=>startSession()}>Iniciar nova conversa</button></p>}
        {source==='local-ai'&&localAvailable===false&&<p className="study-note">Abra o Ollama com o modelo configurado para começar.</p>}
        {source === 'library' && <p className="study-note">A biblioteca local tem atividades prontas de matemática, português, história, ciências e Java. A IA conectada gera conteúdo para outros temas.</p>}
        {performance.total > 0 && <p className="study-note"><CircleCheck size={15}/> {performance.correct} de {performance.total} questões corretas nesta sessão</p>}
        {!session && <div className="study-suggestions" aria-label="Sugestões para começar">
          {modes.slice(1).map((option, index) => <button key={option.id} type="button" disabled={pending} onClick={() => choosePrompt(option.id,index)}>
            <option.icon size={16}/>{['Exemplo de explicação', 'Exemplo para prova', 'Revisar em 30 min'][index]}<ChevronRight size={14}/>
          </button>)}
        </div>}
      </section>

      <aside className="studio-aside">
        <div hidden={!projectsPage}><StudyProjects projects={workspace.items} selected={projectId} onSelect={selectProject} onSave={workspace.save}
          disabled={!workspace.ready || pending || readingPdf || planning} onGenerate={localEdition?undefined:generateTrail} onStudy={topic=>{
            startSession(); setMode('explain'); setPrompt('Me ajude a estudar esta etapa da minha trilha: ' + topic);
            if(section!=='tutor')location.hash='#/dashboard/tutor';
          }} onPlan={item=>{
            startSession(); setMode('plan'); setPrompt('Sugira uma trilha de estudo em etapas para o projeto '+item.title+(item.goal?' com este objetivo: '+item.goal:'.'));
            if(section!=='tutor')location.hash='#/dashboard/tutor';
          }}/>
        {project&&<button className="btn" type="button" onClick={()=>openChat(session??sessions[0])}>Abrir chat do projeto</button>}
        </div>
        {planning&&<p role="status" className="study-note">Gerando etapas da trilha…</p>}
        {planError&&<p role="alert" className="study-note study-error">{planError}</p>}
        {planNotice&&<p role="status" className="study-note">{planNotice}</p>}
        {workspace.error && <p className="study-note study-error" role="alert">{workspace.error} <button className="btn tiny" type="button" onClick={workspace.retry}>Tentar novamente</button></p>}
        {workspace.syncing && <p className="study-note study-loading-line" role="status"><StudyLoader variant="dots"/> Salvando projeto…</p>}
        <section hidden={projectsPage} className="studio-sessions studio-subjects" id="materias" tabIndex={-1} aria-labelledby="subjects-title" data-study-reveal>
          <h2 id="subjects-title"><BookOpen size={17}/> Explorar matérias</h2>
          <div className="studio-subject-list">
            {subjects.map(([label,question])=><button type="button" key={label} disabled={pending} onClick={()=>{
              setMode('chat');setPrompt(question);focusComposer();
            }}>{label}<ChevronRight size={13}/></button>)}
          </div>
        </section>
        {studyChoice==='java'&&<section className="studio-java" data-study-reveal>
          <span><CalendarDays size={15}/> {days > 0 ? 'Prova em ' + days + (days === 1 ? ' dia' : ' dias') : 'Trilha de programação'}</span>
          <h2>Backend<br/>Java</h2>
          <p>{javaDone} de 60 exercícios concluídos</p>
          <div className="studio-progress" role="progressbar" aria-label="Exercícios de Java concluídos" aria-valuemin={0} aria-valuemax={60} aria-valuenow={Math.min(javaDone, 60)}>
            <i style={{width: Math.min(javaDone / 60 * 100, 100) + '%'}}/>
          </div>
          <a href="#/java">Preparação para a prova <ArrowRight size={16}/></a>
        </section>}
        <section className="studio-sessions" data-study-reveal>
          <div><h2><Layers3 size={17}/> Conversas</h2><button type="button" title="Nova conversa" aria-label="Nova conversa" disabled={pending || readingPdf} onClick={() => openChat()}><Plus size={19}/></button></div>
          <label><input type="checkbox" checked={allChats} onChange={event=>setAllChats(event.target.checked)}/> Mostrar todas as conversas</label>
          <p><button className="btn tiny" type="button" disabled={!history.items.length&&!workspace.items.length} onClick={exportBackup}>Baixar backup</button></p>
          {!history.ready && !history.error && <p className="study-loading-line" role="status"><StudyLoader variant="dots"/> Carregando suas conversas…</p>}
          {history.syncing && <p className="study-loading-line" role="status"><StudyLoader variant="dots"/> Salvando conversa…</p>}
          {history.error && <p className="study-note study-error" role="alert">{history.error} <button className="btn tiny" type="button" onClick={history.retry}>Tentar novamente</button></p>}
          {visibleSessions.length ? <ul>{visibleSessions.map(item => <li key={item.id}>
            <button type="button" disabled={pending || readingPdf} aria-current={active === item.id ? 'true' : undefined} onClick={() => openChat(item)}>
              {item.title}<ChevronRight size={15}/>
            </button>
          </li>)}</ul> : history.ready && <p>{localEdition?'As conversas ficam neste navegador.':'As conversas ficam salvas na sua conta.'}</p>}
        </section>
      </aside>
    </div>
    <div hidden={!gamesPage}><StudyGames visible={visible&&gamesPage}/></div>
    <div hidden={!homePage}><StudyWorkflow disabled={pending||readingPdf} onTry={(step,example)=>{
      setMode((['chat','quiz','plan'] as const)[step]);
      setPrompt(example);
      location.hash='#/dashboard/tutor';
    }}/></div>
  </div>;
}
