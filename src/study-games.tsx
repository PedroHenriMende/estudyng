import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Binary, Brain, CircleDot, Crown, Gamepad2, Grid3X3, Layers3, Map, RotateCcw, Trophy } from 'lucide-react';
import { generalLibrary } from '../server/general-library.mjs';
import type { StudyQuestion } from './study-types';
import { Checkers, CodeGame, SnakeGame, TicTacToe } from './arcade-games';
import { Expedition } from './expedition';
import { elapsedLabel, QuestionPractice } from './question-practice';
import './design/portable-arcade.css';

const pairs = [
  ['Matemática', 'Área de um retângulo', 'Base × altura'],
  ['Ciências', 'Fotossíntese', 'Uso da luz para produzir açúcares'],
  ['Geografia', 'Linha do Equador', 'Latitude 0°'],
  ['Português', 'Sinônimo', 'Palavra de sentido semelhante']
];

function shuffle<T>(items: T[]) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

const libraryQuestions: StudyQuestion[] = generalLibrary.flatMap(topic =>
  topic.questions.map(([prompt, options, correct, feedback]): StudyQuestion => ({prompt, options, correct, feedback}))
);

function QuizGame({ tutorQuestions, active }: { tutorQuestions: StudyQuestion[]; active:boolean }) {
  const [round, setRound] = useState<StudyQuestion[]>([]);
  const [position, setPosition] = useState(0);
  const [answers,setAnswers] = useState<{option:number;duration:number}[]>([]);
  const [roundId,setRoundId] = useState(0);
  const question = round[position];
  const answer = answers[position];
  const hits = answers.filter((item,index)=>item.option===round[index].correct).length;
  const done = round.length > 0 && !question;

  function start(questions: StudyQuestion[]) {
    setRound(shuffle(questions.filter(item=>item.options.length>1 && item.correct>=0 && item.correct<item.options.length)).slice(0,5));
    setPosition(0);
    setAnswers([]);
    setRoundId(id=>id+1);
  }

  return <div className="game-panel" id="quiz-game" role="region" aria-labelledby="quiz-game-tab">
    {!question ? <>
      <h3>{done ? 'Rodada concluída' : 'Desafio de conhecimentos'}</h3>
      <p>{done ? `Você acertou ${hits} de ${round.length} questões.` : 'Teste seus conhecimentos em uma rodada curta com perguntas de várias matérias.'}</p>
      {done && <ol className="quiz-times" aria-label="Tempos da rodada">{answers.map((item,index)=><li key={index}>
        <b>{elapsedLabel(item.duration)}</b><span>{round[index].prompt}</span></li>)}</ol>}
      <div className="inline wrap">
        <button type="button" className="btn primary" onClick={() => start(libraryQuestions)}>
          {done ? 'Jogar outra rodada' : 'Iniciar rodada'}
        </button>
        {tutorQuestions.length > 0 && <button type="button" className="btn" onClick={() => start(tutorQuestions)}>Jogar com questões do tutor</button>}
      </div>
    </> : <>
      <p className="game-meta">Questão {position+1} de {round.length} · {hits} {hits===1?'acerto':'acertos'}</p>
      <QuestionPractice key={`${roundId}-${position}`} question={question} chosen={answer?.option} time={answer?.duration}
        active={active} watchVisibility onAnswer={(option,duration)=>setAnswers(previous=>previous[position]?previous:[...previous,{option,duration}])}/>
      {answer && <button type="button" className="btn primary" onClick={() => setPosition(current=>current+1)}>
          {position+1 === round.length ? 'Ver resultado' : 'Próxima questão'}
        </button>}
    </>}
  </div>;
}

