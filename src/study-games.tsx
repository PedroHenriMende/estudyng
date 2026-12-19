import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Brain, ChevronLeft, ChevronRight, Gamepad2, Plus, Sparkles, Trophy } from 'lucide-react';
import { useStudyWorkspace } from './study-workspace';
import { useAppearance } from './appearance';
import { api, localEdition } from './state';
import './design/learning-tools.css';
import './design/portable-arcade.css';

type Kind='memory'|'quiz';
type Row={values:string[];correct:number;feedback?:string};
type Deck={id:string;title:string;kind:Kind;rows:Row[]};
const cartridges=[{kind:'memory',Icon:Brain},{kind:'quiz',Icon:Trophy}] as const;
const blank=(kind:Kind):Row=>({values:Array.from({length:kind==='memory'?2:5},()=>''),correct:0});
const shuffle=<T,>(items:T[])=>items.map(value=>({value,key:Math.random()})).sort((a,b)=>a.key-b.key).map(item=>item.value);

function Memory({deck}:{deck:Deck}) {
  const {t}=useAppearance();
  const [cards,setCards]=useState(()=>shuffle(deck.rows.flatMap((row,pair)=>row.values.map((text,side)=>({id:pair*2+side,pair,text})))));
  const [open,setOpen]=useState<number[]>([]),[won,setWon]=useState<number[]>([]);
  const [moves,setMoves]=useState(0);
  useEffect(()=>{
    if(open.length!==2)return;
    const [a,b]=open.map(id=>cards.find(card=>card.id===id)!);
    const timer=setTimeout(()=>{if(a.pair===b.pair)setWon(list=>[...list,...open]);setOpen([]);},a.pair===b.pair?300:800);
    return()=>clearTimeout(timer);
  },[open,cards]);
  return <><p role="status">{won.length===cards.length?t('Você encontrou todos os pares!','You found every pair!'):`${won.length/2}/${deck.rows.length} · ${moves} ${t('tentativas','attempts')}`}</p>
    <div className="learning-memory">{cards.map((card,index)=>{
      const revealed=open.includes(card.id)||won.includes(card.id);
      return <button key={card.id} className="btn" data-revealed={revealed} disabled={revealed||open.length===2} aria-label={revealed?card.text:t('Virar carta','Turn card')+' '+(index+1)}
        onClick={()=>{if(open.length===1)setMoves(value=>value+1);setOpen(list=>[...list,card.id]);}}>{revealed?card.text:'?'}</button>;
    })}</div><button className="btn" onClick={()=>{setCards(shuffle(cards));setOpen([]);setWon([]);setMoves(0);}}>{t('Jogar novamente','Play again')}</button></>;
}

function Quiz({deck}:{deck:Deck}) {
  const {t}=useAppearance();
  const [answers,setAnswers]=useState<number[]>([]);
  const current=deck.rows[answers.length];
  if(!current)return <><h3>{t('Pontuação','Score')} {answers.filter((answer,index)=>answer===deck.rows[index].correct).length}/{deck.rows.length}</h3>
    <ol>{deck.rows.map((row,index)=><li key={index}><strong>{row.values[0]}</strong>
      <p>{t('Sua resposta','Your answer')}: {row.values[answers[index]+1]}. {t('Correta','Correct')}: {row.values[row.correct+1]}.</p>
      {row.feedback&&<p>{row.feedback}</p>}
    </li>)}</ol>
    <button className="btn" onClick={()=>setAnswers([])}>{t('Jogar novamente','Play again')}</button></>;
  return <><p>{t('Pergunta','Question')} {answers.length+1}/{deck.rows.length}</p><h3>{current.values[0]}</h3>
    <div className="learning-answers">{current.values.slice(1).map((option,index)=><button className="btn" key={index} onClick={()=>setAnswers(list=>[...list,index])}>{option}</button>)}</div></>;
}

