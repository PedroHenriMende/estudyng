import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Activity, BookOpen, CircleDot, GraduationCap, History, LogOut, Pencil, Presentation, RefreshCw, ShieldCheck, Trash2, UsersRound } from 'lucide-react';
import { api } from './state';
import type { Account } from './auth';
import { dateTime, ManagerAudit, ManagerHealth, ManagerPages, StudentActionDialog } from './manager-ops';
import type { AccountAction } from './manager-ops';
import './manager.css';
import { AppearanceMenu, ThemeToggle } from './appearance';

type Profile = Omit<Account,'teacherEnabled'> & { teacherEnabled:boolean;createdAt: number; sessions: number; lastSeenAt: number | null; online: boolean };
type Dashboard = {
  totals: { totalAccounts: number; students: number; teachers: number; onlineAccounts: number; activeSessions: number };
  accounts: Profile[];
  page: number;
  pages: number;
};

const labels = [
  ['totalAccounts','Contas cadastradas',UsersRound],
  ['students','Alunos',GraduationCap],
  ['teachers','Professores',Presentation],
  ['onlineAccounts','Perfis online',CircleDot],
  ['activeSessions','Sessões válidas',ShieldCheck]
] as const;
const sections = [['accounts','Contas',UsersRound],['audit','Auditoria',History],['health','Saúde do sistema',Activity]] as const;

export function ManagerDashboard({accountMenu}:{accountMenu:ReactNode}) {
  const [section,setSection]=useState<typeof sections[number][0]>('accounts');
  const [search,setSearch]=useState('');
  const [query,setQuery]=useState('');
  const [action,setAction]=useState<{account:Profile;kind:AccountAction}>();
  const [notice,setNotice]=useState('');
  const [requestedPage,setRequestedPage]=useState(1);
  const [revision,setRevision]=useState(0);
  const [data,setData]=useState<Dashboard>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(true);

  useEffect(()=>{document.title='Painel da gerência · Estudyng';},[]);
  useEffect(()=>{
    if(section!=='accounts')return;
    let current=true;
    let inFlight=false;
    const load=async()=>{
      if (inFlight) return;
      inFlight=true;
      try {
        const dashboard=await api<Dashboard>('manager/dashboard?'+new URLSearchParams({page:String(requestedPage),q:query}));
        if (current) { setData(dashboard);setError(''); }
      } catch (reason) {
        if (current) setError(reason instanceof Error?reason.message:'Não foi possível carregar os perfis.');
      } finally {
        inFlight=false;
        if (current) setBusy(false);
      }
    };
    void load();
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load();},30_000);
    return ()=>{current=false;window.clearInterval(timer);};
  },[requestedPage,revision,query,section]);

  function changePage(page:number) {setBusy(true);setRequestedPage(page);}

  return <div className="shell manager-shell">
    <header className="topbar">
      <div className="topbar-inner manager-topbar">
        <a className="brand" href="#/gerente/painel"><span className="brand-icon"><BookOpen size={20}/></span><b>estudyng<span>.</span></b></a>
        <span className="manager-nav-label"><ShieldCheck size={16}/> Gerência</span>
        <div className="top-actions"><AppearanceMenu/><ThemeToggle/>{accountMenu}</div>
      </div>
    </header>
    <main className="content manager-content">
      <div className="page-heading manager-heading">
        <div><h1>Painel da gerência</h1><p>Gerencie as contas de estudo, acompanhe a auditoria e consulte a saúde do sistema.</p></div>
        {section==='accounts'&&<button type="button" className="btn" onClick={()=>{setBusy(true);setRevision(current=>current+1);}} disabled={busy}>
          <RefreshCw size={16} className={busy?'spin':undefined}/> Atualizar
        </button>}
      </div>
      <nav className="manager-sections" aria-label="Seções da gerência">{sections.map(([id,label,Icon])=><button key={id} type="button"
        className="btn" aria-current={section===id?'page':undefined} onClick={()=>setSection(id)}><Icon size={17}/>{label}</button>)}</nav>
      {section==='audit'&&<ManagerAudit/>}
      {section==='health'&&<ManagerHealth/>}
      {section==='accounts'&&<>
      {error&&<p className="notice error-text" role="alert">{error}</p>}
      {notice&&<p className="notice" role="status">{notice}</p>}
      {!data&&busy&&<p role="status">Carregando perfis…</p>}
      {data&&<>
        <div className="manager-stats">
          {labels.map(([key,label,Icon])=><section className="panel manager-stat" key={key}>
            <span><i><Icon size={19}/></i>{label}</span><strong>{data.totals[key]}</strong>
            {key==='onlineAccounts'&&data.totals.totalAccounts>0&&<progress max={data.totals.totalAccounts} value={data.totals.onlineAccounts} aria-label="Contas online do total cadastrado"/>}
          </section>)}
        </div>
        <section className="panel manager-profiles">
          <div className="manager-list-title">
            <h2>Perfis cadastrados</h2>
            <p>Online indica atividade nos últimos dois minutos.</p>
            <form className="manager-search inline wrap" onSubmit={event=>{event.preventDefault();setBusy(true);setQuery(search.trim());setRequestedPage(1);setRevision(value=>value+1);}}>
              <label className="auth-field" htmlFor="manager-account-search">Buscar por nome ou e-mail</label>
              <input id="manager-account-search" value={search} maxLength={100} onChange={event=>setSearch(event.target.value)} type="search"/>
              <button type="submit" className="btn">Buscar</button>
            </form>
          </div>
          <div className="manager-table-scroll" tabIndex={0} role="region" aria-label="Tabela de perfis">
            <table>
              <thead><tr><th scope="col">Perfil</th><th scope="col">Tipo</th><th scope="col">Status</th><th scope="col">Sessões</th><th scope="col">Cadastro</th><th scope="col">Ações</th></tr></thead>
              <tbody>{data.accounts.map(profile=><tr key={profile.id}>
                <th scope="row"><strong>{profile.name}</strong><small>{profile.email}</small></th>
                <td>{profile.role==='manager'?'Gerente':profile.teacherEnabled?'Professor':'Aluno'}</td>
                <td><span className={profile.online?'manager-online':undefined}>{profile.online?'Online':'Offline'}</span></td>
                <td>{profile.sessions}</td>
                <td>{dateTime.format(profile.createdAt)}</td>
                <td>{profile.role==='student'?<div className="manager-row-actions">
                  <button className="btn tiny" type="button" onClick={()=>setAction({account:profile,kind:'edit'})}><Pencil size={14}/> Editar</button>
                  <button className="btn tiny" type="button" onClick={()=>setAction({account:profile,kind:'revoke'})}><LogOut size={14}/> Encerrar sessões</button>
                  <button className="btn tiny manager-danger" type="button" onClick={()=>setAction({account:profile,kind:'delete'})}><Trash2 size={14}/> Excluir</button>
                </div>:<span className="muted">—</span>}</td>
              </tr>)}
              {!data.accounts.length&&<tr><td colSpan={6}>Nenhum perfil encontrado.</td></tr>}</tbody>
            </table>
          </div>
          <ManagerPages page={data.page} pages={data.pages} busy={busy} onPage={changePage}/>
        </section>
      </>}
      {action&&<StudentActionDialog account={action.account} action={action.kind} onClose={()=>setAction(undefined)} onSaved={()=>{
        setNotice(action.kind==='delete'?'Conta excluída.':action.kind==='edit'?'Perfil atualizado.':'Sessões encerradas.');
        setRevision(revision=>revision+1);
      }}/>}
      </>}
    </main>
  </div>;
}