function MemoryGame() {
  const newBoard = () => shuffle(pairs.flatMap(([subject,concept,definition], pair) => [
    {id:pair*2,pair,subject,label:concept},{id:pair*2+1,pair,subject,label:definition}
  ]));
  const [cards, setCards] = useState(newBoard);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const mismatch = open.length === 2;
  const done = matched.length === pairs.length;

  function reveal(card: typeof cards[number]) {
    if (open.length === 0) {
      setOpen([card.id]);
      return;
    }
    setAttempts(current=>current+1);
    if (cards.find(item=>item.id===open[0])?.pair === card.pair) {
      setMatched(previous=>[...previous,card.pair]);
      setOpen([]);
    } else setOpen([open[0],card.id]);
  }

  return <div className="game-panel" id="memory-game" role="region" aria-labelledby="memory-game-tab">
    <h3>Memória de conceitos</h3>
    <p>Vire duas cartas e encontre cada conceito com sua definição.</p>
    <div className="memory-board">
      {cards.map((card,index) => {
        const complete = matched.includes(card.pair);
        const visible = complete || open.includes(card.id);
        return <button key={card.id} type="button" className={'memory-card' + (complete ? ' matched' : visible ? ' revealed' : '')}
          aria-label={visible ? card.label : 'Virar carta ' + (index+1)}
          disabled={complete || visible || mismatch} onClick={() => reveal(card)}>
          {visible ? <><small>{card.subject}</small><strong>{card.label}</strong></> : <Layers3 size={23} aria-hidden="true"/>}
        </button>;
      })}
    </div>
    <p role="status">{done ? 'Você encontrou todos os pares!' : mismatch ? 'As cartas formam pares diferentes.' : `${matched.length} de ${pairs.length} pares`} · {attempts} {attempts===1?'tentativa':'tentativas'}</p>
    <div className="inline wrap">
      {mismatch && <button type="button" className="btn primary" onClick={() => setOpen([])}>Continuar</button>}
      <button type="button" className="btn" onClick={() => {setCards(newBoard());setOpen([]);setMatched([]);setAttempts(0);}}><RotateCcw size={15}/> Recomeçar</button>
    </div>
  </div>;
}

const games = [
  {id:'expedition', label:'Expedição', icon:Map, detail:'Explore setores e decifre os terminais.',tint:'#b7ef83'},
  {id:'snake', label:'Cobrinha', icon:CircleDot, detail:'Cresça sem esbarrar no próprio corpo.',tint:'#afd977'},
  {id:'quiz', label:'Desafio', icon:Trophy, detail:'Jogue uma rodada de perguntas cronometradas.',tint:'#eedd90'},
  {id:'memory', label:'Memória', icon:Brain, detail:'Encontre os pares de conceitos.',tint:'#b7dbd1'},
  {id:'tic', label:'Jogo da velha', icon:Grid3X3, detail:'Convide alguém para jogar com você.',tint:'#d1d0fa'},
  {id:'checkers', label:'Damas', icon:Crown, detail:'Dispute o tabuleiro com outra pessoa.',tint:'#f5c58f'},
  {id:'code', label:'Código secreto', icon:Binary, detail:'Descubra o código antes que acabem as tentativas.',tint:'#f2bdcf'}
] as const;

