import test from 'node:test';
import assert from 'node:assert/strict';
import { checkersMoves, compareCode, moveSnake, newCheckersBoard, newSnake, playCheckersStep, winningLine } from '../src/arcade-rules.ts';

test('jogo da velha só aponta linhas completas',()=>{
    assert.equal(winningLine(Array(9).fill(null)),undefined);
    assert.deepEqual(winningLine(['X','O',null,'X','O',null,'X',null,null]),[0,3,6]);
    assert.equal(winningLine(['X','O','X','X','O','O','O','X','X']),undefined);
});

test('damas prioriza captura máxima, encadeia capturas e promove no fim do turno',()=>{
    const board=Array(64).fill(null);
    const man={side:'lime',king:false};
    board[42]=man;
    board[35]=board[21]=board[33]={side:'slate',king:false};
    const [move]=checkersMoves(board,'lime');
    assert.deepEqual(checkersMoves(board,'lime'),[{from:42,steps:[{to:28,captured:35},{to:14,captured:21}]}]);
    const next=playCheckersStep(playCheckersStep(board,42,move.steps[0],false),28,move.steps[1],true);
    assert.equal(next[35],null);
    assert.equal(next[21],null);
    assert.equal(next[14],man);
    assert.deepEqual(playCheckersStep(next,14,{to:7},true)[7],{side:'lime',king:true});
    assert.equal(newCheckersBoard().filter(piece=>piece?.side==='slate').length,12);
});

test('damas permite captura para trás e dama percorre a diagonal',()=>{
    const board=Array(64).fill(null);
    board[28]={side:'lime',king:false};
    board[37]={side:'slate',king:false};
    assert.deepEqual(checkersMoves(board,'lime'),[{from:28,steps:[{to:46,captured:37}]}]);
    board[28]={side:'lime',king:true};
    assert.deepEqual(checkersMoves(board,'lime').map(move=>move.steps[0].to),[46,55]);
});

test('cobrinha impede marcha inversa, cresce e permite alcançar a cauda que sai',()=>{
    const initial=newSnake();
    assert.deepEqual(moveSnake(initial,[-1,0]).body[0],[6,7]);
    const ate=moveSnake({...initial,food:[6,7]},[1,0],()=>0);
    assert.equal(ate.score,1);
    assert.equal(ate.body.length,4);
    assert.equal(moveSnake({...initial,body:[[0,0],[1,0]],direction:[-1,0]},[-1,0]).result,'lost');
    const loop={...initial,body:[[1,1],[1,2],[0,2],[0,1]],direction:[0,-1]};
    assert.deepEqual(moveSnake(loop,[-1,0]).body[0],[0,1]);
    assert.equal(moveSnake({...loop,body:[...loop.body,[0,0]]},[-1,0]).result,'lost');
});

test('código secreto distingue posições corretas e trocadas',()=>{
    assert.deepEqual(compareCode('0357','0758'),{exact:2,misplaced:1});
    assert.deepEqual(compareCode('0357','0357'),{exact:4,misplaced:0});
});
