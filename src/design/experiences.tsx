import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Atom, BookOpen, Code2, FileText, Gamepad2, GlassWater, Globe2, Grid2X2, Layers, LibraryBig, ListChecks, Monitor, Pencil, ScanText, Sparkles, Timer, TrendingUp, Waves } from 'lucide-react';
import { useStored } from '../state';
import type { Progress } from '../state';
import { StudyLoader, StudyWaves } from './study-motion';
import './experiences.css';

const MoltenInk=lazy(()=>import('./molten-ink-template'));
const PointBust=lazy(()=>import('./point-bust-template'));
const Bunkum=lazy(()=>import('./bunkum-studio-template'));
const Huggo=lazy(()=>import('./huggo-tape-template'));

export const experiences=[
  {id:'tinta',name:'Tinta em movimento',description:'Passe o cursor sobre a tinta e descubra formas de estudar.',icon:Waves},
  {id:'particulas',name:'Estudo em partículas',description:'Role para explorar o tutor, a revisão e a prática em três cenas.',icon:Atom},
  {id:'ilustracoes',name:'Caderno ilustrado',description:'Explore o catálogo e abra as ilustrações do mural.',icon:Pencil},
  {id:'colagem',name:'Mesa de estudos',description:'Descole as fitas, descubra o mural e marque seus passos.',icon:Layers},
] as const;

const resources=[
  {name:'Tutor com IA',icon:Sparkles,href:'#/dashboard/tutor'}, {name:'Trilhas',icon:BookOpen,href:'#/trilhas'},
  {name:'PDFs escaneados',icon:ScanText,href:'#/dashboard/pdf'}, {name:'Exercícios',icon:ListChecks,href:'#/exercicios'},
  {name:'Fontes de pesquisa',icon:Globe2,href:'#/dashboard/fontes'}, {name:'Simulados',icon:Timer,href:'#/simulados'},
  {name:'IDE Java',icon:Code2,href:'#/ide'}, {name:'Material de consulta',icon:LibraryBig,href:'#/consulta'},
  {name:'Revisão de erros',icon:FileText,href:'#/erros'}, {name:'Meu progresso',icon:TrendingUp,href:'#/desempenho'},
  {name:'Laboratório UML',icon:Grid2X2,href:'#/uml'}, {name:'Plano de estudos',icon:Monitor,href:'#/plano'},
  {name:'Minijogos',icon:Gamepad2,href:'#/dashboard/minijogos'},
];

function showProgress(root:HTMLElement) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cards=Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
  const rail=root.querySelector<HTMLElement>('.experience-progress');
  const observer=!reduced.matches && 'IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if (!isIntersecting) return;
      target.classList.remove('experience-wait');
      observer?.unobserve(target);
    });
  },{threshold:.08}):null;
  if (observer) cards.forEach(card=>{card.classList.add('experience-wait');observer.observe(card);});
  function scroll() {
    const {top,height}=root.getBoundingClientRect();
    const fraction=-top/Math.max(1,height-innerHeight);
    rail?.style.setProperty('--reading',String(Math.max(0,Math.min(1,fraction))));
  }
  const motionChanged=()=>{if (reduced.matches) cards.forEach(card=>card.classList.remove('experience-wait'));};
  addEventListener('scroll',scroll,{passive:true});
  reduced.addEventListener('change',motionChanged);
  scroll();
  return ()=>{
    observer?.disconnect();
    reduced.removeEventListener('change',motionChanged);
    removeEventListener('scroll',scroll);
    cards.forEach(card=>card.classList.remove('experience-wait'));
  };
}

export function ExperienceIndex({progress}:{progress:Progress}) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>ref.current ? showProgress(ref.current) : undefined,[]);
  return <div className="experience-index" ref={ref}>
    <div className="experience-progress" aria-hidden="true"/>
    <header className="experience-intro">
      <h1>Explore o Estudyng.</h1>
      <p>Escolha como você quer estudar ou experimente as cenas interativas.</p>
    </header>
    <div className="experience-bento">
      {resources.map(({name,href,icon:Icon},index)=><a className="experience-tool" key={name} href={href} data-reveal style={{transitionDelay:`${index%4*40}ms`}}><Icon size={22}/><span>{name}</span><ArrowUpRight size={15}/></a>)}
      <a className="experience-feature" href="#/desempenho" data-reveal>
        <div className="experience-device" aria-hidden="true"><div><span/><span/><span/></div><div className="experience-bars"><i/><i/><i/><i/><i/><i/></div></div>
        <strong>{progress.attempts.length} {progress.attempts.length===1?'tentativa registrada':'tentativas registradas'}</strong>
        <span>Ver progresso <ArrowRight size={16}/></span>
      </a>
    </div>
    <section className="experience-story" data-reveal aria-labelledby="stories-title">
      <div><h2 id="stories-title">Outros jeitos de explorar</h2></div>
      <div className="experience-scenes">{experiences.map(({name,id,description,icon:Icon})=><a key={id} href={'#/experiencias/'+id} data-scene={id}><Icon size={30}/><strong>{name}</strong><span>{description}</span><ArrowUpRight size={18}/></a>)}</div>
    </section>
    <div className="experience-ending" data-reveal><h2>Qual é o próximo assunto?</h2><a className="studio-start" href="#/dashboard">Abrir o tutor <ArrowRight size={18}/></a></div>
  </div>;
}

