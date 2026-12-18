import { useState } from 'react';
import { Brain, Gamepad2, Layers3, RotateCcw, Trophy } from 'lucide-react';
import { generalLibrary } from '../server/general-library.mjs';
import type { StudyQuestion } from './study-types';
import { designImage } from './design/design-assets';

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

function QuizGame({ tutorQuestions }: { tutorQuestions: StudyQuestion[] }) {
  const [round, setRound] = useState<StudyQuestion[]>([]);
  const [position, setPosition] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [hits, setHits] = useState(0);
  const question = round[position];
  const done = round.length > 0 && !question;

  function start(questions: StudyQuestion[]) {
    setRound(shuffle(questions).slice(0,5));
    setPosition(0);
    setHits(0);
    setSelected(undefined);
  }

  return <div className="game-panel" id="quiz-game" role="region" aria-labelledby="quiz-game-tab">
    {!question ? <>
      <h3>{done ? 'Rodada concluída' : 'Desafio de conhecimentos'}</h3>
      <p>{done ? `Você acertou ${hits} de ${round.length} questões.` : 'Teste seus conhecimentos em uma rodada curta com perguntas de várias matérias.'}</p>
      <div className="inline wrap">
        <button type="button" className="btn primary" onClick={() => start(libraryQuestions)}>
          {done ? 'Jogar outra rodada' : 'Iniciar rodada'}
        </button>
        {tutorQuestions.length > 0 && <button type="button" className="btn" onClick={() => start(tutorQuestions)}>Jogar com questões do tutor</button>}
      </div>
    </> : <>
      <p className="game-meta">Questão {position+1} de {round.length} · {hits} {hits===1?'acerto':'acertos'}</p>
      <fieldset className="study-question">
        <legend>{question.prompt}</legend>
        {question.options.map((option,index) => <button key={index} type="button" disabled={selected !== undefined}
          className={selected === undefined ? '' : index === question.correct ? 'correct' : index === selected ? 'incorrect' : ''}
          onClick={() => {
            setSelected(index);
            if (index === question.correct) setHits(current => current+1);
          }}>{option}</button>)}
      </fieldset>
      {selected !== undefined && <>
        <p role="status"><strong>{selected === question.correct ? 'Correto!' : 'Resposta correta: ' + question.options[question.correct] + '.'}</strong> {question.feedback}</p>
        <button type="button" className="btn primary" onClick={() => {setPosition(current=>current+1);setSelected(undefined);}}>
          {position+1 === round.length ? 'Ver resultado' : 'Próxima questão'}
        </button>
      </>}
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

export function StudyGames({ tutorQuestions }: { tutorQuestions: StudyQuestion[] }) {
  const [game, setGame] = useState<'quiz'|'memory'>('quiz');
  return <section id="minijogos" className="study-games" tabIndex={-1} aria-labelledby="games-title" data-study-reveal>
    <div className="study-games-heading">
      <span className="studio-icon tutor-icon"><Gamepad2 size={21}/></span><h2 id="games-title">Minijogos</h2>
      <img src={designImage(game==='quiz'?'console.webp':'glove.webp')} key={game} width="180" height="112" loading="lazy" alt=""/>
    </div>
    <div className="study-modes" role="group" aria-label="Escolher minijogo">
      <button id="quiz-game-tab" type="button" aria-controls="quiz-game" aria-pressed={game==='quiz'} onClick={()=>setGame('quiz')}><Trophy size={16}/> Desafio</button>
      <button id="memory-game-tab" type="button" aria-controls="memory-game" aria-pressed={game==='memory'} onClick={()=>setGame('memory')}><Brain size={16}/> Jogo da memória</button>
    </div>
    <div hidden={game!=='quiz'}><QuizGame tutorQuestions={tutorQuestions}/></div>
    <div hidden={game!=='memory'}><MemoryGame/></div>
  </section>;
}
