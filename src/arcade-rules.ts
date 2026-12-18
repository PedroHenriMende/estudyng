export type Mark = 'X' | 'O';
const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

export function winningLine(board: (Mark | null)[]) {
  return lines.find(([a,b,c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
}

export type Side = 'lime' | 'slate';
export type Piece = { side: Side; king: boolean };
export type Board = (Piece | null)[];
type Step = { to:number; captured?:number };
export type Move = { from:number; steps:Step[] };
const diagonals = [[-1,-1],[-1,1],[1,-1],[1,1]];
const locate = (row:number, col:number) => row >= 0 && row < 8 && col >= 0 && col < 8 ? row*8+col : -1;
export const otherSide = (side:Side):Side => side === 'lime' ? 'slate' : 'lime';

export function newCheckersBoard():Board {
  return Array.from({length:64},(_,i) => {
    const row = Math.floor(i/8);
    if ((row+i%8)%2 === 0 || row === 3 || row === 4) return null;
    return {side:row < 3 ? 'slate' : 'lime',king:false};
  });
}

function destinations(board:Board, from:number, piece:Piece, captures:Set<number>, onlyCapture:boolean):Step[] {
  const results:Step[] = [];
  const row = Math.floor(from/8);
  const col = from%8;
  for (const [dr,dc] of diagonals) {
    let captured: number | undefined;
    for (let distance=1; distance <= (piece.king ? 7 : 2); distance++) {
      const to = locate(row+dr*distance,col+dc*distance);
      if (to < 0) break;
      const neighbor = board[to];
      if (neighbor) {
        if (!onlyCapture || captured !== undefined || neighbor.side === piece.side || captures.has(to) || (!piece.king && distance !== 1)) break;
        captured = to;
      } else if (captured !== undefined) {
        results.push({to,captured});
        if (!piece.king) break;
      } else {
        if (!onlyCapture && (piece.king || dr === (piece.side === 'lime' ? -1 : 1))) results.push({to});
        if (!piece.king) break;
      }
    }
  }
  return results;
}

export function checkersMoves(board:Board, side:Side):Move[] {
  const captures:Move[] = [];
  const slides:Move[] = [];
  function collect(from:number, current:number, piece:Piece, position:Board, steps:Step[], taken:Set<number>) {
    const next = destinations(position,current,piece,taken,true);
    if (!next.length && steps.length) captures.push({from,steps});
    for (const step of next) {
      const moved = position.slice();
      moved[current] = null;
      moved[step.to] = piece;
      collect(from,step.to,piece,moved,[...steps,step],new Set([...taken,step.captured!]));
    }
  }
  board.forEach((piece,from) => {
    if (!piece || piece.side !== side) return;
    collect(from,from,piece,board,[],new Set());
    slides.push(...destinations(board,from,piece,new Set(),false).map(step=>({from,steps:[step]})));
  });
  if (!captures.length) return slides;
  const longest = Math.max(...captures.map(move=>move.steps.length));
  return captures.filter(move=>move.steps.length===longest);
}

export function playCheckersStep(board:Board, from:number, step:Step, finished:boolean):Board {
  const piece = board[from]!;
  const next = board.slice();
  next[from] = null;
  if (step.captured !== undefined) next[step.captured] = null;
  const promotionRow = piece.side === 'lime' ? 0 : 7;
  next[step.to] = finished && Math.floor(step.to/8) === promotionRow ? {...piece,king:true} : piece;
  return next;
}

export const snakeSize = 15;
export type Point = readonly [number,number];
export type Snake = { body:Point[]; food:Point|null; direction:Point; score:number; result?:'lost'|'won' };
const samePoint = (a:Point,b:Point) => a[0]===b[0] && a[1]===b[1];

export function newSnake():Snake {
  return {body:[[5,7],[4,7],[3,7]], food:[10,7], direction:[1,0], score:0};
}

export function moveSnake(state:Snake, turn:Point, random=Math.random):Snake {
  if (state.result) return state;
  const direction = turn[0]===-state.direction[0] && turn[1]===-state.direction[1] ? state.direction : turn;
  const head:Point = [state.body[0][0]+direction[0],state.body[0][1]+direction[1]];
  const eats = state.food !== null && samePoint(state.food,head);
  const body = eats ? state.body : state.body.slice(0,-1);
  if (head.some(axis=>axis<0||axis>=snakeSize) || body.some(point=>samePoint(head,point))) return {...state,result:'lost'};
  const next = [head,...body];
  if (!eats) return {...state,body:next,direction};
  const free:Point[] = [];
  for(let y=0;y<snakeSize;y++) for(let x=0;x<snakeSize;x++) {
    const point:Point = [x,y];
    if (!next.some(cell=>samePoint(cell,point))) free.push(point);
  }
  return {body:next,direction,food:free[Math.floor(random()*free.length)]??null,score:state.score+1,
    ...(free.length ? {} : {result:'won'})};
}

export function compareCode(secret:string, guess:string) {
  return { exact:[...guess].filter((digit,index)=>secret[index]===digit).length,
    misplaced:[...guess].filter((digit,index)=>secret[index]!==digit&&secret.includes(digit)).length };
}
