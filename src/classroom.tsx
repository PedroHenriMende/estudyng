import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Armchair, Copy, Expand, Presentation, Radio } from 'lucide-react';
import { SlideFrame } from './slide-editor';
import type { Slide, Slides } from './slide-editor';
import { useAppearance } from './appearance';
import { api } from './state';
import './design/classroom.css';

const seats=[
  ['front','Frente','Front'],['left','Esquerda','Left'],['center','Centro','Center'],['right','Direita','Right'],['back','Fundo','Back'],
] as const;
type Seat=typeof seats[number][0];
type Room={code:string;deck:Slides;index:number;revision:number;expiresAt:number};

export function Classroom({decks,requested,ready,error,retry,syncing}:{decks:Slides[];requested?:string;ready:boolean;error:string;retry:()=>void;syncing:boolean}) {
  const {t}=useAppearance();
  const [selected,setSelected]=useState(requested);
  const [room,setRoom]=useState<Room|null>();
  const [busy,setBusy]=useState(false),[liveError,setLiveError]=useState(''),[copied,setCopied]=useState(false);
  const [revision,reload]=useState(0);
  const deck=decks.find(item=>item.id===selected)??decks[0];
  useEffect(()=>{
    const controller=new AbortController();
    api<{room:Room|null}>('classroom/host',undefined,controller.signal).then(data=>setRoom(data.room))
      .catch(error=>{if(!controller.signal.aborted)setLiveError(error.message);});
    return()=>controller.abort();
  },[revision]);
  useEffect(()=>{
    if(!room)return;
    const timer=setTimeout(()=>{setRoom(null);setCopied(false);},Math.max(0,room.expiresAt-Date.now()));
    return()=>clearTimeout(timer);
  },[room]);
  async function send(action:'start'|'move'|'end',data:object) {
    if(busy)return;
    setBusy(true);setLiveError('');
    try {
      if(action==='start')setRoom((await api<{room:Room}>('classroom/host/start',data)).room);
      if(action==='end'){await api('classroom/host/end',data);setRoom(null);setCopied(false);}
      if(action==='move') {
        const state=await api<Pick<Room,'index'|'revision'>>('classroom/host/move',data);
        setRoom(current=>current?{...current,...state}:current);
      }
    } catch(error) {
      setLiveError(error instanceof Error?error.message:t('A sala está indisponível.','Classroom unavailable.'));
      reload(value=>value+1);
    } finally {setBusy(false);}
  }
  const invite=room?location.origin+'/#/sala/'+room.code:'';
  return <section className="classroom" aria-labelledby="classroom-title">
    <header className="classroom-header">
      <div><h1 id="classroom-title">{t('Sala de aula 3D','3D classroom')}</h1>
        <p>{t('Projete seus slides na lousa e veja como a aula aparece de diferentes carteiras.','Project your slides on the board and check how they look from different seats.')}</p></div>
      <a className="btn" href="#/professor"><ArrowLeft size={17}/>{t('Voltar aos materiais','Back to materials')}</a>
    </header>
    {error&&<p role="alert" className="notice error-text">{error} <button className="btn tiny" onClick={retry}>{t('Tentar novamente','Try again')}</button></p>}
    {liveError&&<p role="alert" className="notice error-text">{liveError} <button className="btn tiny" onClick={()=>{setLiveError('');reload(value=>value+1);}}>{t('Atualizar sala','Refresh classroom')}</button></p>}
    {!ready&&!error&&!room&&<p role="status">{t('Carregando apresentações…','Loading presentations…')}</p>}
    {ready&&!deck&&!room&&<div className="panel classroom-empty"><Presentation size={30}/><h2>{t('A lousa está vazia','The board is empty')}</h2>
      <p>{t('Crie e salve uma apresentação em Materiais para trazer os slides para a sala.','Create and save a presentation in Materials to bring slides into the classroom.')}</p>
      <a className="btn primary" href="#/professor">{t('Abrir materiais','Open materials')}</a></div>}
    {room?<><section className="panel classroom-invite" aria-label={t('Convite da sala ao vivo','Live classroom invitation')}>
      <header><strong><Radio size={18}/> {t('Sala ao vivo','Live classroom')}</strong><span>{room.deck.title}</span></header>
      <label>{t('Link para os alunos','Link for students')}<input readOnly value={invite} onFocus={event=>event.currentTarget.select()}/></label>
      <p>{t('Qualquer pessoa com o link pode ver a lousa. O convite expira em até 4 horas.','Anyone with the link can view the board. The invitation expires within 4 hours.')}</p>
      <div className="inline wrap"><button className="btn" onClick={async()=>{
        try {await navigator.clipboard.writeText(invite);setCopied(true);}
        catch {setCopied(false);setLiveError(t('Selecione o endereço no campo para copiar.','Select the link in the field to copy it.'));}
      }}><Copy size={16}/>{t('Copiar convite','Copy invitation')}</button>
      <button className="btn" disabled={busy} onClick={()=>void send('end',{code:room.code})}>{t('Encerrar sala','End classroom')}</button>
      {copied&&<span role="status">{t('Link copiado.','Link copied.')}</span>}</div>
    </section>
    <ClassroomView key={room.code} deck={room.deck} liveIndex={room.index} onMove={index=>void send('move',{code:room.code,index,revision:room.revision})} busy={busy}/></>:
    deck&&<>
      <label className="classroom-deck">{t('Apresentação na lousa','Presentation on the board')}
        <select value={deck.id} onChange={event=>setSelected(event.target.value)}>{decks.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select>
      </label>
      <ClassroomView key={deck.id} deck={deck} onStart={index=>void send('start',{itemId:deck.id,index})} busy={busy||syncing||Boolean(error)||room===undefined}/>
    </>}
  </section>;
}

function ClassroomView({deck,liveIndex,onMove,onStart,busy}:{deck:Slides;liveIndex?:number;onMove?:(index:number)=>void;onStart?:(index:number)=>void;busy:boolean}) {
  const {t}=useAppearance();
  const [rehearsalIndex,setRehearsalIndex]=useState(0);
  const index=Math.min(liveIndex??rehearsalIndex,deck.sections.length-1);
  const slide=deck.sections[index];
  function move(delta:number) {
    if(busy)return;
    const next=Math.min(deck.sections.length-1,Math.max(0,index+delta));
    if(next===index)return;
    if(onMove)onMove(next);
    else setRehearsalIndex(next);
  }
  return <>
    {onStart&&<button className="btn primary classroom-start" disabled={busy} onClick={()=>onStart(index)}><Radio size={18}/>{t('Iniciar sala ao vivo','Start live classroom')}</button>}
    <ClassroomBoard slide={slide} onMove={move}/>
    <div className="classroom-slides">
      <button className="btn" type="button" disabled={index===0||busy} onClick={()=>move(-1)}><ArrowLeft size={16}/>{t('Anterior','Previous')}</button>
      <output aria-live="polite">{t('Slide','Slide')} {index+1} {t('de','of')} {deck.sections.length}</output>
      <button className="btn" type="button" disabled={index>=deck.sections.length-1||busy} onClick={()=>move(1)}>{t('Próximo','Next')}<ArrowRight size={16}/></button>
    </div>
    {slide.notes&&<details className="material-notes" key={index}><summary>{t('Notas do apresentador','Speaker notes')}</summary><p>{slide.notes}</p></details>}
  </>;
}

export function ClassroomBoard({slide,onMove}:{slide:Slide;onMove?:(delta:number)=>void}) {
  const {t}=useAppearance();
  const [seat,setSeat]=useState<Seat>('center');
  const [flat,setFlat]=useState(false);
  return <>
    <div className="classroom-controls">
      <div className="classroom-seats" role="group" aria-label={t('Carteira do aluno','Student seat')}>
        {seats.map(([id,pt,en])=><button className="btn" type="button" key={id} aria-pressed={!flat&&seat===id}
          onClick={()=>{setSeat(id);setFlat(false);}}><Armchair size={16}/>{t(pt,en)}</button>)}
      </div>
      <button className="btn" aria-pressed={flat} onClick={()=>setFlat(value=>!value)}><Expand size={16}/>{t('Lousa ampliada','Enlarged board')}</button>
    </div>
    <div className="classroom-stage" data-seat={seat} data-flat={flat} tabIndex={0} role="region" aria-label={t('Lousa da sala de aula','Classroom board')}
      onKeyDown={event=>{
        if(onMove&&(event.key==='ArrowLeft'||event.key==='ArrowRight')){event.preventDefault();onMove(event.key==='ArrowLeft'?-1:1);}
      }}>
      <div className="classroom-scene">
        <div className="classroom-light" aria-hidden="true"/>
        <div className="classroom-floor" aria-hidden="true"/>
        <div className="classroom-board"><SlideFrame slide={slide}/></div>
        <div className="classroom-desks" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      </div>
    </div>
  </>;
}
