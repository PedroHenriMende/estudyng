import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Bot, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { designImage } from './design/design-assets';
import type { StudyProject, StudySession } from './study-types';

const art=['gadget-03.webp','p1.webp','reel.webp','gadget-07.webp','head.webp','console.webp'];
export function StudyPanorama({projects,sessions}:{projects:StudyProject[];sessions:StudySession[]}) {
  const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[focused,setFocused]=useState(false);
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const cards=[...projects.map(project=>({id:project.id,title:project.title,description:project.goal,
    context:`${project.steps.filter(step=>step.done).length} de ${project.steps.length} etapas concluídas`,href:'#/dashboard/projetos/'+project.id,label:'Retomar trilha'})),
  ...sessions.filter(session=>!session.projectId).slice(0,8).map(session=>({id:session.id,title:session.title,description:'',
    context:'Conversa de estudo',href:'#/dashboard/tutor/'+session.id,label:'Retomar conversa'}))];
  const current=cards.length?index%cards.length:0;
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const change=()=>setReduced(media.matches);
    media.addEventListener('change',change);return()=>media.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    if(cards.length<2||paused||focused||reduced)return;
    const timer=window.setInterval(()=>{if(!document.hidden)setIndex(index=>index+1);},6200);
    return()=>window.clearInterval(timer);
  },[cards.length,paused,focused,reduced]);
  if (!cards.length) return <section className="panorama-empty"><div><h2>Seu panorama de estudos</h2><p>Suas trilhas e conversas aparecerão aqui.</p></div><a href="#/dashboard/projetos" className="btn">Criar uma trilha <ArrowRight size={16}/></a></section>;
  const card=cards[current];
  return <section className="study-panorama" aria-label="Panorama de estudos" onPointerEnter={()=>setFocused(true)} onPointerLeave={()=>setFocused(false)}
    onFocus={()=>setFocused(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>
    <header><h2>Seu panorama de estudos</h2>{cards.length>1&&<div className="panorama-controls">
      <button className="btn" aria-label="Item anterior" onClick={()=>setIndex((current+cards.length-1)%cards.length)}><ChevronLeft size={18}/></button>
      {!reduced&&<button className="btn" aria-label={paused?'Ativar reprodução automática':'Pausar carrossel'} onClick={()=>setPaused(value=>!value)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>}
      <button className="btn" aria-label="Próximo item" onClick={()=>setIndex(current+1)}><ChevronRight size={18}/></button>
    </div>}</header>
    <article className="panorama-card" key={card.id}>
      <img src={designImage(art[current%art.length])} loading="lazy" alt=""/>
      <div><p className="panorama-progress">{card.context}</p><h3>{card.title}</h3>{card.description&&<p>{card.description}</p>}
        <a className="btn" href={card.href}>{card.label} <ArrowRight size={16}/></a></div>
    </article>
  </section>;
}

export function StudyRobot() {
  const [open,setOpen]=useState(false),[greeting,setGreeting]=useState(false),[muted,setMuted]=useState(false),[input,setInput]=useState('');
  useEffect(()=>{
    if(muted)return;
    const prompt=()=>{if(document.visibilityState==='visible'&&!document.querySelector('dialog[open]'))setGreeting(true);};
    const first=window.setTimeout(prompt,25000);
    const repeat=window.setInterval(prompt,5*60*1000);
    return()=>{window.clearTimeout(first);window.clearInterval(repeat);};
  },[muted]);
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
  return <aside className="study-robot" aria-label="Assistente de estudos" data-open={open||greeting}>
    {(open||greeting)&&<div className="robot-dialog"><button className="robot-close" aria-label="Fechar mensagem" onClick={()=>{setOpen(false);setGreeting(false);}}><X size={16}/></button>
      <p><strong>Como vão os estudos?</strong></p><p>Conte onde parou ou o que ficou difícil.</p>
      {open&&<><form onSubmit={ask}><input aria-label="Sua mensagem ao tutor" placeholder="Digite uma dúvida…" maxLength={300} required value={input} onChange={event=>setInput(event.target.value)}/>
        <button className="btn primary" type="submit">Abrir no tutor</button></form>
        <button className="btn tiny" aria-pressed={muted} onClick={()=>{setMuted(value=>!value);setGreeting(false);}}>{muted?'Ativar lembretes':'Silenciar lembretes'}</button></>}
    </div>}
    <button className="robot-avatar" type="button" aria-expanded={open} aria-label="Conversar com o robô de estudos" onClick={()=>{setOpen(value=>!value);setGreeting(false);}}><Bot size={29}/></button>
  </aside>;
}
