import { useEffect, useState } from 'react';
import './study-intro.css';

const seenKey='estudyng.intro.v2';
const word='estudyng.';

export function StudyIntro({active}:{active:boolean}) {
  const [show,setShow]=useState(false);
  const [done,setDone]=useState(false);
  useEffect(()=>{
    if(!active||done)return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){setDone(true);return;}
    try {if(sessionStorage.getItem(seenKey)){setDone(true);return;}} catch { /* O estado da sessão continua em memória. */ }
    setShow(true);
    const timeout=window.setTimeout(finish,1880);
    return()=>{window.clearTimeout(timeout);setShow(false);};
  },[active,done]);

  function finish() {
    try {sessionStorage.setItem(seenKey,'yes');} catch { /* A preferência vale durante esta visita. */ }
    setShow(false);setDone(true);
  }

  return active&&show?<section className="study-intro" aria-label="Abertura do Estudyng">
    <div className="intro-shine" aria-hidden="true"/>
    <div className="intro-lockup"><p className="intro-credit">Criado por Pedro</p>
      <strong className="intro-wordmark" aria-label="estudyng">{[...word].map((letter,index)=><span key={index} style={{animationDelay:`${index*42}ms`}} aria-hidden="true">{letter}</span>)}</strong>
      <p className="intro-line">Aprenda no seu ritmo.</p></div>
    <button type="button" className="intro-skip" onClick={finish}>Pular abertura</button>
  </section>:null;
}
