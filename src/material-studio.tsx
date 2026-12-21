import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Download, FileText, Film, Gamepad2, Presentation, Sparkles } from 'lucide-react';
import { api, localEdition } from './state';
import type { StudyQuestion } from './study-types';
import type { StudyAttachment } from './study-pdf';
import { useStudyWorkspace } from './study-workspace';
import { SlideEditor, SlideFrame } from './slide-editor';
import type { Slide, Slides } from './slide-editor';
import { useAppearance } from './appearance';
import { Classroom } from './classroom';

const formats={slides:'Apresentação',guide:'Guia de estudo',video:'Roteiro de vídeo',quiz:'Questionário',exam:'Prova',game:'Jogo para a turma'} as const;
type Kind=keyof typeof formats;
type Material={id:string;title:string;kind:Kind;sections:Slide[];questions?:StudyQuestion[]};

function download(material:Material, key:boolean) {
  const clean=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]??char));
  const title=clean(material.title);
  const sections=material.sections.map(section=>`<section><h2>${clean(section.title)}</h2><p>${clean(section.body)}</p>${section.sourcePage!==undefined?`<small>PDF, página ${section.sourcePage}</small>`:''}${section.notes?`<details><summary>Notas do apresentador</summary><p>${clean(section.notes)}</p></details>`:''}</section>`).join('');
  const questions=material.questions?.map(question=>`<li><strong>${clean(question.prompt)}</strong>${question.options.length?
    `<ol type="A">${question.options.map(option=>'<li>'+clean(option)+'</li>').join('')}</ol>`:'<div class="lines"></div>'}</li>`).join('')??'';
  const answers=key?`<h2>Gabarito e critérios de correção</h2><ol>${material.questions?.map(question=>`<li>${question.correct>=0?clean(question.options[question.correct])+'. ':''}${clean(question.feedback)}</li>`).join('')??''}</ol>`:'';
  const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font:18px system-ui;max-width:880px;margin:42px auto;padding:0 24px;color:#193328;background:#eff5e8}section,ol>li{padding:16px 0}p,li{white-space:pre-wrap}.lines{height:90px;background:repeating-linear-gradient(transparent 0 27px,#859 28px)}.slides section{background:#17372b;color:#f2ffdf;padding:48px;margin:32px 0;min-height:330px;border-radius:24px}.slides h2{font-size:42px}@media print{.slides section{break-after:page}body{background:white}.slides section{color:black;background:white}}</style><body class="${material.kind}"><h1>${title}</h1>${sections}${questions?'<ol>'+questions+'</ol>':''}${answers}</body></html>`;
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=`estudyng-${material.kind}${key?'-gabarito':''}.html`;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

async function renderVideo(material:Material,signal:AbortSignal) {
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
  if(!('MediaRecorder' in window)||typeof canvas.captureStream!=='function')throw new Error('Este navegador permite baixar o roteiro, mas não exportar o vídeo.');
  const context=canvas.getContext('2d');
  if(!context)throw new Error('Não foi possível preparar o vídeo.');
  const stream=canvas.captureStream(18);
  try {
    const recorder=new MediaRecorder(stream);
    const chunks:Blob[]=[];
    const recording=new Promise<Blob>((resolve,reject)=>{
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
      recorder.onerror=()=>reject(new Error('Não foi possível gerar o vídeo.'));
      recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||'video/webm'}));
    });
    const wrap=(text:string,font:string,limit:number)=>{
      context.font=font;
      const lines:string[]=[];
      let line='';
      for(const word of text.trim().split(/\s+/)) {
        if(line&&context.measureText(line+' '+word).width>1030){lines.push(line);line=word;}
        else line+=(line?' ':'')+word;
      }
      lines.push(line);
      return lines.length>limit?[...lines.slice(0,limit-1),lines[limit-1].slice(0,Math.max(0,lines[limit-1].length-2))+'…']:lines;
    };
    const wait=(ms:number)=>new Promise<void>(resolve=>{
      const finish=()=>{window.clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};
      const timer=window.setTimeout(finish,ms);signal.addEventListener('abort',finish,{once:true});
    });
    recorder.start();
    for(const [index,section] of material.sections.entries()) {
      if(signal.aborted)break;
      const gradient=context.createLinearGradient(0,0,1280,720);gradient.addColorStop(0,'#0e241f');gradient.addColorStop(1,'#38604b');
      context.fillStyle=gradient;context.fillRect(0,0,1280,720);
      context.fillStyle='#c9f285';context.font='bold 23px system-ui';context.fillText(`ESTUDYNG     ${index+1} / ${material.sections.length}`,88,92);
      context.fillStyle='#f0ffe9';wrap(section.title,'bold 54px system-ui',2).forEach((line,i)=>context.fillText(line,88,185+i*62,1100));
      context.fillStyle='#ddebd3';wrap(section.body,'28px system-ui',8).forEach((line,i)=>context.fillText(line,88,324+i*35,1100));
      context.fillStyle='#ccff94';context.fillRect(88,646,1100*(index+1)/material.sections.length,5);
      await wait(Math.min(8200,Math.max(4000,section.body.length*18)));
    }
    if(recorder.state!=='inactive')recorder.stop();
    const blob=await recording;
    signal.throwIfAborted();
    if(!blob.size)throw new Error('O navegador gerou um vídeo vazio.');
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=blob.type.includes('mp4')?'estudyng-aula.mp4':'estudyng-aula.webm';link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1500);
  } finally {stream.getTracks().forEach(track=>track.stop());}
}

