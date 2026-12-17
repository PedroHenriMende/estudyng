import { useEffect, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { java } from '@codemirror/lang-java';
import { linter } from '@codemirror/lint';
import { Check, ChevronRight, Code2, FileCode2, FlaskConical, Lightbulb, LoaderCircle, Play, Plus, RotateCcw, Terminal, Trash2, X } from 'lucide-react';
import { api, browserJava, diagnosis, localEdition, localJavaNotice, statusNames, useStored } from './state';
import type { Exercise, Files, Grade, Run } from './state';

const javaLanguage = java();
export const blank = {'Main.java':''};
export const demo = {'Main.java':`public class Main {
    public static void main(String[] args) {
        System.out.println("Olá, Estudyng!");
    }
}
`};

type EditorProps = {
  files:Files; onChange:(files:Files)=>void; theme:'dark'|'light'; exercise?:Exercise;
  mode?:'free'|'practice'|'paper'|'exam'|'locked'; readOnly?:boolean; onGrade?:(grade:Grade,files:Files)=>void;
};

export function Results({report}:{report:Grade}) {
  return <div className="result-list">{report.results.map((r,i)=><details key={i} open={i===0&&r.status!=='pass'}>
    <summary><span>{r.name}</span><span className={r.status==='pass'?'green-text':'error-text'}>{statusNames[r.status]||r.status}</span></summary>
    {!r.hidden&&<div className="result-detail">
      {r.status==='wrong'&&<div className="result-diff"><div><small>Esperado</small><pre>{r.expected}</pre></div><div><small>Obtido</small><pre>{r.actual || 'Sem saída'}</pre></div></div>}
      {r.error&&<pre>{r.error}</pre>}
      {r.status==='pass'?'O comportamento conferido está correto.':diagnosis(r.error||'',r.status).tip}
    </div>}
    {r.hidden&&<div className="result-detail">{r.status==='pass'?'Cenário adicional aprovado.':'Revise as condições de fronteira e o contrato do exercício.'}</div>}
  </details>)}</div>;
}

export function Editor({files,onChange,theme,exercise,mode='free',readOnly=false,onGrade}:EditorProps) {
  const names=Object.keys(files);
  const [tab,setTab]=useState(names[0]||'Main.java');
  const [editing,setEditing]=useState<'new'|'rename'|null>(null);
  const [filename,setFilename]=useState('');
  const [input,setInput]=useState('');
  const [entry,setEntry]=useState('Main');
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [run,setRun]=useState<Run>();
  const [grade,setGrade]=useState<Grade>();
  const [confirm,setConfirm]=useState<'reset'|'delete'|null>(null);
  const browserRun=useRef<AbortController>(null);
  useEffect(()=>()=>browserRun.current?.abort(),[]);
  const current=names.includes(tab)?tab:names[0];
  const editingAids=mode==='free'||mode==='practice';
  const errorText=run?.err || grade?.results.find(r=>r.status==='compile_error')?.error || '';
  const marker=linter(view=>{
    const rows=[...errorText.matchAll(/\b([\w$]+\.java):(\d+): error: ([^\n]+)/g)];
    return rows.filter(r=>r[1]===current&&Number(r[2])<=view.state.doc.lines).map(r=>{
      const line=view.state.doc.line(Number(r[2]));
      return {from:line.from,to:line.to,severity:'error' as const,message:r[3]};
    });
  });

  function saveName(e:React.FormEvent) {
    e.preventDefault();
    const clean=filename.trim().replace(/\.java$/,'')+'.java';
    if (!/^[A-Za-z_$][\w$]{0,74}\.java$/.test(clean) || clean==='JavaLabCheck.java') return setError('Use um nome de classe Java válido.');
    if (names.includes(clean)&&!(editing==='rename'&&clean===current)) return setError('Esse arquivo já existe.');
    if (editing==='new'&&names.length>=12) return setError('O projeto pode ter até 12 arquivos.');
    const renamed=editing==='rename';
    const newFiles=renamed?Object.fromEntries(Object.entries(files).map(([n,v])=>[n===current?clean:n,v])):{...files,[clean]:''};
    if (renamed && current===entry+'.java') setEntry(clean.slice(0,-5));
    onChange(newFiles);setTab(clean);setEditing(null);setError('');
  }

  async function execute(kind:'run'|'public'|'tests') {
    setError('');setBusy(kind);setRun(undefined);setGrade(undefined);
    try {
      if (kind==='run'&&browserJava) {
        const controller=new AbortController();
        browserRun.current=controller;
        const {runJavaInBrowser}=await import('./java-browser');
        const result=await runJavaInBrowser(files,input,entry,controller.signal);
        if (!controller.signal.aborted) setRun(result);
      } else if (kind==='run') setRun(await api<Run>('run',{files,input,entry}));
      else if (exercise) {
        const report=await api<Grade>('grade',{id:exercise.id,files,mode:kind==='public'?'public':'all'});
        setGrade(report);
        if (kind==='tests'&&!report.results.some(r=>r.status==='unavailable')) onGrade?.(report,files);
      }
    } catch(e) { if ((e as Error).name!=='AbortError') setError((e as Error).message); }
    finally { browserRun.current=null;setBusy(''); }
  }

  function proceed() {
    if (confirm==='delete') {
      const next={...files}; delete next[current];
      onChange(next);setTab(Object.keys(next)[0]);
    } else {
      onChange(mode==='free'?{...demo}:{...blank});
      setTab('Main.java');setEntry('Main');setInput('');setGrade(undefined);setRun(undefined);
    }
    setConfirm(null);
  }

  return <div className="editor panel">
    <div className="editor-top"><span><Code2 size={16}/> <b>Editor Java</b></span><span className="muted mini"><Check size={13}/> Salvamento local</span></div>
    <div className="editor-tabs">
      <div className="file-list">{names.map(n=><button type="button" key={n} aria-pressed={current===n} className={current===n?'active':''} onClick={()=>setTab(n)}><FileCode2 size={14}/>{n}</button>)}</div>
      <button type="button" className="icon-btn" disabled={!!busy||readOnly} title="Novo arquivo" aria-label="Novo arquivo" onClick={()=>{setEditing('new');setFilename('');setError('');}}><Plus size={17}/></button>
      <button type="button" className="btn tiny flat" disabled={!!busy||readOnly} onClick={()=>{setEditing('rename');setFilename(current);setError('');}}>Renomear</button>
      <button type="button" className="icon-btn" title="Excluir arquivo" aria-label="Excluir arquivo" disabled={names.length===1||!!busy||readOnly} onClick={()=>setConfirm('delete')}><Trash2 size={15}/></button>
    </div>
    {editing&&!readOnly&&<form className="editor-inline" onSubmit={saveName}><label htmlFor="filename">Arquivo</label><input id="filename" value={filename} onChange={e=>setFilename(e.target.value)} autoFocus placeholder="Cliente.java"/><button className="btn primary tiny">Salvar</button><button type="button" className="icon-btn" aria-label="Cancelar" onClick={()=>{setEditing(null);setError('');}}><X size={16}/></button></form>}
    <CodeMirror key={current} aria-label={'Código em '+current} value={files[current]??''} height="320px" theme={theme} editable={!busy&&!readOnly}
      extensions={[javaLanguage,marker]} basicSetup={{autocompletion:false,closeBrackets:editingAids,indentOnInput:editingAids,foldGutter:false,highlightActiveLine:true,lintKeymap:true}}
      onChange={source=>onChange({...files,[current]:source})}/>
    {!localEdition&&mode!=='paper'&&mode!=='locked'&&<div className="input-row">
      <label className="input-label">Entrada padrão (Scanner)<textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="Digite a entrada, uma linha por vez" rows={2}/></label>
      <label className="input-label entry">Classe principal<input value={entry} onChange={e=>setEntry(e.target.value)} placeholder="Main"/></label>
    </div>}
    {mode!=='locked'&&<div className="editor-actions">
      {!localEdition&&mode!=='paper'&&<button className="btn primary" disabled={!!busy} onClick={()=>execute('run')}>{busy==='run'?<LoaderCircle className="spin" size={16}/>:<Play size={15}/>} Executar</button>}
      {browserJava&&busy==='run'&&<button className="btn" onClick={()=>browserRun.current?.abort()}>Parar execução</button>}
      {!localEdition&&!browserJava&&mode==='practice'&&<button className="btn" disabled={!!busy} onClick={()=>execute('public')}><FlaskConical size={16}/> Testes públicos</button>}
      {!localEdition&&!browserJava&&(mode==='paper'||mode==='practice')&&<button className={'btn '+(mode==='paper'?'primary':'')} disabled={!!busy} onClick={()=>execute('tests')}>{busy==='tests'?<LoaderCircle className="spin" size={16}/>:<FlaskConical size={16}/>} {mode==='paper'?'Entregar código':'Executar testes'}</button>}
      {mode!=='exam'&&<button className="btn flat" disabled={!!busy} onClick={()=>setConfirm('reset')}><RotateCcw size={15}/> Reiniciar</button>}
    </div>}
    {confirm&&!readOnly&&<div className="editor-inline warn" role="alert">{confirm==='reset'?'Restaurar o projeto? O código atual será substituído.':'Excluir '+current+'?'} <button className="btn tiny" onClick={proceed}>Confirmar</button><button className="btn tiny flat" onClick={()=>setConfirm(null)}>Cancelar</button></div>}
    {error&&<p className="notice error-text" role="alert">{error}</p>}
    {localEdition&&mode!=='locked'&&<p className="notice">{localJavaNotice}</p>}
    {browserJava&&(mode==='paper'||mode==='practice')&&<p className="notice">A correção automática dos exercícios está disponível na edição com o executor Docker.</p>}
    {!localEdition&&mode!=='locked'&&(!browserJava||mode!=='paper')&&<div className="terminal-panel" aria-live="polite">
      <div className="terminal-heading"><b><Terminal size={15}/> Terminal</b><button className="btn tiny flat" disabled={!!busy||(!run&&!grade)} onClick={()=>{setRun(undefined);setGrade(undefined);}}>Limpar</button></div>
      {busy&&<p className="muted terminal-empty">{browserJava?'Carregando Java, compilando e executando no navegador…':'Compilando e executando no JDK 21…'}</p>}
      {run&&<><p className={run.status==='ok'?'green-text':'error-text'}>{statusNames[run.status]}</p><pre>{[run.out,run.err].filter(Boolean).join('\n') || 'Sem saída.'}</pre></>}
      {grade&&<><p className={grade.passed===grade.total?'green-text':'error-text'}>{grade.passed} de {grade.total} testes aprovados</p><Results report={grade}/></>}
      {!run&&!grade&&!busy&&<p className="muted terminal-empty">{mode==='paper'?'A correção fica disponível após a entrega.':'A saída do seu programa aparece aqui.'}</p>}
      {browserJava&&<p className="muted mini">Java executado neste navegador com <a href="https://github.com/Project516/java-web/tree/b875737a0100280959461560296c0467c28d5921" target="_blank" rel="noreferrer">java-web</a>.</p>}
    </div>}
  </div>;
}

export function WorkspaceEditor({exercise,mode,theme,onGrade}:{exercise?:Exercise;mode:'paper'|'practice'|'free';theme:'dark'|'light';onGrade?:EditorProps['onGrade']}) {
  const [files,setFiles]=useStored<Files>('project.'+mode+'.'+(exercise?.id||'ide'),mode==='free'?demo:blank);
  return <Editor files={files} onChange={setFiles} exercise={exercise} mode={mode} theme={theme} onGrade={onGrade}/>;
}

export function Hints({exercise}:{exercise:Exercise}) {
  const [step,setStep]=useState(0);
  const [solution,setSolution]=useState<Files>();
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  useEffect(()=>{setStep(0);setSolution(undefined);setLoading(false);setError('');},[exercise.id]);
  async function reveal() {
    if (solution) { setSolution(undefined); return; }
    setLoading(true);setError('');
    try { setSolution(await api<Files>('solution',{id:exercise.id})); }
    catch(e) {setError((e as Error).message);}
    finally {setLoading(false);}
  }
  return <section className="panel pad hints"><h3><Lightbulb size={17}/> Dicas progressivas</h3>
    {exercise.hints.slice(0,step).map((tip,i)=><p key={tip}><b>Nível {i+1}.</b> {tip}</p>)}
    {step<3&&<button className="btn" onClick={()=>setStep(step+1)}>Ver dica {step+1} <ChevronRight size={15}/></button>}
    <button className="btn flat" disabled={loading} onClick={reveal}>{solution?'Ocultar solução':loading?'Carregando solução…':'Ver solução comentada'}</button>
    {error&&<p role="alert" className="error-text">{error}</p>}
    {solution&&Object.entries(solution).map(([name,code])=><div key={name}><h4>{name}</h4><pre>{code}</pre></div>)}
  </section>;
}
