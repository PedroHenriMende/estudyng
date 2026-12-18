import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crown, RotateCcw } from 'lucide-react';
import type { FormEvent } from 'react';
import { checkersMoves, compareCode, moveSnake, newCheckersBoard, newSnake, otherSide, playCheckersStep, snakeSize, winningLine } from './arcade-rules';
import type { Mark, Move, Point, Side } from './arcade-rules';

function Restart({onClick}: {onClick:()=>void}) {
  return <button type="button" className="btn" onClick={onClick}><RotateCcw size={15}/> Recomeçar</button>;
}

export function TicTacToe() {
  const [board, setBoard] = useState<(Mark|null)[]>(()=>Array(9).fill(null));
  const turn = board.filter(Boolean).length%2 === 0 ? 'X' : 'O';
  const win = winningLine(board);
  const done = Boolean(win || board.every(Boolean));
  return <div className="game-panel" id="tic-game" role="region" aria-labelledby="tic-game-tab">
    <h3>Jogo da velha</h3>
    <p>Duas pessoas se alternam. Complete uma linha, coluna ou diagonal.</p>
    <p role="status">{win ? `${board[win[0]]} venceu!` : done ? 'Empate!' : `Vez de ${turn}`}</p>
    <div className="tic-board" role="group" aria-label="Tabuleiro de jogo da velha">
      {board.map((mark,index)=><button key={index} type="button" aria-label={`Casa ${index+1}${mark ? ', '+mark : ', vazia'}`}
        className={win?.includes(index)?'winner':''} disabled={done||Boolean(mark)} onClick={()=>setBoard(previous=>{
          if (previous[index] || winningLine(previous)) return previous;
          return previous.map((cell,i)=>i===index?(previous.filter(Boolean).length%2===0?'X':'O'):cell);
        })}>{mark}</button>)}
    </div>
    <Restart onClick={()=>setBoard(Array(9).fill(null))}/>
  </div>;
}

const sideName = {lime:'Verde',slate:'Cinza'};
const squareName = (i:number) => `${'abcdefgh'[i%8]}${8-Math.floor(i/8)}`;

export function Checkers() {
  const [board,setBoard] = useState(newCheckersBoard);
  const [side,setSide] = useState<Side>('lime');
  const [selected,setSelected] = useState<number>();
  const [chain,setChain] = useState<Move[]>();
  const [quiet,setQuiet] = useState(0);
  const legal = useMemo(()=>checkersMoves(board,side),[board,side]);
  const moves = chain ?? legal;
  const capture = moves[0]?.steps[0].captured !== undefined;
  const winner = !chain && !legal.length ? otherSide(side) : undefined;
  const draw = quiet >= 80 && !winner;
  const targets = moves.filter(move=>move.from===selected);

  function play(index:number) {
    if (!chain && moves.some(move=>move.from===index)) { setSelected(index); return; }
    if (selected === undefined) return;
    const matching = targets.filter(move=>move.steps[0].to===index);
    if (!matching.length) return;
    const [step,...rest] = matching[0].steps;
    const next = playCheckersStep(board,selected,step,!rest.length);
    setBoard(next);
    setSelected(rest.length ? index : undefined);
    setChain(rest.length ? matching.map(move=>({from:index,steps:move.steps.slice(1)})) : undefined);
    if (!rest.length) {
      setQuiet(capture || next[index]?.king!==board[selected]?.king ? 0 : quiet+1);
      setSide(otherSide(side));
    }
  }

  return <div className="game-panel" id="checkers-game" role="region" aria-labelledby="checkers-game-tab">
    <h3>Damas</h3>
    <p>Para duas pessoas. Faça a sequência que captura mais peças. A dama percorre a diagonal.</p>
    <p role="status">{winner ? `${sideName[winner]} venceu!` : draw ? 'Empate por falta de progresso.' : chain ? 'Continue a captura com a mesma peça.' : `${sideName[side]} joga${capture?' · captura obrigatória':''}`}</p>
    <div className="checkers-board" role="group" aria-label="Tabuleiro de damas">
      {board.map((piece,index)=>{
        const dark = (Math.floor(index/8)+index%8)%2===1;
        const target = targets.some(move=>move.steps[0].to===index);
        const playable = moves.some(move=>move.from===index);
        const label = squareName(index)+(piece ? `, ${piece.king?'dama':'peça'} ${sideName[piece.side].toLowerCase()}` : target ? ', destino disponível' : ', vazia');
        return <button key={index} type="button" aria-label={label} aria-pressed={index===selected||undefined}
          className={`${dark?'dark-square':''} ${target?'target-square':''}`}
          disabled={!dark||Boolean(winner)||draw||!(target||playable)} onClick={()=>play(index)}>
          {piece && <span className={'checker '+piece.side}>{piece.king&&<Crown size={17} aria-hidden="true"/>}</span>}
        </button>;
      })}
    </div>
    <Restart onClick={()=>{setBoard(newCheckersBoard());setSide('lime');setSelected(undefined);setChain(undefined);setQuiet(0);}}/>
  </div>;
}

