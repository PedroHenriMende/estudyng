import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, PointerEvent } from 'react';
import { ArrowRight, BookOpen, Bot, ChevronLeft, ChevronRight, Gamepad2, GraduationCap, Layers3, Pause, Play, Presentation, X } from 'lucide-react';
import { designImage } from './design/design-assets';
import type { StudyProject, StudySession } from './study-types';
import { useAppearance } from './appearance';

const art=['gadget-03.webp','p1.webp','reel.webp','gadget-07.webp','head.webp','console.webp'];
const spaces=[
  {id:'tutor',title:'Tutor de estudos',context:'Conversa guiada',description:'Tire dúvidas e transforme explicações em prática.',href:'#/dashboard/tutor',label:'Abrir tutor',icon:BookOpen},
  {id:'tracks',title:'Projetos e trilhas',context:'Organização dos estudos',description:'Reúna temas, etapas e conversas em um projeto.',href:'#/dashboard/projetos',label:'Abrir trilhas',icon:Layers3},
  {id:'materials',title:'Materiais',context:'Criação com IA',description:'Crie slides e guias a partir das suas fontes.',href:'#/materiais',label:'Abrir materiais',icon:Presentation},
  {id:'games',title:'Jogos',context:'Pausa de estudo',description:'Embarque na Expedição ou escolha um minijogo.',href:'#/jogos',label:'Abrir jogos',icon:Gamepad2}
] as const;

export function StudyPanorama({projects,sessions}:{projects:StudyProject[];sessions:StudySession[]}) {
  const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false),[drag,setDrag]=useState(0);
  const {reduced,t}=useAppearance();
  const panorama=useRef<HTMLElement>(null);
  const [travel,setTravel]=useState(0);
  const gesture=useRef<{id:number;x:number;y:number;active:boolean}|null>(null);
  const wasDragged=useRef(false);
  const cards=[...projects.slice(0,12).map(project=>({id:project.id,title:project.title,description:project.goal,icon:Layers3,
    context:`${project.steps.filter(step=>step.done).length} de ${project.steps.length} etapas concluídas`,href:'#/dashboard/projetos/'+project.id,label:'Retomar trilha'})),
  ...sessions.filter(session=>!session.projectId).slice(0,8).map(session=>({id:session.id,title:session.title,description:'',
    context:'Conversa de estudo',href:'#/dashboard/tutor/'+session.id,label:'Retomar conversa',icon:BookOpen})),...spaces];
  const length=cards.length;
  const step=index+(reduced?0:travel);
  const current=(Math.round(step)%length+length)%length;
  useEffect(()=>{
    if(paused||focused||hovered||reduced)return;
    let frame=0;
    function update(){
      frame=0;
      const bounds=panorama.current?.getBoundingClientRect();
      if(bounds&&bounds.bottom>0&&bounds.top<innerHeight)setTravel(Math.min(3,Math.max(0,(innerHeight*.74-bounds.top)/(bounds.height+innerHeight*.42)*3)));
    }
    const queue=()=>{if(!frame)frame=requestAnimationFrame(update);};
    window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);queue();
    return()=>{window.removeEventListener('scroll',queue);window.removeEventListener('resize',queue);cancelAnimationFrame(frame);};
  },[paused,focused,hovered,reduced]);

  const move=(direction:number)=>setIndex(value=>value+direction);

  function pointerDown(event:PointerEvent<HTMLDivElement>) {
    if(!event.isPrimary||event.button!==0)return;
    wasDragged.current=false;
    gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY,active:false};
  }
  function pointerMove(event:PointerEvent<HTMLDivElement>) {
    const start=gesture.current;
    if(!start||event.pointerId!==start.id)return;
    const x=event.clientX-start.x,y=event.clientY-start.y;
    if(!start.active) {
      if(Math.abs(x)<8||Math.abs(y)>Math.abs(x))return;
      start.active=true;wasDragged.current=true;event.currentTarget.setPointerCapture(event.pointerId);
    }
    if(!reduced)setDrag(Math.max(-.72,Math.min(.72,x/190)));
  }
  function pointerEnd(event:PointerEvent<HTMLDivElement>,cancelled=false) {
    const start=gesture.current;
    if(!start||event.pointerId!==start.id)return;
    const delta=event.clientX-start.x;
    if(!cancelled&&start.active&&Math.abs(delta)>30)move(delta<0?1:-1);
    gesture.current=null;setDrag(0);
  }
  const card=cards[current];
  return <section className="study-panorama study-orbit" ref={panorama} aria-labelledby="orbit-heading" onPointerEnter={event=>{if(event.pointerType==='mouse')setHovered(true);}}
    onPointerLeave={()=>setHovered(false)}
    onFocus={()=>setFocused(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>
    <header><div><p className="orbit-credit">Estudyng · Criado por Pedro</p><h2 id="orbit-heading">{t('Seu panorama de estudos','Your study panorama')}</h2></div><div className="panorama-controls">
      <button className="btn" aria-label="Item anterior" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
      {!reduced&&<button className="btn" aria-label={paused?t('Reativar movimento por rolagem','Resume scroll movement'):t('Pausar movimento por rolagem','Pause scroll movement')} onClick={()=>setPaused(value=>!value)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>}
      <button className="btn" aria-label="Próximo item" onClick={()=>move(1)}><ChevronRight size={18}/></button>
    </div></header>
    <div className="orbit-stage" role="group" tabIndex={0} aria-label="Telas em órbita. Arraste ou use as setas para girar."
      data-dragging={drag!==0} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd}
      onPointerCancel={event=>pointerEnd(event,true)} onLostPointerCapture={event=>pointerEnd(event,true)}
      onClickCapture={event=>{if(wasDragged.current){event.preventDefault();event.stopPropagation();wasDragged.current=false;}}}
      onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}}}>
      {cards.map((item,i)=>{
        const offset=(i-current+length)%length;
        const arc=offset>length/2?offset-length:offset;
        const diagonal=arc+drag-(step-Math.round(step));
        const depth=Math.abs(diagonal);
        const shown=Math.abs(arc)<=2;
        const style={'--orbit-x':`${diagonal*57}%`,'--orbit-y':`${diagonal*25+depth*depth*3}px`,'--orbit-z':`${-depth*96}px`,
          '--orbit-angle':`${(arc+drag)*-20}deg`,'--orbit-scale':Math.max(.72,1-depth*.065),
          '--orbit-opacity':shown?Math.max(.34,1-depth*.26):0,zIndex:Math.max(0,10-Math.round(depth*2))} as CSSProperties;
        return <button type="button" key={item.id} style={style} className="orbit-screen" tabIndex={-1} disabled={!shown}
          aria-label={'Trazer à frente: '+item.title} data-current={arc===0} data-edge={Math.abs(arc)>=2}
          onClick={()=>{if(arc)move(arc);else location.hash=item.href;}}>
          <span className="orbit-window" aria-hidden="true"><i/><i/><i/></span>
          <span className="orbit-preview" aria-hidden="true"><img src={designImage(art[i%art.length])} alt="" draggable={false}/>
            <span className="orbit-screen-copy"><item.icon size={22}/><small>{item.context}</small><strong>{item.title}</strong></span>
            <span className="orbit-screen-skeleton"><i/><i/><i/></span></span>
        </button>;
      })}
    </div>
    <div className="orbit-caption" key={card.id} aria-live={focused?'polite':'off'}>
      <div><h2>{card.title}</h2><p>{card.description||card.context}</p></div>
      <a className="studio-start" href={card.href}>{card.label} <ArrowRight size={16}/></a>
    </div>
  </section>;
}