const inkTopics=[['Matemática','#/dashboard/materias'],['Português','#/dashboard/materias'],['Ciências','#/dashboard/materias'],['História','#/dashboard/materias'],['Geografia','#/dashboard/materias'],['Inglês','#/dashboard/materias'],['Trilhas de estudo','#/trilhas'],['Simulados','#/simulados'],['IDE Java','#/ide'],['Exercícios','#/exercicios'],['Consulta','#/consulta'],['Plano','#/plano']];
const inkWorks=inkTopics.map(([title,href],index)=>({title,href,kind:index<6?'Matéria':'Ferramenta',year:'',image:`gadget-${String(index+1).padStart(2,'0')}.webp`,tile:['#bde975','#e0f6aa','#90b87b','#d9dda0'][index%4]}));
const tapeProducts=[
  {name:'Defina o tema',line:'Escolha uma matéria para começar.',kind:'clear',price:'1º'},
  {name:'Traga sua apostila',line:'Use um PDF como base para as questões.',kind:'print',price:'2º'},
  {name:'Pratique',line:'Resolva os exercícios no seu ritmo.',kind:'masking',price:'3º'},
  {name:'Revise',line:'Releia o gabarito e retome suas dúvidas.',kind:'washi',price:'4º'},
] as const;

export function ExperienceScene({id}:{id:string}) {
  const stageHeight='86svh';
  return <div className="scene-page">
    <a href="#/experiencias" className="scene-back"><ArrowLeft size={17}/> Todas as experiências</a>
    <Suspense fallback={<div className="experience-loading" role="status"><StudyLoader variant="ring"/> Carregando experiência…</div>}>
      {id==='tinta'&&<MoltenInk height={stageHeight} name="estudyng" script="estude" tagline="Da primeira dúvida à próxima conquista." manifesto={['Aprender começa com uma pergunta.','Explore as matérias no seu ritmo.','Pratique com apoio do tutor.','Volte ao que precisar revisar.']} signoff="Vamos estudar" works={inkWorks}/>}
      {id==='particulas'&&<PointBust height={stageHeight} headline={'ESTUDE\nNO SEU RITMO'} name="Estudyng" points={16000} timeZone="America/Sao_Paulo" projects={[{title:'Listas com gabarito',count:'Questões',image:'p1.webp'},{title:'Apostilas e editais',count:'OCR',image:'p2.webp'}]}/>}
      {id==='ilustracoes'&&<Bunkum height={stageHeight} commissionAction={{label:'Abrir tutor',href:'#/dashboard'}}/>}
      {id==='colagem'&&<Huggo height={stageHeight} brand="ESTUDYNG" headline={['JUNTE AS','SUAS IDEIAS']} story="Uma dúvida, uma boa referência e alguns minutos de prática podem mudar o rumo de uma revisão." todo={['Escolher um tema','Separar o material','Perguntar ao tutor','Conferir o gabarito','Revisar amanhã']} marquee={['ESTUDE NO SEU RITMO','UM TEMA DE CADA VEZ']} maskHeadline={['LEIA','PRATIQUE','REVISE']} products={[...tapeProducts]}/>}
    </Suspense>
  </div>;
}

export function ProPage() {
  const [interest,setInterest]=useStored('pro-interest',false);
  return <section className="pro-stage" aria-labelledby="pro-title">
    <StudyWaves/>
    <header><GlassWater size={30}/><h1 id="pro-title">Estudyng Pro</h1><p>Registre seu interesse em uma edição com mais recursos de estudo.</p></header>
    <div className="pro-choices">
      <article><BookOpen size={24}/><h2>Estudyng</h2><p>Tutor, PDF com OCR, listas, minijogos e IDE Java.</p><a className="btn" href="#/dashboard">Continuar estudando <ArrowRight size={16}/></a></article>
      <article className="pro-choice"><Sparkles size={25}/><h2>Pro</h2><p>Proposta em estudo para quem quer organizar aulas, revisões e materiais em um só lugar.</p>
        <button type="button" className="studio-start" onClick={()=>setInterest(!interest)}>{interest?'Remover meu interesse':'Registrar interesse'} <ArrowRight size={16}/></button>
        <p className="pro-note" role="status">{interest?'Interesse salvo nesta conta, neste navegador.':'Registro local gratuito.'}</p>
      </article>
    </div>
  </section>;
}

const steps=[
  {label:'Pergunte',icon:Sparkles,example:'O que acontece com a luz na fotossíntese?',description:'Peça ao tutor uma explicação adaptada à sua etapa de estudo.'},
  {label:'Pratique',icon:ListChecks,example:'Crie questões de revisão sobre fotossíntese.',description:'Envie uma apostila ou peça questões sobre o tema que você está estudando.'},
  {label:'Revise',icon:TrendingUp,example:'Monte um plano de revisão de fotossíntese.',description:'Se quiser retomar o assunto, comece com um plano de revisão curto.'},
] as const;

export function StudyWorkflow({onTry,disabled}:{onTry:(index:number,example:string)=>void;disabled:boolean}) {
  const [step,setStep]=useState(0);
  const {example,description}=steps[step];
  return <section className="study-workflow" aria-labelledby="workflow-title" data-study-reveal>
    <header><h2 id="workflow-title">Da dúvida à revisão</h2></header>
    <div className="workflow-track" role="group" aria-label="Etapas do estudo">
      {steps.map(({label,icon:Icon},index)=><button key={label} type="button" aria-pressed={step===index} onClick={()=>setStep(index)}><Icon size={17}/>{label}</button>)}
    </div>
    <div className="workflow-preview" key={step}>
      <blockquote>{example}</blockquote>
      <div><p>{description}</p><button type="button" className="btn" onClick={()=>onTry(step,example)} disabled={disabled}>Usar no tutor <ArrowRight size={16}/></button></div>
    </div>
  </section>;
}
