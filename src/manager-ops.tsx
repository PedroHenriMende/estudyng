import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Database, RefreshCw, X } from 'lucide-react';
import { api } from './state';
import type { Account } from './auth';

export const dateTime = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});

export function ManagerPages({page,pages,busy,onPage}: {page:number;pages:number;busy:boolean;onPage:(page:number)=>void}) {
  return pages>1&&<nav className="manager-pagination" aria-label="Páginas">
    <button type="button" className="btn" aria-label="Página anterior" disabled={page<=1||busy} onClick={()=>onPage(page-1)}><ChevronLeft size={16}/></button>
    <span>Página {page} de {pages}</span>
    <button type="button" className="btn" aria-label="Próxima página" disabled={page>=pages||busy} onClick={()=>onPage(page+1)}><ChevronRight size={16}/></button>
  </nav>;
}

export type AccountAction = 'edit' | 'revoke' | 'delete';
const actionNames:Record<AccountAction,string>={edit:'Editar conta',revoke:'Encerrar sessões',delete:'Excluir conta'};

export function StudentActionDialog({account,action,onClose,onSaved}: {account:Pick<Account,'id'|'name'|'email'>;action:AccountAction;onClose:()=>void;onSaved:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [confirmation,setConfirmation]=useState('');
  useEffect(()=>{if(ref.current&&!ref.current.open)ref.current.showModal();},[]);
  const close=()=>{ref.current?.close();onClose();};
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy)return;
    const values=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError('');
    try {
      await api('manager/accounts/'+action,{...values,id:account.id});
      close();onSaved();
    } catch(reason) {
      setError(reason instanceof Error?reason.message:'Não foi possível concluir a ação.');setBusy(false);
    }
  }
  return <dialog className="profile-dialog manager-dialog" ref={ref} aria-labelledby="manager-action-title" onCancel={event=>{
    event.preventDefault();if(!busy)close();
  }}>
    <header><h2 id="manager-action-title">{actionNames[action]}</h2><button type="button" aria-label="Fechar" className="profile-close" disabled={busy} onClick={close}><X size={19}/></button></header>
    <p><strong>{account.name}</strong><br/>{account.email}</p>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        {action==='edit'&&<label className="auth-field">Nome de exibição<input name="name" defaultValue={account.name} minLength={2} maxLength={80} required/></label>}
        {action==='revoke'&&<p>A pessoa precisará entrar novamente em todos os dispositivos.</p>}
        {action==='delete'&&<><p>A exclusão remove a conta, as sessões e os projetos e conversas salvos no banco. A ação é permanente.</p>
          <label className="auth-field">Digite o e-mail da conta para confirmar<input name="confirmation" type="email" autoComplete="off" value={confirmation} onChange={event=>setConfirmation(event.target.value)} required/></label></>}
        {error&&<p className="error-text" role="alert">{error}</p>}
        <div className="inline wrap"><button type="button" className="btn" onClick={close}>Cancelar</button>
          <button type="submit" className={'btn '+(action==='delete'?'manager-danger':'primary')}
            disabled={action==='delete'&&confirmation.trim().toLowerCase()!==account.email}>{busy?'Aguarde…':action==='edit'?'Salvar':actionNames[action]}</button></div>
      </fieldset>
    </form>
  </dialog>;
}

type Audit = {id:string;actorId:string|null;actorName:string|null;targetId:string|null;targetName:string|null;createdAt:number;action:string};
const eventNames:Record<string,string>={
  'student-created':'Cadastro de aluno','manager-created':'Cadastro de gerente','manager-login':'Login de gerente','manager-login-failed':'Tentativa de login da gerência recusada',
  'password-reset':'Senha redefinida','student-edit':'Nome de aluno alterado','student-revoke':'Sessões de aluno encerradas','student-delete':'Conta de aluno excluída'
};

export function ManagerAudit() {
  const [page,setPage]=useState(1);
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState<{events:Audit[];page:number;pages:number}>();
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    setBusy(true);setError('');
    api<NonNullable<typeof result>>('manager/audit?page='+page,undefined,controller.signal).then(setResult)
      .catch(reason=>{if(!controller.signal.aborted)setError(reason.message);})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[page,revision]);
  return <section className="panel manager-profiles" aria-labelledby="audit-title">
    <div className="manager-list-title manager-section-title"><div><h2 id="audit-title">Registro de ações</h2><p>Histórico a partir da ativação desta versão.</p></div>
      <button className="btn" type="button" disabled={busy} onClick={()=>setRevision(rev=>rev+1)}><RefreshCw size={15}/> Atualizar</button></div>
    {error&&<p className="notice error-text" role="alert">{error}</p>}
    {!result&&busy&&<p className="manager-list-title" role="status">Carregando auditoria…</p>}
    {result&&<><div className="manager-table-scroll" tabIndex={0} role="region" aria-label="Histórico administrativo">
      <table><thead><tr><th>Ação</th><th>Realizada por</th><th>Conta</th><th>Data</th></tr></thead>
        <tbody>{result.events.map(event=><tr key={event.id}><th scope="row">{eventNames[event.action]??event.action}</th>
          <td>{event.actorName??(event.actorId?'Conta removida':'Sistema')}</td><td>{event.targetName??(event.targetId?'Conta removida · '+event.targetId.slice(0,8):'—')}</td>
          <td><time dateTime={new Date(event.createdAt).toISOString()}>{dateTime.format(event.createdAt)}</time></td></tr>)}
        {!result.events.length&&<tr><td colSpan={4}>Nenhuma ação registrada.</td></tr>}</tbody></table>
    </div><ManagerPages page={result.page} pages={result.pages} busy={busy} onPage={setPage}/></>}
  </section>;
}

