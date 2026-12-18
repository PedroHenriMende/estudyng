import { useState } from 'react';
import { Binary, Brain, CircleDot, Crown, Gamepad2, Grid3X3, Layers3, Map, RotateCcw, Trophy } from 'lucide-react';
import { generalLibrary } from '../server/general-library.mjs';
import type { StudyQuestion } from './study-types';
import { designImage } from './design/design-assets';
import { useHeroPointer } from './design/study-motion';
import { Checkers, CodeGame, SnakeGame, TicTacToe } from './arcade-games';
import { elapsedLabel, QuestionPractice } from './question-practice';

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
  {id:'quiz', label:'Desafio', icon:Trophy, artwork:'console.webp'},
  {id:'memory', label:'Memória', icon:Brain, artwork:'glove.webp'},
  {id:'tic', label:'Jogo da velha', icon:Grid3X3, artwork:'gadget-04.webp'},
  {id:'checkers', label:'Damas', icon:Crown, artwork:'gadget-06.webp'},
  {id:'snake', label:'Cobrinha', icon:CircleDot, artwork:'gadget-02.webp'},
  {id:'code', label:'Código secreto', icon:Binary, artwork:'reel.webp'},
  {id:'expedition', label:'Expedição', icon:Map, artwork:'head.webp'}
] as const;

export function StudyGames({ tutorQuestions, visible }: { tutorQuestions: StudyQuestion[];visible:boolean }) {
  const [game, setGame] = useState<typeof games[number]>(games[0]);
  const stage=useHeroPointer<HTMLDivElement>();
  return <section id="minijogos" className="study-games" tabIndex={-1} aria-labelledby="games-title" data-study-reveal>
    <div className="study-games-heading arcade-stage" ref={stage} data-hero-motion>
      <div className="arcade-stage-copy"><span className="studio-icon tutor-icon"><Gamepad2 size={21}/></span><h2 id="games-title">Minijogos</h2>
        <p>{game.label}</p></div>
      <img src={designImage(game.artwork)} key={game.id} width="230" height="152" loading="lazy" alt=""/>
    </div>
    <div className="arcade-menu" role="group" aria-label="Escolher minijogo">
      {games.map(item=><button key={item.id} id={item.id+'-game-tab'} type="button" aria-controls={item.id+'-game'}
        aria-pressed={game.id===item.id} onClick={()=>setGame(item)}><item.icon size={18}/><span>{item.label}</span></button>)}
    </div>
    <div hidden={game.id!=='quiz'}><QuizGame tutorQuestions={tutorQuestions} active={visible&&game.id==='quiz'}/></div>
    <div hidden={game.id!=='memory'}><MemoryGame/></div>
    <div hidden={game.id!=='tic'}><TicTacToe/></div>
    <div hidden={game.id!=='checkers'}><Checkers/></div>
    <div hidden={game.id!=='snake'}><SnakeGame active={visible&&game.id==='snake'}/></div>
    <div hidden={game.id!=='code'}><CodeGame/></div>
    <div hidden={game.id!=='expedition'} id="expedition-game" role="region" aria-labelledby="expedition-game-tab"><div className="game-panel arcade-upcoming">
      <h3>Expedição do Conhecimento</h3>
      <p>Em planejamento. Uma aventura por capítulos com enigmas de diferentes matérias, missões de revisão e progresso salvo na conta.</p>
    </div></div>
  </section>;
}
