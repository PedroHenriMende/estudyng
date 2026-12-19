import { useState } from 'react';
import { Copy, MoveDown, MoveUp, Play, Plus, X } from 'lucide-react';
import { useAppearance } from './appearance';

export type Slide={title:string;body:string;layout?:'cover'|'intro'|'example'|'exercise'|'code'|'review';image?:string;notes?:string;sourcePage?:number};
export type Slides={id:string;title:string;kind:'slides';sections:Slide[]};
const layouts=['intro','example','exercise','code','cover','review'] as const;

export function SlideFrame({slide}:{slide:Slide}) {
  const {t}=useAppearance();
  const bullets=slide.body.split('\n').map(line=>line.trim()).filter(Boolean);
  const list=bullets.length>1&&bullets.every(line=>/^[-•]\s+/.test(line));
  return <div className="lesson-slide" data-layout={slide.layout??'intro'}>
    <div><h3>{slide.title}</h3>{slide.layout==='code'?<pre>{slide.body}</pre>:
      list?<ul>{bullets.map((line,i)=><li key={i}>{line.replace(/^[-•]\s+/,'')}</li>)}</ul>:<p>{slide.body}</p>}
      {slide.sourcePage!==undefined&&<small>{t('PDF, página','PDF, page')} {slide.sourcePage}</small>}</div>
    {slide.image&&<img src={slide.image} alt="" referrerPolicy="no-referrer" onError={event=>{event.currentTarget.hidden=true;}}/>}
  </div>;
}

export function SlideEditor({initial,onSave,onClose}:{initial?:Slides;onSave:(slides:Slides)=>void;onClose:()=>void}) {
  const {t}=useAppearance();
  const empty=():Slide=>({title:'',body:'',layout:'intro'});
  const [draft,setDraft]=useState<Slides>(()=>initial??{id:crypto.randomUUID(),title:'',kind:'slides',sections:[empty()]});
  const [index,setIndex]=useState(0),[present,setPresent]=useState(false);
  const slide=draft.sections[index];
  const change=(value:Partial<Slide>)=>setDraft({...draft,sections:draft.sections.map((entry,i)=>i===index?{...entry,...value}:entry)});
  function add(copy=false) {
    if(draft.sections.length>=20)return;
    setDraft({...draft,sections:[...draft.sections.slice(0,index+1),copy?{...slide}:empty(),...draft.sections.slice(index+1)]});
    setIndex(index+1);
  }
  function move(delta:number) {
    const target=index+delta;
    if(target<0||target>=draft.sections.length)return;
    const sections=[...draft.sections];[sections[index],sections[target]]=[sections[target],sections[index]];
    setDraft({...draft,sections});setIndex(target);
  }

  return <section className="learning-panel slide-editor" aria-label={t('Editor de slides','Slide editor')} onKeyDown={event=>{
    if(!present)return;
    if(event.key==='Escape')setPresent(false);
    if(event.key==='ArrowRight')setIndex(i=>Math.min(i+1,draft.sections.length-1));
    if(event.key==='ArrowLeft')setIndex(i=>Math.max(i-1,0));
  }}>
    <div className="inline wrap"><h2>{t('Editor de slides','Slide editor')}</h2><button className="btn" onClick={onClose}><X size={16}/>{t('Fechar','Close')}</button></div>
    <div className="inline wrap" aria-label={t('Slides','Slides')}>{draft.sections.map((_,i)=><button className="btn" aria-pressed={i===index} key={i} onClick={()=>setIndex(i)}>{i+1}</button>)}</div>
    {present?<><SlideFrame slide={slide}/><button autoFocus className="btn" onClick={()=>setPresent(false)}>{t('Voltar ao editor','Back to editor')}</button></>:
    <form className="learning-panel" onSubmit={event=>{event.preventDefault();if(draft.title.trim())onSave({...draft,title:draft.title.trim()});}}>
      <label>{t('Título da apresentação','Presentation title')}<input required maxLength={100} value={draft.title} onChange={event=>setDraft({...draft,title:event.target.value})}/></label>
      <label>{t('Modelo do slide','Slide template')}<select value={slide.layout??'intro'} onChange={event=>change({layout:event.target.value as Slide['layout']})}>
        {layouts.map((layout,i)=><option key={layout} value={layout}>{[t('Explicação','Explanation'),t('Exemplo','Example'),t('Exercício','Exercise'),t('Código','Code'),t('Capa','Cover'),t('Revisão','Review')][i]}</option>)}</select></label>
      <label>{t('Título do slide','Slide title')}<input maxLength={160} value={slide.title} onChange={event=>change({title:event.target.value})}/></label>
      <label>{t('Texto do slide','Slide text')}<textarea rows={5} maxLength={5000} value={slide.body} onChange={event=>change({body:event.target.value})}/></label>
      <label>{t('Notas do apresentador','Speaker notes')}<textarea rows={3} maxLength={2000} value={slide.notes??''} onChange={event=>change({notes:event.target.value||undefined})}/></label>
      <label>{t('Endereço HTTPS da imagem','HTTPS image address')}<input type="url" maxLength={900} pattern="https://.+" value={slide.image??''} onChange={event=>change({image:event.target.value||undefined})}/></label>
      <SlideFrame key={String(index)+slide.image} slide={{...slide,image:slide.image?.startsWith('https://')?slide.image:undefined}}/>
      <div className="inline wrap">{[
        [Plus,t('Adicionar','Add'),()=>add(),draft.sections.length>=20],
        [Copy,t('Duplicar','Duplicate'),()=>add(true),draft.sections.length>=20],
        [MoveUp,t('Mover antes','Move earlier'),()=>move(-1),index===0],
        [MoveDown,t('Mover depois','Move later'),()=>move(1),index===draft.sections.length-1],
        [Play,t('Apresentar','Present'),()=>{setIndex(0);setPresent(true);},false]
      ].map(([Icon,label,action,disabled])=>{const ButtonIcon=Icon as typeof Plus;return <button key={String(label)} type="button" className="btn" disabled={Boolean(disabled)} onClick={action as ()=>void}><ButtonIcon size={16}/>{String(label)}</button>;})}
      <button type="submit" className="btn primary">{t('Salvar apresentação','Save presentation')}</button></div>
    </form>}
  </section>;
}
