import { useState } from 'react';
import { ArrowLeft, ArrowRight, Armchair, Expand, Presentation } from 'lucide-react';
import { SlideFrame } from './slide-editor';
import type { Slides } from './slide-editor';
import { useAppearance } from './appearance';
import './design/classroom.css';

const seats=[
  ['front','Frente','Front'],['left','Esquerda','Left'],['center','Centro','Center'],['right','Direita','Right'],['back','Fundo','Back'],
] as const;
type Seat=typeof seats[number][0];

export function Classroom({decks,requested,ready,error,retry}:{decks:Slides[];requested?:string;ready:boolean;error:string;retry:()=>void}) {
  const {t}=useAppearance();
  const [selected,setSelected]=useState(requested);
  const deck=decks.find(item=>item.id===selected)??decks[0];
  return <section className="classroom" aria-labelledby="classroom-title">
    <header className="classroom-header">
      <div><h1 id="classroom-title">{t('Sala de aula 3D','3D classroom')}</h1>
        <p>{t('Projete seus slides na lousa e veja como a aula aparece de diferentes carteiras.','Project your slides on the board and check how they look from different seats.')}</p></div>
      <a className="btn" href="#/professor"><ArrowLeft size={17}/>{t('Voltar aos materiais','Back to materials')}</a>
    </header>
    {error&&<p role="alert" className="notice error-text">{error} <button className="btn tiny" onClick={retry}>{t('Tentar novamente','Try again')}</button></p>}
    {!ready&&!error&&<p role="status">{t('Carregando apresentações…','Loading presentations…')}</p>}
    {ready&&!deck&&<div className="panel classroom-empty"><Presentation size={30}/><h2>{t('A lousa está vazia','The board is empty')}</h2>
      <p>{t('Crie e salve uma apresentação em Materiais para trazer os slides para a sala.','Create and save a presentation in Materials to bring slides into the classroom.')}</p>
      <a className="btn primary" href="#/professor">{t('Abrir materiais','Open materials')}</a></div>}
    {deck&&<>
      <label className="classroom-deck">{t('Apresentação na lousa','Presentation on the board')}
        <select value={deck.id} onChange={event=>setSelected(event.target.value)}>{decks.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select>
      </label>
      <ClassroomView key={deck.id} deck={deck}/>
    </>}
  </section>;
}

function ClassroomView({deck}:{deck:Slides}) {
  const {t}=useAppearance();
  const [seat,setSeat]=useState<Seat>('center');
  const [flat,setFlat]=useState(false);
  const [index,setIndex]=useState(0);
  const slide=deck.sections[index];
  function move(delta:number) {
    setIndex(current=>Math.min(deck.sections.length-1,Math.max(0,current+delta)));
  }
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
        if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}
      }}>
      <div className="classroom-scene">
        <div className="classroom-light" aria-hidden="true"/>
        <div className="classroom-floor" aria-hidden="true"/>
        <div className="classroom-board"><SlideFrame slide={slide}/></div>
        <div className="classroom-desks" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      </div>
    </div>
    <div className="classroom-slides">
      <button className="btn" type="button" disabled={index===0} onClick={()=>move(-1)}><ArrowLeft size={16}/>{t('Anterior','Previous')}</button>
      <output aria-live="polite">{t('Slide','Slide')} {index+1} {t('de','of')} {deck.sections.length}</output>
      <button className="btn" type="button" disabled={index>=deck.sections.length-1} onClick={()=>move(1)}>{t('Próximo','Next')}<ArrowRight size={16}/></button>
    </div>
    {slide.notes&&<details className="material-notes" key={index}><summary>{t('Notas do apresentador','Speaker notes')}</summary><p>{slide.notes}</p></details>}
  </>;
}
