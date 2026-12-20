import { useEffect, useState } from 'react';
import { BookOpen, Radio } from 'lucide-react';
import { AppearanceMenu, ThemeToggle, useAppearance } from './appearance';
import { ClassroomBoard } from './classroom';
import type { Slide } from './slide-editor';

type PublicState={title:string;slide:Slide;index:number;total:number;revision:number};

export function ClassroomGuest({code}:{code:string}) {
  const {t}=useAppearance();
  const [state,setState]=useState<PublicState>();
  const [connection,setConnection]=useState<'connecting'|'live'|'retrying'|'ended'>('connecting');
  useEffect(()=>{
    document.title='Sala ao vivo · Estudyng';
    const url='/api/classroom/guest/'+code;
    const stream=new EventSource(url+'/events');
    const controller=new AbortController();
    let checking=false;
    function ended() {
      setConnection('ended');setState(undefined);stream.close();controller.abort();
    }
    stream.addEventListener('slide',event=>{
      const value=JSON.parse(event.data) as PublicState;
      setState(previous=>!previous||value.revision>=previous.revision?value:previous);
      setConnection('live');
    });
    stream.addEventListener('ended',ended);
    stream.onerror=async()=>{
      setConnection('retrying');
      if(checking)return;
      checking=true;
      try {
        const status=await fetch(url,{signal:controller.signal});
        if(status.status===404&&!controller.signal.aborted)ended();
      } catch {
        // EventSource retries while the network or server is unavailable.
      } finally {checking=false;}
    };
    return()=>{stream.close();controller.abort();};
  },[code]);
  const status=connection==='live'?t('Ao vivo','Live'):connection==='retrying'?t('Reconectando à sala…','Reconnecting to the classroom…'):
    connection==='ended'?t('Esta sala foi encerrada ou o convite é inválido.','This classroom has ended or the link is invalid.'):
      t('Conectando à lousa…','Connecting to the board…');

  return <div className="shell">
    <header className="topbar"><div className="topbar-inner">
      <a className="brand" href="/"><span className="brand-icon"><BookOpen size={20}/></span><b>estudyng<span>.</span></b></a>
      <div className="top-actions classroom-guest-actions"><AppearanceMenu/><ThemeToggle/></div>
    </div></header>
    <main className="content teacher-content">
      <section className="classroom" aria-labelledby="guest-room-title">
        <header className="classroom-header">
          <div><h1 id="guest-room-title">{state?.title??t('Sala de aula 3D','3D classroom')}</h1>
            <p>{t('A lousa acompanha o professor. Escolha uma carteira para ajustar sua visão.','The board follows your teacher. Choose a seat to adjust your view.')}</p></div>
          <span className="classroom-live-status" role="status"><Radio size={17}/>{status}</span>
        </header>
        {state&&<><ClassroomBoard slide={state.slide}/><p role="status">{t('Slide','Slide')} {state.index+1} {t('de','of')} {state.total}</p></>}
      </section>
    </main>
  </div>;
}