const controls = [
  {key:'ArrowUp', label:'Cima', icon:ArrowUp, dir:[0,-1]},
  {key:'ArrowLeft', label:'Esquerda', icon:ArrowLeft, dir:[-1,0]},
  {key:'ArrowDown', label:'Baixo', icon:ArrowDown, dir:[0,1]},
  {key:'ArrowRight', label:'Direita', icon:ArrowRight, dir:[1,0]}
] as const;

export function SnakeGame({active}:{active:boolean}) {
  const [state,setState] = useState(newSnake);
  const [running,setRunning] = useState(false);
  const direction = useRef<Point>([1,0]);
  const controlsRef = useRef<HTMLDivElement>(null);

  useEffect(()=>{
    function pauseWhenHidden() { if (document.hidden) setRunning(false); }
    document.addEventListener('visibilitychange',pauseWhenHidden);
    return ()=>document.removeEventListener('visibilitychange',pauseWhenHidden);
  },[]);

  useEffect(()=>{ if (!active) setRunning(false); },[active]);

  useEffect(()=>{
    if (!active || !running || state.result) return;
    const timer = window.setInterval(()=>setState(previous=>moveSnake(previous,direction.current)),Math.max(85,190-state.score*7));
    return ()=>window.clearInterval(timer);
  },[active,running,state.result,state.score]);

  function toggle() {
    if (state.result) { setState(newSnake()); direction.current=[1,0]; }
    if (!running || state.result) controlsRef.current?.focus({preventScroll:true});
    setRunning(state.result ? true : !running);
  }

  return <div className="game-panel" id="snake-game" role="region" aria-labelledby="snake-game-tab">
    <h3>Cobrinha</h3>
    <p>Use as setas do teclado ou os botões. Coma os pontos verdes e evite as paredes e o próprio corpo.</p>
    <p role="status">{state.result === 'lost' ? 'Fim de jogo.' : state.result === 'won' ? 'Tabuleiro completo!' : running ? 'Em jogo.' : 'Pausado.'} Pontos: {state.score}</p>
    <div className="snake-area" ref={controlsRef} tabIndex={0} role="group" aria-label="Controles da cobrinha"
      onKeyDown={event=>{
        const command = controls.find(control=>control.key===event.key);
        if (command) { event.preventDefault(); direction.current=command.dir; }
        if (event.key==='Escape') setRunning(false);
      }}>
      <div className="snake-board" aria-hidden="true" style={{gridTemplateColumns:`repeat(${snakeSize},1fr)`}}>
        {Array.from({length:snakeSize*snakeSize},(_,index)=>{
          const x = index%snakeSize;
          const y = Math.floor(index/snakeSize);
          const body = state.body.findIndex(([bx,by])=>bx===x&&by===y);
          return <i key={index} className={body===0?'head':body>0?'body':state.food?.[0]===x&&state.food[1]===y?'food':undefined}/>;
        })}
      </div>
      <div className="snake-controls">{controls.map(({key,label,icon:Icon,dir})=><button key={key} type="button" className="btn" aria-label={'Mover para '+label.toLowerCase()} onClick={()=>{direction.current=dir;}}><Icon size={20}/></button>)}</div>
    </div>
    <button type="button" className="btn primary" onClick={toggle}>{state.result?'Jogar novamente':running?'Pausar':'Jogar'}</button>
  </div>;
}

function randomCode() {
  const digits = Array.from({length:10},(_,i)=>i);
  return Array.from({length:4},()=>digits.splice(Math.floor(Math.random()*digits.length),1)[0]).join('');
}

export function CodeGame() {
  const [secret,setSecret] = useState(randomCode);
  const [guess,setGuess] = useState('');
  const [attempts,setAttempts] = useState<string[]>([]);
  const won = attempts.at(-1)===secret;
  const done = won||attempts.length>=8;
  const valid = /^\d{4}$/.test(guess)&&new Set(guess).size===4;

  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid||done) return;
    setAttempts(previous=>[...previous,guess]);
    setGuess('');
  }

  return <div className="game-panel" id="code-game" role="region" aria-labelledby="code-game-tab">
    <h3>Código secreto</h3>
    <p>Descubra quatro dígitos diferentes em até oito tentativas. Cada pista indica os dígitos certos no lugar certo e no lugar errado.</p>
    <form className="inline wrap code-guess" onSubmit={submit}>
      <input aria-label="Palpite de quatro dígitos" value={guess} inputMode="numeric" maxLength={4} autoComplete="off"
        disabled={done} onChange={event=>setGuess(event.target.value.replace(/\D/g,''))}/>
      <button className="btn primary" type="submit" disabled={!valid||done}>Testar palpite</button>
    </form>
    <ol className="code-attempts" aria-live="polite">{attempts.map((attempt,index)=>{
      const clue=compareCode(secret,attempt);
      return <li key={index}><strong>{attempt}</strong> · No lugar certo: {clue.exact} · No lugar errado: {clue.misplaced}</li>;
    })}</ol>
    {done && <p role="status">{won?`Código descoberto em ${attempts.length} tentativa(s)!`:`O código era ${secret}.`}</p>}
    <Restart onClick={()=>{setSecret(randomCode());setGuess('');setAttempts([]);}}/>
  </div>;
}