type Health = {database:{engine:string;latencyMs:number;bytes:number|null;counts:Record<string,number>};provider:string;brevo:boolean;browserJava:boolean;checkedAt:number;google?:boolean;server?:{uptimeSeconds:number;memoryBytes:number}};
type Probe = {checkedAt:number;ai:string;wikipedia:boolean;crossref:boolean};
const dbLabels:Record<string,string>={users:'Usuários',sessions:'Sessões armazenadas',conversations:'Conversas salvas',projects:'Projetos e trilhas',events:'Eventos de auditoria'};
const aiNames:Record<string,string>={cloudflare:'Cloudflare Workers AI',groq:'Groq','local-ai':'Ollama',ai:'OpenAI',library:'Biblioteca local'};
const probeNames:Record<string,string>={ok:'Respondeu',limited:'Cota atingida',unavailable:'Indisponível','not-configured':'Sem provedor de IA'};

export function ManagerHealth() {
  const [health,setHealth]=useState<Health>();
  const [probe,setProbe]=useState<Probe>();
  const [revision,setRevision]=useState(0);
  const [error,setError]=useState('');
  const [testing,setTesting]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    api<Health>('manager/health',undefined,controller.signal).then(value=>{setHealth(value);setError('');})
      .catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
    return ()=>controller.abort();
  },[revision]);
  async function test() {
    setTesting(true);setError('');
    try {setProbe(await api<Probe>('manager/probe',{}));}
    catch(reason) {setError(reason instanceof Error?reason.message:'Não foi possível testar as APIs.');}
    finally {setTesting(false);}
  }
  return <section className="manager-health" aria-labelledby="health-title">
    <div className="manager-list-title manager-section-title"><div><h2 id="health-title">Saúde do sistema</h2><p>{health?'Banco consultado às '+dateTime.format(health.checkedAt):'Banco de dados e integrações do Estudyng.'}</p></div>
      <button className="btn" type="button" onClick={()=>setRevision(value=>value+1)}><RefreshCw size={15}/> Atualizar</button></div>
    {error&&<p className="notice error-text" role="alert">{error}</p>}
    {!health&&!error&&<p role="status">Consultando o sistema…</p>}
    {health&&<div className="manager-health-grid">
        <article className="panel manager-health-card"><h3>Servidor</h3><p>{health.server?Math.round(health.server.uptimeSeconds/60)+' min em execução · '+Math.round(health.server.memoryBytes/1048576)+' MiB de memória':'Sem leitura do processo'}</p><p>Login Google {health.google?'configurado':'sem configuração'}. Disponibilidade externa sem monitoramento.</p></article>
        <article className="panel manager-health-card"><h3>Armazenamento do banco</h3><p>{health.database.bytes==null?'Tamanho indisponível':(health.database.bytes/1048576).toLocaleString(undefined,{maximumFractionDigits:2})+' MiB'}</p><p>Uso medido no banco. Cota do provedor sem monitoramento.</p></article>
      <article className="panel manager-health-card"><h3><Database size={18}/> {health.database.engine==='postgresql'?'PostgreSQL':'SQLite'}</h3>
        <p className="manager-online">Conectado · {health.database.latencyMs} ms</p>
        <dl>{Object.entries(health.database.counts).map(([key,value])=><div key={key}><dt>{dbLabels[key]??key}</dt><dd>{value}</dd></div>)}</dl>
      </article>
      <article className="panel manager-health-card"><h3>APIs e ferramentas</h3><dl>
        <div><dt>API do Estudyng</dt><dd>Respondendo</dd></div>
        <div><dt>IA · {aiNames[health.provider]??health.provider}</dt><dd>{probe?(probeNames[probe.ai]??probe.ai):health.provider==='library'?'Modo local':'Configurada'}</dd></div>
        <div><dt>Wikipédia</dt><dd>{probe?(probe.wikipedia?'Respondeu':'Sem resultado no teste'):'Ainda sem teste'}</dd></div>
        <div><dt>Crossref</dt><dd>{probe?(probe.crossref?'Respondeu':'Sem resultado no teste'):'Ainda sem teste'}</dd></div>
        <div><dt>Brevo</dt><dd>{health.brevo?'Configurada':'Indisponível'}</dd></div>
        <div><dt>IDE Java</dt><dd>{health.browserJava?'No navegador':'No servidor'}</dd></div>
        <div><dt>PDF e OCR</dt><dd>No navegador</dd></div>
      </dl><button className="btn primary" type="button" disabled={testing} onClick={()=>void test()}>{testing?'Testando…':'Testar IA e fontes'}</button>
        {probe&&<p role="status">Teste externo de {dateTime.format(probe.checkedAt)}.</p>}</article>
    </div>}
  </section>;
}
