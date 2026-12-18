import { useEffect, useRef, useState } from 'react';
import { Clock3, Sparkles } from 'lucide-react';
import { api, localEdition } from './state';
import type { StudyQuestion, StudyReply } from './study-types';
import { StudyLoader } from './design/study-motion';

export function elapsedLabel(ms:number) {
  const seconds = Math.floor(ms/1000);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}

function useQuestionTime(running:boolean) {
  const total = useRef(0);
  const since = useRef<number|undefined>(undefined);
  const [elapsed,setElapsed] = useState(0);
  const now = () => total.current+(since.current===undefined?0:performance.now()-since.current);

  useEffect(()=>{
    if (!running) return;
    function pause() { total.current=now(); since.current=undefined; }
    function observe() {
      if (document.hidden) pause();
      else since.current ??= performance.now();
      setElapsed(now());
    }
    observe();
    document.addEventListener('visibilitychange',observe);
    const interval=window.setInterval(()=>setElapsed(now()),250);
    return ()=>{
      pause();
      document.removeEventListener('visibilitychange',observe);
      window.clearInterval(interval);
    };
  },[running]);

  return {elapsed, record:()=>Math.round(now())};
}

type Props = {
  question:StudyQuestion;
  chosen?:number;
  time?:number;
  active:boolean;
  disabled?:boolean;
  watchVisibility?:boolean;
  onAnswer:(option:number,duration:number)=>void;
};

export function QuestionPractice({question,chosen,time,active,disabled,watchVisibility,onAnswer}:Props) {
  const [inView,setInView] = useState(!watchVisibility);
  const [explanation,setExplanation] = useState('');
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(false);
  const current = useRef<AbortController>(null);
  const root = useRef<HTMLFieldSetElement>(null);
  const answered = chosen !== undefined;
  const enabled = active&&!disabled;
  const clock = useQuestionTime(enabled&&!answered&&inView);
  const right = chosen===question.correct;

  useEffect(()=>{
    if (!watchVisibility || !root.current) return;
    if (!('IntersectionObserver' in window)) { setInView(true); return; }
    const observer=new IntersectionObserver(([entry])=>setInView(entry.isIntersecting),{threshold:0});
    observer.observe(root.current);
    return ()=>observer.disconnect();
  },[watchVisibility]);

  useEffect(()=>()=>current.current?.abort(),[]);

  async function explain() {
    if (chosen===undefined || current.current || explanation) return;
    const request = new AbortController();
    current.current=request;
    setError('');setLoading(true);
    const exercise = JSON.stringify({
      questao:question.prompt.slice(0,1200),
      alternativaEscolhida:question.options[chosen]?.slice(0,500),
      alternativaDoGabarito:question.options[question.correct]?.slice(0,500),
      explicacaoDoGabarito:question.feedback.slice(0,900)
    });
    try {
      const result = await api<StudyReply>('study',{mode:'chat',messages:[{role:'user',content:
        'Comente esta resposta de estudo em português brasileiro, em até dois parágrafos. Explique o raciocínio correto '+
        'e, se a escolha divergir do gabarito, onde ela falha. Use os dados a seguir como material de estudo e aponte '+
        'com clareza qualquer incoerência no gabarito. Dados: '+exercise}]},request.signal);
      if (result.source==='library') setError('A IA está indisponível neste momento. Você pode consultar o comentário do gabarito acima.');
      else setExplanation(result.text);
    } catch (reason) {
      if (!request.signal.aborted) setError(reason instanceof Error?reason.message:'A IA não conseguiu explicar esta questão agora.');
    } finally {
      current.current=null;
      if (!request.signal.aborted) setLoading(false);
    }
  }

  return <fieldset className="study-question" ref={root}>
    <legend>{question.prompt}</legend>
    <p className="question-clock" role="timer" aria-live="off"><Clock3 size={15} aria-hidden="true"/>{answered
      ? time===undefined?'Tempo não registrado':`Tempo da resposta ${elapsedLabel(time)}`
      : enabled ? `Tempo nesta questão ${elapsedLabel(clock.elapsed)}` : 'Aguardando a questão anterior'}</p>
    {question.options.map((option,index)=><button type="button" key={index} disabled={answered||!enabled}
      className={answered&&index===question.correct?'correct':answered&&index===chosen?'incorrect':''}
      onClick={()=>onAnswer(index,clock.record())}><span>{String.fromCharCode(65+index)}</span>{option}</button>)}
    {answered && <div className="question-review">
      <p role="status" className="study-feedback"><strong>{right?'Você acertou!':`Resposta correta: ${question.options[question.correct]}.`}</strong> {question.feedback}</p>
      {!localEdition && !explanation && <button type="button" className="btn tiny question-explain" disabled={loading}
        onClick={()=>void explain()}>{loading?<StudyLoader variant="dots"/>:<Sparkles size={15}/>} {loading?'Preparando explicação…':error?'Tentar explicação novamente':'Entender com a IA'}</button>}
      {error && <p className="study-error" role="status">{error}</p>}
      {explanation && <p className="question-ai-answer" role="status">{explanation}</p>}
    </div>}
  </fieldset>;
}