function GameGenerator({kind,onDraft,onClose}:{kind:Kind;onDraft:(deck:Deck)=>void;onClose:()=>void}) {
  const {t}=useAppearance();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const request=useRef<AbortController>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function generate(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(request.current)return;
    const form=new FormData(event.currentTarget);
    const controller=new AbortController();
    request.current=controller;setBusy(true);setError('');
    try {
      const deck=await api<Deck>('study/material',{kind:kind+'-deck',topic:form.get('topic'),stage:form.get('stage'),
        quantity:Number(form.get('quantity')),reference:form.get('notes')},controller.signal);
      if(!controller.signal.aborted)onDraft(deck);
    } catch(reason) {
      if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:t('Falha ao gerar o jogo.','Could not generate the game.'));
    } finally {
      request.current=null;
      if(!controller.signal.aborted)setBusy(false);
    }
  }
  return <form className="learning-panel" onSubmit={generate} aria-busy={busy}>
    <h3>{kind==='memory'?t('Gerar jogo de memória','Generate a memory game'):t('Gerar quiz','Generate a quiz')}</h3>
    <label>{t('Tema e objetivo','Topic and goal')}<input name="topic" required minLength={3} maxLength={350}
      placeholder={t('Ex.: comparar frações no 6º ano','E.g. compare fractions in sixth grade')} disabled={busy}/></label>
    <label>{t('Etapa','Education level')}<select name="stage" disabled={busy}>
      <option value="general">{t('Formação livre','General learning')}</option><option value="fundamental">{t('Ensino fundamental','Primary and middle school')}</option>
      <option value="medio">{t('Ensino médio','High school')}</option><option value="superior">{t('Ensino superior','Higher education')}</option>
    </select></label>
    <label>{kind==='memory'?t('Pares','Pairs'):t('Perguntas','Questions')}<select name="quantity" defaultValue="6" disabled={busy}>
      {[4,6,8].map(n=><option key={n}>{n}</option>)}
    </select></label>
    <label>{t('Anotações para usar como referência (opcional)','Reference notes (optional)')}<textarea name="notes" maxLength={6000} rows={3} disabled={busy}/></label>
    <div className="inline wrap"><button type="submit" className="btn primary" disabled={busy}><Sparkles size={18}/>{t('Gerar rascunho','Generate draft')}</button>
      <button type="button" className="btn" onClick={onClose}>{t('Cancelar','Cancel')}</button></div>
    {busy&&<p role="status">{t('A IA está preparando seu jogo…','The AI is preparing your game…')}</p>}
    {error&&<p role="alert">{error}</p>}
  </form>;
}