export function StudyRobot({proactive=true}:{proactive?:boolean}) {
  const {reduced,t}=useAppearance();
  const [open,setOpen]=useState(false),[greeting,setGreeting]=useState(false),[muted,setMuted]=useState(false),[input,setInput]=useState('');
  useEffect(()=>{
    if(muted||!proactive||reduced)return;
    const prompt=()=>{if(document.visibilityState==='visible'&&!document.querySelector('dialog[open]'))setGreeting(true);};
    const first=window.setTimeout(prompt,25000);
    const repeat=window.setInterval(prompt,5*60*1000);
    return()=>{window.clearTimeout(first);window.clearInterval(repeat);};
  },[muted,proactive,reduced]);
  useEffect(()=>{
    if(!greeting)return;
    const timer=window.setTimeout(()=>setGreeting(false),8500);
    return()=>window.clearTimeout(timer);
  },[greeting]);
  function ask(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!input.trim())return;
    location.hash='#/dashboard/tutor?pergunta='+encodeURIComponent(input.trim());
    setOpen(false);setGreeting(false);setInput('');
  }
  const showDialog=open||(proactive&&greeting);
  return <aside className="study-robot robot-walker" aria-label={t('Assistente de estudos','Study companion')} data-open={showDialog}>
    {showDialog&&<div className="robot-dialog"><button className="robot-close" aria-label="Fechar mensagem" onClick={()=>{setOpen(false);setGreeting(false);}}><X size={16}/></button>
      <p><strong>{t('Como foi seu estudo hoje?','How did your studying go today?')}</strong></p><p>{t('Conte onde parou ou o que ficou difícil.','Tell me where you left off or what felt difficult.')}</p>
      {open&&<><form onSubmit={ask}><input aria-label="Sua mensagem ao tutor" placeholder="Digite uma dúvida…" maxLength={300} required value={input} onChange={event=>setInput(event.target.value)}/>
        <button className="btn primary" type="submit">Abrir no tutor</button></form>
        <button className="btn tiny" aria-pressed={muted} onClick={()=>{setMuted(value=>!value);setGreeting(false);}}>{muted?'Ativar lembretes':'Silenciar lembretes'}</button></>}
    </div>}
    <button className="robot-avatar" type="button" aria-expanded={open} aria-label={t('Conversar com o robô de estudos','Talk to the study companion')} onClick={()=>{setOpen(value=>!value);setGreeting(false);}}><Bot size={29}/><span className="robot-feet" aria-hidden="true"><i/><i/></span></button>
  </aside>;
}