export function StudyGames({ tutorQuestions, visible }: { tutorQuestions: StudyQuestion[];visible:boolean }) {
  const [game,setGame]=useState<typeof games[number]>();
  const [highlight,setHighlight]=useState(0);
  const [boot,setBoot]=useState(true);
  const [launch,setLaunch]=useState<typeof games[number]>();
  const screen=useRef<HTMLDivElement>(null);
  const menu=useRef<HTMLDivElement>(null);
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(()=>{
    if(!visible){setBoot(true);setGame(undefined);setLaunch(undefined);return;}
    if(reduced()){setBoot(false);return;}
    const timer=window.setTimeout(()=>setBoot(false),940);
    return()=>window.clearTimeout(timer);
  },[visible]);

  useEffect(()=>{
    if(!launch)return;
    const timer=window.setTimeout(()=>{setGame(launch);setLaunch(undefined);},reduced()?0:280);
    return()=>window.clearTimeout(timer);
  },[launch]);

  useEffect(()=>{if(game)screen.current?.focus({preventScroll:true});},[game]);

  function open(index:number) {setHighlight(index);setLaunch(games[index]);}
  function back() {
    setGame(undefined);setLaunch(undefined);
    requestAnimationFrame(()=>menu.current?.querySelectorAll('button')[highlight]?.focus({preventScroll:true}));
  }

  return <section id="minijogos" className="portable-arcade" data-boot={boot} aria-labelledby="games-title">
    <header className="portable-header"><a className="portable-back" href="#/dashboard"><ArrowLeft size={17}/> Voltar aos estudos</a><h1 id="games-title">Jogos</h1></header>
    <div className="portable-scene">
      <div className="portable-console">
        <div className="portable-top"><span>estudyng.</span><span className="portable-led" aria-hidden="true"/></div>
        <div className="portable-bezel"><div className="portable-screen" ref={screen} tabIndex={-1}>
          {boot&&<div className="portable-boot" role="status"><Gamepad2 size={40}/><b>Ligando o portátil…</b><i/></div>}
          {launch&&<div className="portable-boot portable-launch" role="status"><launch.icon size={35}/><b>Abrindo {launch.label}…</b></div>}
          <div className="portable-picker" hidden={boot||Boolean(game)||Boolean(launch)} ref={menu}
            onKeyDown={event=>{
              const delta=event.key==='ArrowRight'||event.key==='ArrowDown'?1:event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:0;
              if(!delta)return;
              event.preventDefault();const next=(highlight+games.length+delta)%games.length;setHighlight(next);
              menu.current?.querySelectorAll('button')[next]?.focus();
            }}>
            <h2>Escolha um jogo</h2>
            <div className="portable-library" role="group" aria-label="Escolher minijogo">
              {games.map((item,index)=><button key={item.id} type="button" id={item.id+'-game-tab'} aria-controls={item.id+'-game'}
                data-selected={highlight===index} onFocus={()=>setHighlight(index)} onClick={()=>open(index)}>
                <span className="portable-icon" style={{color:item.tint}}><item.icon size={23}/></span><span>{item.label}</span>
              </button>)}
            </div>
            <p className="portable-description">{games[highlight].detail}</p>
          </div>
          <div className="portable-playing" hidden={!game||boot||Boolean(launch)}>
            <div className="portable-playing-header"><button type="button" className="btn" onClick={back}><ArrowLeft size={15}/> Catálogo</button><strong>{game?.label}</strong></div>
            <div hidden={game?.id!=='quiz'}><QuizGame tutorQuestions={tutorQuestions} active={visible&&game?.id==='quiz'}/></div>
            <div hidden={game?.id!=='memory'}><MemoryGame/></div>
            <div hidden={game?.id!=='tic'}><TicTacToe/></div>
            <div hidden={game?.id!=='checkers'}><Checkers/></div>
            <div hidden={game?.id!=='snake'}><SnakeGame active={visible&&game?.id==='snake'}/></div>
            <div hidden={game?.id!=='code'}><CodeGame/></div>
            <div hidden={game?.id!=='expedition'} id="expedition-game" role="region" aria-labelledby="expedition-game-tab"><Expedition/></div>
          </div>
        </div></div>
        <div className="portable-controls">
          <div className="portable-dpad"><button aria-label="Jogo anterior" type="button" disabled={boot||Boolean(game)||Boolean(launch)} onClick={()=>setHighlight((highlight+games.length-1)%games.length)}><ArrowLeft size={17}/></button>
            <button aria-label="Próximo jogo" type="button" disabled={boot||Boolean(game)||Boolean(launch)} onClick={()=>setHighlight((highlight+1)%games.length)}><ArrowRight size={17}/></button></div>
          <span className="portable-speaker" aria-hidden="true"/>
          <div className="portable-buttons"><button type="button" aria-label="Voltar ao catálogo" disabled={!game} onClick={back}>B</button>
            <button type="button" aria-label="Abrir jogo selecionado" disabled={boot||Boolean(game)||Boolean(launch)} onClick={()=>open(highlight)}>A</button></div>
        </div>
      </div>
    </div>
  </section>;
}