export function MaterialStudio({teacher,onAsk,classroom=false,classroomDeck,teacherView='materiais'}:{teacher:boolean;onAsk?:(topic:string)=>void;classroom?:boolean;classroomDeck?:string;
  teacherView?:'apresentacoes'|'materiais'|'provas'}) {
  const {t}=useAppearance();
  const workspace=useStudyWorkspace<Material>('materials','estudyng.materials.v1');
  const available:Kind[]=!teacher?['slides','guide','video']:teacherView==='apresentacoes'?['slides']:teacherView==='provas'?['exam','quiz','game']:['guide','video'];
  const [kind,setKind]=useState<Kind>(available[0]);
  const [topic,setTopic]=useState(()=>new URLSearchParams(location.hash.split('?')[1]??'').get('tema')?.slice(0,350)??'');
  const [attachment,setAttachment]=useState<StudyAttachment>();
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
  const [active,setActive]=useState<string>(),[slide,setSlide]=useState(0),[answers,setAnswers]=useState(false);
  const [editing,setEditing]=useState<string>();
  const [shared,setShared]=useState<{id:string;url:string}>();
  const abort=useRef<AbortController>(null);
  const current=workspace.items.find(item=>item.id===active);
  const listed=workspace.items.filter(item=>available.includes(item.kind));
  const heading=teacher?(teacherView==='apresentacoes'?'Apresentações':teacherView==='provas'?'Provas e questionários':'Materiais da aula'):'Materiais de estudo';
  useEffect(()=>()=>abort.current?.abort(),[]);

  async function run(action:(signal:AbortSignal)=>Promise<void>) {
    if(abort.current)return;
    const controller=new AbortController();abort.current=controller;setBusy(true);setError('');
    try {await action(controller.signal);}
    catch(reason) {if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Tente novamente.');}
    finally {abort.current=null;setBusy(false);setNotice('');}
  }
  function attach(file:File) {
    void run(async signal=>{
      setNotice('Lendo o arquivo…');
      const {readStudyAttachment,readStudyPdf}=await import('./study-pdf');
      const onOcrPage=(page:number,total:number)=>setNotice(total===1?'Reconhecendo texto…':`Reconhecendo página ${page} de ${total}…`);
      const document=teacher?await readStudyAttachment(file,signal,onOcrPage):await readStudyPdf(file,signal,onOcrPage);
      signal.throwIfAborted();
      setAttachment(document);
    });
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const subject=topic.trim()||(teacher&&attachment?`Conteúdo de ${attachment.name}`.slice(0,350):'');
    void run(async signal=>{
      setNotice('Montando o material com a IA…');
      const document=attachment?(await import('./study-pdf')).pdfContext(attachment,subject):undefined;
      const material=await api<Material>('study/material',{kind,topic:subject,reference:data.get('reference'),stage:data.get('stage'),
        quantity:Number(data.get('quantity')),style:data.get('style'),document},signal);
      workspace.save(material);setActive(material.id);setSlide(0);setAnswers(false);
    });
  }
  if(teacher&&classroom)return <Classroom key={classroomDeck} decks={workspace.items.filter((item):item is Slides=>item.kind==='slides'&&item.sections.length>0)}
    requested={classroomDeck} ready={workspace.ready} error={workspace.error} retry={workspace.retry} syncing={workspace.syncing}/>;
  return <div className="material-studio">
    <header className="space-heading"><span className="space-mark">{teacher?<BookOpen/>:<Presentation/>}</span>
      <h1>{heading}</h1>
      <p>{teacherView==='provas'?'Monte provas, questionários ou jogos para a turma.':teacherView==='apresentacoes'?'Prepare seus slides e projete na Sala 3D.':'Transforme um tópico ou uma apostila em material de estudo.'}</p></header>
    {workspace.ready&&available.includes('slides')&&<button className="btn" onClick={()=>setEditing('new')}>{t('Criar apresentação manualmente','Create a presentation manually')}</button>}
    {editing&&<SlideEditor key={editing} initial={current?.kind==='slides'&&editing===current.id?{...current,kind:'slides'}:undefined}
      onClose={()=>setEditing(undefined)} onSave={material=>{workspace.save(material);setActive(material.id);setSlide(0);setEditing(undefined);}}/>}
    {localEdition?<p className="notice">A geração de materiais com IA está disponível na edição com servidor.</p>:
      <div className="material-grid">
        <form className="panel pad material-form" onSubmit={submit} onPaste={teacher?event=>{
          const image=Array.from(event.clipboardData.files).find(file=>/^image\/(png|jpeg|webp)$/i.test(file.type));
          if(!image||abort.current)return;
          event.preventDefault();
          attach(image);
        }:undefined}>
          <div className="material-formats" role="group" aria-label="Formato do material">{available.map(value=><button type="button" className="btn" key={value} aria-pressed={kind===value}
            onClick={()=>setKind(value)} disabled={busy}>{value==='video'?<Film size={16}/>:value==='slides'?<Presentation size={16}/>:value==='game'?<Gamepad2 size={16}/>:<FileText size={16}/>} {formats[value]}</button>)}</div>
          <label className="input-label">Tema e objetivos<textarea value={topic} onChange={event=>setTopic(event.target.value)} minLength={3} maxLength={350} rows={3} required={!(teacher&&attachment)}/></label>
          <label className="input-label">Etapa<select name="stage" defaultValue="general"><option value="general">Formação livre</option><option value="fundamental">Ensino fundamental</option><option value="medio">Ensino médio</option><option value="superior">Ensino superior</option></select></label>
          {kind==='slides'&&<label className="input-label">Quantidade de slides<select name="quantity" defaultValue="7">{[5,7,9].map(n=><option key={n}>{n}</option>)}</select></label>}
          {(kind==='exam'||kind==='quiz'||kind==='game')&&<div className="inline wrap"><label className="input-label">Questões<select name="quantity">{[3,5,8,10].map(n=><option key={n}>{n}</option>)}</select></label>
            {kind!=='game'&&<label className="input-label">Tipo<select name="style"><option value="mixed">Mistas</option><option value="objective">Objetivas</option><option value="written">Discursivas</option></select></label>}</div>}
          <label className="input-label">Material de referência<textarea name="reference" maxLength={6000} rows={4} placeholder="Cole anotações, critérios ou um trecho da aula"/></label>
          <label className="input-label">{teacher?'Anexar arquivo':'Apostila ou edital em PDF'}<input type="file"
            accept={teacher?'.pdf,.docx,.png,.jpg,.jpeg,.webp':'application/pdf,.pdf'} disabled={busy} onChange={event=>{
            const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)attach(file);
          }}/></label>
          {teacher&&<small className="muted">Anexe PDF, DOCX, PNG, JPEG ou WebP, ou cole um print no campo de referência com Ctrl+V. A IA usa trechos do texto extraído.</small>}
          {attachment&&<div className="inline wrap">
            <span role="status">{attachment.name} · {attachment.kind==='image'?'Imagem com texto reconhecido':attachment.kind==='docx'?'Documento Word':attachment.ocrPages?`OCR em ${attachment.ocrPages} ${attachment.ocrPages===1?'página':'páginas'}`:'PDF lido'}</span>
            <button className="btn tiny" type="button" disabled={busy} onClick={()=>setAttachment(undefined)}>Remover anexo</button>
          </div>}
          <button className="btn primary" type="submit" disabled={busy||!workspace.ready}><Sparkles size={17}/> Gerar {formats[kind].toLowerCase()}</button>
          {notice&&<p role="status">{notice}</p>}
          {busy&&<button type="button" className="btn" onClick={()=>abort.current?.abort()}>Cancelar</button>}
        </form>
        <div className="material-results">
          <section className="panel pad"><h2>Seus materiais</h2>{listed.length?<ul>{listed.map(item=><li key={item.id}>
            <button type="button" className="btn" aria-pressed={active===item.id} onClick={()=>{setActive(item.id);setSlide(0);setAnswers(false);}}>{item.title}</button></li>)}</ul>:<p>{workspace.ready?'Os materiais gerados aparecerão aqui.':'Carregando…'}</p>}</section>
          {current&&<article className="panel pad material-preview"><h2>{current.title}</h2>
            {current.kind==='slides'&&current.sections[slide]?<><SlideFrame key={slide} slide={current.sections[slide]}/>
              {current.sections[slide].notes&&<details key={'notes-'+slide} className="material-notes"><summary>Notas do apresentador</summary><p>{current.sections[slide].notes}</p></details>}
              <p className="inline wrap"><button className="btn" disabled={slide<=0} onClick={()=>setSlide(n=>n-1)} aria-label="Slide anterior"><ArrowLeft size={16}/></button>
                {slide+1} de {current.sections.length}<button className="btn" disabled={slide>=current.sections.length-1} onClick={()=>setSlide(n=>n+1)} aria-label="Próximo slide"><ArrowRight size={16}/></button></p></>:
              current.sections.map((section,index)=><section key={index}><h3>{section.title}</h3><p>{section.body}</p>
                {section.sourcePage!==undefined&&<small>PDF, página {section.sourcePage}</small>}</section>)}
            {current.questions&&<><ol>{current.questions.map((question,index)=><li key={index}><strong>{question.prompt}</strong>
              {!!question.options.length&&<ol type="A">{question.options.map((option,i)=><li key={i}>{option}</li>)}</ol>}
              {answers&&<p>{question.correct>=0&&<b>{question.options[question.correct]}. </b>}{question.feedback}</p>}</li>)}</ol>
              <button className="btn" onClick={()=>setAnswers(value=>!value)}>{answers?'Ocultar gabarito':'Ver gabarito e critérios'}</button></>}
            <div className="inline wrap"><button className="btn" onClick={()=>download(current,false)}><Download size={16}/> Baixar material</button>
              {current.kind==='slides'&&<button className="btn" onClick={()=>setEditing(current.id)}>{t('Editar slides','Edit slides')}</button>}
              {teacher&&current.kind==='slides'&&<a className="btn" href={'#/professor/sala?apresentacao='+encodeURIComponent(current.id)}><Presentation size={16}/> {t('Simular na sala 3D','Rehearse in the 3D classroom')}</a>}
              {teacher&&current.kind==='game'&&<button className="btn primary" disabled={busy||workspace.syncing||Boolean(workspace.error)} onClick={()=>void run(async signal=>{
                const {code}=await api<{code:string}>('class-game/share',{itemId:current.id},signal);
                setShared({id:current.id,url:location.origin+'/#/turma/'+code});
              })}><Gamepad2 size={16}/> Gerar link para a turma</button>}
              {current.kind==='video'&&<button className="btn" disabled={busy} onClick={()=>void run(async signal=>{
                setNotice('Renderizando o vídeo. Mantenha esta página aberta…');await renderVideo(current,signal);
              })}><Film size={16}/> Exportar vídeo sem áudio</button>}
              {current.questions&&<button className="btn" onClick={()=>download(current,true)}>Baixar com gabarito</button>}
              {onAsk&&<button className="btn" onClick={()=>onAsk(current.title)}>Revisar com o tutor</button>}</div>
            {shared?.id===current.id&&<label className="input-label">Link da turma<input readOnly value={shared.url} onFocus={event=>event.currentTarget.select()}/><a href={shared.url} target="_blank" rel="noreferrer">Abrir jogo da turma</a></label>}
            {current.questions&&<p className="muted">Revise as questões e o gabarito antes de aplicar.</p>}
          </article>}
        </div>
      </div>}
    {error&&<p role="alert" className="notice error-text">{error}</p>}
    {workspace.error&&<p role="alert" className="notice error-text">{workspace.error} <button className="btn tiny" onClick={workspace.retry}>Tentar novamente</button></p>}
  </div>;
}
