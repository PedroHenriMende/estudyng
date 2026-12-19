import { useEffect, useState } from 'react';
import { ArrowLeft, Brain, Gamepad2, Plus, Trophy } from 'lucide-react';
import { useStudyWorkspace } from './study-workspace';
import { useAppearance } from './appearance';
import './design/learning-tools.css';

type Kind='memory'|'quiz';
type Row={values:string[];correct:number};
type Deck={id:string;title:string;kind:Kind;rows:Row[]};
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
    <ol>{deck.rows.flatMap((row,index)=>answers[index]===row.correct?[]:[<li key={index}><strong>{row.values[0]}</strong><p>{t('Sua resposta','Your answer')}: {row.values[answers[index]+1]}. {t('Correta','Correct')}: {row.values[row.correct+1]}.</p></li>])}</ol>
    <button className="btn" onClick={()=>setAnswers([])}>{t('Jogar novamente','Play again')}</button></>;
  return <><p>{t('Pergunta','Question')} {answers.length+1}/{deck.rows.length}</p><h3>{current.values[0]}</h3>
    <div className="learning-answers">{current.values.slice(1).map((option,index)=><button className="btn" key={index} onClick={()=>setAnswers(list=>[...list,index])}>{option}</button>)}</div></>;
}

export function StudyGames({visible}:{visible:boolean}) {
  const {t}=useAppearance();
  const library=useStudyWorkspace<Deck>('games','estudyng.learning-games');
  const [draft,setDraft]=useState<Deck>();
  const [playing,setPlaying]=useState<Deck>();
  useEffect(()=>{if(!visible){setPlaying(undefined);setDraft(undefined);}},[visible]);
  const create=(kind:Kind)=>setDraft({id:crypto.randomUUID(),title:'',kind,rows:[blank(kind),blank(kind)]});
  const label=(kind:Kind)=>kind==='memory'?t('Memória','Memory'):t('Quiz','Quiz');

  return <section className="learning-tools learning-arcade" aria-labelledby="games-title">
    <a href="#/dashboard"><ArrowLeft size={16}/> {t('Voltar aos estudos','Back to study')}</a>
    <header className="learning-title"><Gamepad2/><h1 id="games-title">{t('Jogos de estudo','Study games')}</h1><p>{t('Transforme suas anotações em cartas ou perguntas.','Turn your notes into flashcards or questions.')}</p></header>
    {library.error&&<p role="alert">{library.error} <button className="btn" onClick={library.retry}>{t('Tentar novamente','Try again')}</button></p>}
    {playing?<div className="learning-panel"><button className="btn" onClick={()=>setPlaying(undefined)}>{t('Voltar à biblioteca','Back to library')}</button><h2>{playing.title}</h2>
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
        {draft.kind==='quiz'&&<label>{t('Alternativa correta','Correct option')}<select value={row.correct} onChange={event=>setDraft({...draft,rows:draft.rows.map((entry,i)=>i===index?{...row,correct:Number(event.target.value)}:entry)})}>{[0,1,2,3].map(i=><option key={i} value={i}>{i+1}</option>)}</select></label>}
        {draft.rows.length>2&&<button type="button" className="btn" onClick={()=>setDraft({...draft,rows:draft.rows.filter((_,i)=>i!==index)})}>{t('Remover','Remove')}</button>}
      </fieldset>)}
      <div className="inline wrap"><button type="button" className="btn" disabled={draft.rows.length>=20} onClick={()=>setDraft({...draft,rows:[...draft.rows,blank(draft.kind)]})}><Plus size={16}/>{t('Adicionar','Add')}</button>
        <button type="submit" className="btn primary">{t('Salvar jogo','Save game')}</button><button type="button" className="btn" onClick={()=>setDraft(undefined)}>{t('Cancelar','Cancel')}</button></div>
    </form>:<div className="learning-panel">
      <div className="inline wrap"><button className="btn primary" disabled={!library.ready} onClick={()=>create('memory')}><Brain size={18}/>{t('Criar jogo de memória','Create a memory game')}</button>
        <button className="btn" disabled={!library.ready} onClick={()=>create('quiz')}><Trophy size={18}/>{t('Criar quiz','Create a quiz')}</button></div>
      {library.syncing&&<p role="status">{t('Salvando…','Saving…')}</p>}
      {library.items.map(deck=><article className="learning-entry" key={deck.id}><div><strong>{deck.title}</strong><small>{label(deck.kind)} · {deck.rows.length}</small></div>
        <div className="inline wrap"><button className="btn" onClick={()=>setDraft(deck)}>{t('Editar','Edit')}</button><button className="btn primary" onClick={()=>setPlaying(deck)}>{t('Jogar','Play')}</button></div></article>)}
    </div>}
  </section>;
}
