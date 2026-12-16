import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, CircleDot, GraduationCap, RefreshCw, ShieldCheck, UsersRound } from 'lucide-react';
import { api } from './state';
import type { Account } from './auth';
import './manager.css';

type Profile = Account & { createdAt: number; sessions: number; lastSeenAt: number | null; online: boolean };
type Dashboard = {
  totals: { totalAccounts: number; students: number; onlineAccounts: number; activeSessions: number };
  accounts: Profile[];
  page: number;
  pages: number;
};

const labels = [
  ['totalAccounts','Contas cadastradas',UsersRound],
  ['students','Alunos',GraduationCap],
  ['onlineAccounts','Perfis online',CircleDot],
  ['activeSessions','Sessões válidas',ShieldCheck]
] as const;
const dateTime = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});

export function ManagerDashboard({accountMenu}:{accountMenu:ReactNode}) {
  const [requestedPage,setRequestedPage]=useState(1);
  const [revision,setRevision]=useState(0);
  const [data,setData]=useState<Dashboard>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(true);

  useEffect(()=>{document.title='Painel da gerência · Estudyng';},[]);
  useEffect(()=>{
    let current=true;
    let inFlight=false;
    const load=async()=>{
      if (inFlight) return;
      inFlight=true;
      try {
        const dashboard=await api<Dashboard>('manager/dashboard?page='+requestedPage);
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
  },[requestedPage,revision]);

  function changePage(page:number) {setBusy(true);setRequestedPage(page);}

  return <div className="shell manager-shell">
    <header className="topbar">
      <div className="topbar-inner manager-topbar">
        <a className="brand" href="#/gerente/painel"><span className="brand-icon"><BookOpen size={20}/></span><b>estudyng<span>.</span></b></a>
        <span className="manager-nav-label"><ShieldCheck size={16}/> Gerência</span>
        <div className="top-actions">{accountMenu}</div>
      </div>
    </header>
    <main className="content manager-content">
      <div className="page-heading">
        <div><h1>Painel da gerência</h1><p>Consulte as contas cadastradas e acompanhe quem está online.</p></div>
        <button type="button" className="btn" onClick={()=>{setBusy(true);setRevision(current=>current+1);}} disabled={busy}>
          <RefreshCw size={16} className={busy?'spin':undefined}/> Atualizar
        </button>
      </div>
      {error&&<p className="notice error-text" role="alert">{error}</p>}
      {!data&&busy&&<p role="status">Carregando perfis…</p>}
      {data&&<>
        <div className="manager-stats">
          {labels.map(([key,label,Icon])=><section className="panel manager-stat" key={key}>
            <span><Icon size={16}/>{label}</span><strong>{data.totals[key]}</strong>
          </section>)}
        </div>
        <section className="panel manager-profiles">
          <div className="manager-list-title">
            <h2>Perfis cadastrados</h2>
            <p>Online indica atividade nos últimos dois minutos.</p>
          </div>
          <div className="manager-table-scroll" tabIndex={0} role="region" aria-label="Tabela de perfis">
            <table>
              <thead><tr><th scope="col">Perfil</th><th scope="col">Tipo</th><th scope="col">Status</th><th scope="col">Sessões</th><th scope="col">Cadastro</th></tr></thead>
              <tbody>{data.accounts.map(profile=><tr key={profile.id}>
                <th scope="row"><strong>{profile.name}</strong><small>{profile.email}</small></th>
                <td>{profile.role==='manager'?'Gerente':'Aluno'}</td>
                <td><span className={profile.online?'manager-online':undefined}>{profile.online?'Online':'Offline'}</span></td>
                <td>{profile.sessions}</td>
                <td>{dateTime.format(profile.createdAt)}</td>
              </tr>)}
              {!data.accounts.length&&<tr><td colSpan={5}>Nenhum perfil cadastrado.</td></tr>}</tbody>
            </table>
          </div>
          {data.pages>1&&<nav className="manager-pagination" aria-label="Páginas dos perfis">
            <button type="button" className="btn" aria-label="Página anterior" disabled={data.page===1||busy} onClick={()=>changePage(data.page-1)}><ChevronLeft size={16}/></button>
            <span>Página {data.page} de {data.pages}</span>
            <button type="button" className="btn" aria-label="Próxima página" disabled={data.page===data.pages||busy} onClick={()=>changePage(data.page+1)}><ChevronRight size={16}/></button>
          </nav>}
        </section>
      </>}
    </main>
  </div>;
}
