import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { MessageCircle, Plus, Send } from 'lucide-react';
import { api, useStored } from './state';
import type { StudyReply, StudySession } from './study-types';
import { useStudyWorkspace } from './study-workspace';

export function TeacherTutor() {
  const history=useStudyWorkspace<StudySession>('sessions','estudyng.sessions.v1');
  const [active,setActive]=useStored<string>('estudyng.teacher.session','');
  const [text,setText]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const request=useRef<AbortController>(null);
  const current=history.items.find(item=>item.id===active);
  useEffect(()=>()=>request.current?.abort(),[]);

  async function send(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question=text.trim();
    if(!question||request.current||!history.ready)return;
    const controller=new AbortController();
    request.current=controller;
    setBusy(true);setError('');
    const id=current?.id??crypto.randomUUID();
    const last=current?.messages.at(-1);
    const messages=last?.role==='user'&&last.text===question?current!.messages:
      [...(current?.messages??[]),{role:'user' as const,text:question}];
    const item:StudySession={id,title:current?.title??question.slice(0,80),mode:'chat',messages};
    history.save(item);setActive(id);
    try {
      const reply=await api<StudyReply>('study',{mode:'chat',messages:messages.slice(-9).map(entry=>({role:entry.role,content:entry.text.slice(0,6000)})),
        context:{reference:'A pessoa é professora. Ajude a preparar aulas, exemplos, estratégias de ensino e atividades para a turma.'}},controller.signal);
      controller.signal.throwIfAborted();
      history.save({...item,messages:[...messages,{role:'assistant',text:reply.text}]});
      setText('');
    } catch(reason) {
      if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Não foi possível responder.');
    } finally {request.current=null;setBusy(false);}
  }

  return <div className="studio">
    <header className="space-heading"><span className="space-mark"><MessageCircle/></span><h1>Tutor do professor</h1>
      <p>Planeje aulas, discuta estratégias de ensino ou adapte uma atividade para sua turma.</p></header>
    <div className="studio-workspace">
      <section className="study-main" aria-label="Chat do professor">
        <div className="study-conversation" aria-live="polite">{current?.messages.map((entry,index)=><article className={'study-message '+entry.role} key={index}>
          <strong className="study-speaker">{entry.role==='user'?'Você':'Estudyng'}</strong><p>{entry.text}</p></article>)}</div>
        <form className="learning-panel" onSubmit={send}>
          <label>Mensagem ao tutor<textarea maxLength={1200} rows={3} value={text} onChange={ev=>setText(ev.target.value)}
            placeholder="Ex.: como explicar frações com exemplos do cotidiano?" required/></label>
          <button className="btn primary" type="submit" disabled={busy||!history.ready||(current?.messages.length??0)>=158}><Send size={16}/> Enviar</button>
          {(current?.messages.length??0)>=158&&<p>Inicie uma conversa nova para continuar.</p>}
          {busy&&<p role="status">O tutor está respondendo…</p>}{error&&<p role="alert">{error}</p>}
        </form>
      </section>
      <aside className="studio-sessions">
        <div><h2>Conversas</h2><button type="button" aria-label="Nova conversa" disabled={busy} onClick={()=>{setActive('');setText('');setError('');}}><Plus size={17}/></button></div>
        {history.error&&<p role="alert">{history.error} <button type="button" className="btn tiny" onClick={history.retry}>Tentar novamente</button></p>}
        <ul>{history.items.map(item=><li key={item.id}><button type="button" disabled={busy} aria-current={item.id===active} onClick={()=>{setActive(item.id);setText('');setError('');}}>{item.title}</button></li>)}</ul>
      </aside>
    </div>
  </div>;
}