export function StudyGames({visible}:{visible:boolean}) {
  const {t,reduced}=useAppearance();
  const library=useStudyWorkspace<Deck>('games','estudyng.learning-games');
  const [draft,setDraft]=useState<Deck>();
  const [generating,setGenerating]=useState(false);
  const [playing,setPlaying]=useState<Deck>();
  const [category,setCategory]=useState<Kind>();
  const [highlight,setHighlight]=useState(0);
  const [boot,setBoot]=useState(true);
  const screen=useRef<HTMLDivElement>(null);
  const menu=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!visible){setBoot(true);setCategory(undefined);setPlaying(undefined);setDraft(undefined);setGenerating(false);setHighlight(0);return;}
    if(reduced){setBoot(false);return;}
    const timer=window.setTimeout(()=>setBoot(false),940);
    return()=>window.clearTimeout(timer);
  },[visible,reduced]);
  const create=(kind:Kind)=>setDraft({id:crypto.randomUUID(),title:'',kind,rows:[blank(kind),blank(kind)]});
  const label=(kind:Kind)=>kind==='memory'?t('Memória','Memory'):t('Quiz','Quiz');
  const detail=(kind:Kind)=>kind==='memory'?t('Combine termos e definições.','Match terms with their definitions.'):t('Pratique com perguntas e gabarito.','Practice with questions and answers.');
  function select(index:number,focus:boolean) {
    const next=(index+cartridges.length)%cartridges.length;
    setHighlight(next);
    if(focus)menu.current?.querySelectorAll('button')[next]?.focus();
  }
  function open(index:number) {
    setHighlight(index);
    setCategory(cartridges[index].kind);
    requestAnimationFrame(()=>screen.current?.focus({preventScroll:true}));
  }
  function back() {
    if(playing||draft||generating){setPlaying(undefined);setDraft(undefined);setGenerating(false);screen.current?.focus({preventScroll:true});return;}
    setCategory(undefined);
    requestAnimationFrame(()=>menu.current?.querySelectorAll('button')[highlight]?.focus({preventScroll:true}));
  }

  return <section className="portable-arcade" data-boot={boot&&!reduced} aria-labelledby="games-title">
    <header className="portable-header"><a className="portable-back" href="#/dashboard"><ArrowLeft size={17}/> {t('Voltar aos estudos','Back to study')}</a>
      <h1 id="games-title">{t('Jogos de estudo','Study games')}</h1></header>
    <div className="portable-scene"><div className="portable-console">
      <div className="portable-top"><span>estudyng.</span><span className="portable-led" aria-hidden="true"/></div>
      <div className="portable-bezel"><div className="portable-screen" ref={screen} tabIndex={-1} aria-busy={boot&&!reduced} onKeyDown={event=>{
        if(event.key==='Escape'&&category){event.preventDefault();back();}
      }}>
        {boot&&!reduced ? <div className="portable-boot" role="status"><Gamepad2 size={40}/><b>{t('Ligando o portátil…','Powering on…')}</b><i/></div>:
         !category ? <div className="portable-picker" onKeyDown={event=>{
           const delta=event.key==='ArrowRight'||event.key==='ArrowDown'?1:event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:0;
           if(delta){event.preventDefault();select(highlight+delta,true);}
         }}>
           <h2>{t('Escolha um jogo','Choose a game')}</h2>
           <div className="portable-library" ref={menu} role="group" aria-label={t('Escolher jogo','Game selection')}>
             {cartridges.map(({kind,Icon},index)=><button type="button" key={kind} data-selected={highlight===index} onFocus={()=>setHighlight(index)} onClick={()=>open(index)}>
               <span className="portable-icon"><Icon size={23}/></span>{label(kind)}
             </button>)}
           </div><p className="portable-description">{detail(cartridges[highlight].kind)}</p>
         </div>:<div className="portable-playing">
       <header className="portable-playing-header"><button type="button" className="btn" onClick={back}><ArrowLeft size={15}/> {playing||draft||generating?t('Biblioteca','Library'):t('Catálogo','Game selection')}</button><h2>{label(category)}</h2></header>
       {library.error&&<p role="alert">{library.error} <button className="btn" onClick={library.retry}>{t('Tentar novamente','Try again')}</button></p>}
    {playing?<div className="learning-panel"><h3>{playing.title}</h3>
      {playing.kind==='memory'?<Memory key={playing.id} deck={playing}/>:<Quiz key={playing.id} deck={playing}/>}</div>:
    draft?<form className="learning-panel" onSubmit={event=>{
      event.preventDefault();const rows=draft.rows.map(row=>({...row,values:row.values.map(value=>value.trim())}));
      if(!draft.title.trim()||rows.some(row=>row.values.some(value=>!value)))return;
      library.save({...draft,title:draft.title.trim(),rows});setDraft(undefined);
    }}>
      <h2>{label(draft.kind)}</h2>
      <label>{t('Nome do jogo','Game name')}<input required maxLength={100} value={draft.title} onChange={event=>setDraft({...draft,title:event.target.value})}/></label>
      {draft.rows.map((row,index)=><fieldset className="learning-fields" key={index}><legend>{draft.kind==='memory'?t('Par','Pair'):t('Pergunta','Question')} {index+1}</legend>
        {row.values.map((value,number)=><label key={number}>{draft.kind==='memory'?(number?t('Definição','Definition'):t('Termo','Term')):number?t('Alternativa','Option')+' '+number:t('Enunciado','Prompt')}
          <input required maxLength={240} value={value} onChange={event=>{const values=row.values.map((entry,i)=>i===number?event.target.value:entry);setDraft({...draft,rows:draft.rows.map((entry,i)=>i===index?{...row,values}:entry)});}}/></label>)}
        {draft.kind==='quiz'&&<><label>{t('Alternativa correta','Correct option')}<select value={row.correct} onChange={event=>setDraft({...draft,rows:draft.rows.map((entry,i)=>i===index?{...row,correct:Number(event.target.value)}:entry)})}>{[0,1,2,3].map(i=><option key={i} value={i}>{i+1}</option>)}</select></label>
          <label>{t('Explicação do gabarito (opcional)','Answer explanation (optional)')}<textarea rows={2} maxLength={600} value={row.feedback??''}
            onChange={event=>setDraft({...draft,rows:draft.rows.map((entry,i)=>i===index?{...row,feedback:event.target.value}:entry)})}/></label></>}
        {draft.rows.length>2&&<button type="button" className="btn" onClick={()=>setDraft({...draft,rows:draft.rows.filter((_,i)=>i!==index)})}>{t('Remover','Remove')}</button>}
      </fieldset>)}
      <div className="inline wrap"><button type="button" className="btn" disabled={draft.rows.length>=20} onClick={()=>setDraft({...draft,rows:[...draft.rows,blank(draft.kind)]})}><Plus size={16}/>{t('Adicionar','Add')}</button>
        <button type="submit" className="btn primary">{t('Salvar jogo','Save game')}</button><button type="button" className="btn" onClick={()=>setDraft(undefined)}>{t('Cancelar','Cancel')}</button></div>
    </form>:generating?<GameGenerator kind={category} onDraft={deck=>{setDraft(deck);setGenerating(false);}} onClose={()=>setGenerating(false)}/>:<div className="learning-panel">
      <div className="inline wrap"><button className="btn" disabled={!library.ready} onClick={()=>create(category)}><Plus size={18}/>{category==='memory'?t('Criar jogo de memória','Create a memory game'):t('Criar quiz','Create a quiz')}</button>
        {!localEdition&&<button className="btn primary" onClick={()=>setGenerating(true)} disabled={!library.ready}><Sparkles size={18}/>{t('Gerar com IA','Generate with AI')}</button>}</div>
      {library.syncing&&<p role="status">{t('Salvando…','Saving…')}</p>}
      {library.items.filter(deck=>deck.kind===category).map(deck=><article className="learning-entry" key={deck.id}><div><strong>{deck.title}</strong><small>{label(deck.kind)} · {deck.rows.length}</small></div>
        <div className="inline wrap"><button className="btn" onClick={()=>setDraft(deck)}>{t('Editar','Edit')}</button><button className="btn primary" onClick={()=>setPlaying(deck)}>{t('Jogar','Play')}</button></div></article>)}
    </div>}</div>}
      </div></div>
      <div className="portable-controls">
        <div className="portable-dpad">
          <button type="button" disabled={Boolean(category)||boot&&!reduced} onClick={()=>select(highlight-1,true)} aria-label={t('Jogo anterior','Previous game')}><ChevronLeft size={20}/></button>
          <button type="button" disabled={Boolean(category)||boot&&!reduced} onClick={()=>select(highlight+1,true)} aria-label={t('Próximo jogo','Next game')}><ChevronRight size={20}/></button>
        </div>
        <span className="portable-speaker" aria-hidden="true"/>
        <div className="portable-buttons">
          <button type="button" disabled={!category} onClick={back} aria-label={t('B · Voltar','B · Back')}>B</button>
          <button type="button" disabled={Boolean(category)||boot&&!reduced} onClick={()=>open(highlight)} aria-label={t('A · Abrir jogo','A · Open game')}>A</button>
        </div>
      </div>
    </div></div>
  </section>;
}
