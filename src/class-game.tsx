import { useEffect, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { api } from './state';
import './class-game.css';

type Game={title:string;questions:{prompt:string;options:string[]}[]};
type Result={correct:number;feedback:string;passed:boolean};

export function ClassGame({code}:{code:string}) {
  const [game,setGame]=useState<Game>(),[answers,setAnswers]=useState<number[]>([]);
  const [results,setResults]=useState<Result[]>(),[error,setError]=useState('');
  const [choice,setChoice]=useState<number>(),[busy,setBusy]=useState(false);
  const [started,setStarted]=useState(false);

  useEffect(()=>{
    const controller=new AbortController();
    document.title='Jogo da turma · Estudyng';
    api<Game>('class-game/'+code,undefined,controller.signal).then(setGame).catch(reason=>{
      if (!controller.signal.aborted) setError(reason.message);
    });
    return ()=>controller.abort();
  },[code]);

  async function advance() {
    if (!game || choice===undefined || busy) return;
    const next=[...answers,choice];
    setError('');
    if (next.length===game.questions.length) {
      setBusy(true);
      try { setResults((await api<{results:Result[]}>('class-game/'+code,{answers:next})).results); }
      catch (reason) { setError(reason instanceof Error?reason.message:'Tente enviar novamente.'); }
      finally { setBusy(false); }
      return;
    }
    setAnswers(next);setChoice(undefined);
  }

  const question=game?.questions[answers.length];
  return <main className="class-game">
    <section className="class-game-card">
      <a className="class-game-brand" href="#/entrar"><Gamepad2 size={20}/> estudyng.</a>
      <h1>{game?.title??'Jogo da turma'}</h1>
      {error&&<p role="alert">{error}</p>}
      {!game&&!error&&<p role="status">Carregando o jogo…</p>}
      {game&&!started&&<><p>{game.questions.length} perguntas de múltipla escolha.</p><button className="btn primary" onClick={()=>setStarted(true)}>Começar jogo</button></>}
      {game&&results&&<><h2>Você acertou {results.filter(result=>result.passed).length} de {results.length}</h2>
        <ol className="class-game-results">{results.map((result,i)=><li key={i}><strong>{game.questions[i].prompt}</strong>
          <p>{result.passed?'Acertou! ':`Resposta correta: ${game.questions[i].options[result.correct]}. `}{result.feedback}</p></li>)}</ol>
        <button className="btn" onClick={()=>{setAnswers([]);setChoice(undefined);setResults(undefined);}}>Jogar novamente</button></>}
      {game&&started&&!results&&question&&<form onSubmit={event=>{event.preventDefault();void advance();}}>
        <p aria-live="polite">Pergunta {answers.length+1} de {game.questions.length}</p>
        <fieldset className="class-game-options" disabled={busy}><legend>{question.prompt}</legend>
          {question.options.map((option,i)=><label key={i}><input type="radio" name="option" checked={choice===i} onChange={()=>setChoice(i)}/>{option}</label>)}
        </fieldset>
        <button type="submit" className="btn primary" disabled={choice===undefined||busy}>{busy?'Corrigindo…':answers.length+1===game.questions.length?'Ver resultado':'Próxima pergunta'}</button>
      </form>}
    </section>
  </main>;
}
