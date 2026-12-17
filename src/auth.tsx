import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ArrowRight, BookOpen, ChevronDown, Eye, EyeOff, LogOut, UserRound } from 'lucide-react';
import { api, localEdition, StudyStorage } from './state';
import { Smoke } from './smoke';
import { ManagerDashboard } from './manager';
import { StudyHeroTexture, StudyLoader, useHeroPointer } from './design/study-motion';
import './auth.css';

export type Account = { id: string; name: string; email: string; role: 'student' | 'manager' };
type SessionResponse = { user: Account | null };
type Screen = 'checking' | 'unavailable' | 'ready';

const studentLogin = '#/entrar';
const studentSignup = '#/cadastro';
const managerLogin = '#/gerente/entrar';
const managerHome = '#/gerente/painel';
const isManagerPath = () => /^#\/gerente(?:\/|$)/.test(location.hash);
const authPath = () => isManagerPath() ? managerLogin : location.hash === studentSignup ? studentSignup : studentLogin;
const privateHome = '#/dashboard';
const sessionChangeKey = 'estudyng.session.changed';

function replaceHash(hash: string) {
  window.history.replaceState(null, '', hash);
  window.scrollTo(0, 0);
}

function notifyOtherTabs() {
  try { localStorage.setItem(sessionChangeKey,String(Date.now())); }
  catch { /* A sessão continua disponível se o navegador bloquear armazenamento. */ }
}

export function SessionGate({ children }: {
  children: (account?: Account, logout?: () => Promise<void>) => ReactNode;
}) {
  const [screen, setScreen] = useState<Screen>('checking');
  const [user, setUser] = useState<Account | null>(null);
  const [version, setVersion] = useState(0);
  const [entry, setEntry] = useState(authPath);
  const register = entry === studentSignup;
  const manager = entry === managerLogin;

  useEffect(() => {
    if (localEdition) return;
    let current = true;
    api<SessionResponse>('auth/session').then(session => {
      if (!current) return;
      if (session.user) {
        if (session.user.role==='manager') replaceHash(managerHome);
        else if (isManagerPath() || [studentLogin, studentSignup].includes(location.hash)) replaceHash(privateHome);
      } else {
        const target = authPath();
        replaceHash(target);
        setEntry(target);
      }
      setUser(session.user);
      setScreen('ready');
    }).catch(() => { if (current) setScreen('unavailable'); });
    return () => { current = false; };
  }, [version]);

  useEffect(() => {
    if (localEdition) return;
    const expired = () => {
      const target = user?.role==='manager' ? managerLogin : studentLogin;
      replaceHash(target);
      setEntry(target);
      setUser(null);
    };
    const switchRoute = () => {
      if (user) {
        if (user.role==='manager' && location.hash!==managerHome) replaceHash(managerHome);
        else if (user.role==='student' && (isManagerPath() || [studentLogin, studentSignup].includes(location.hash))) location.hash = privateHome;
      } else {
        const target = authPath();
        if (location.hash !== target) replaceHash(target);
        setEntry(target);
      }
    };
    const syncSession = (event: StorageEvent) => {
      if (event.key !== sessionChangeKey) return;
      setScreen('checking');
      setVersion(current=>current+1);
    };
    window.addEventListener('estudyng.session.expired', expired);
    window.addEventListener('hashchange', switchRoute);
    window.addEventListener('storage', syncSession);
    return () => {
      window.removeEventListener('estudyng.session.expired', expired);
      window.removeEventListener('hashchange', switchRoute);
      window.removeEventListener('storage', syncSession);
    };
  }, [user]);

  useEffect(() => {
    if (!localEdition && !user) document.title = (register ? 'Criar conta' : manager ? 'Gerência' : 'Entrar') + ' · Estudyng';
  }, [register, manager, user]);

  useEffect(() => {
    if (!user) return;
    let current = true;
    const heartbeat = () => {
      if (document.visibilityState!=='visible') return;
      api<SessionResponse>('auth/session').then(session => {
        if (current && session.user?.id!==user.id) {
          setScreen('checking');
          setVersion(version=>version+1);
        }
      }).catch(()=>{});
    };
    const timer = window.setInterval(heartbeat, 30_000);
    document.addEventListener('visibilitychange', heartbeat);
    return () => {
      current=false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', heartbeat);
    };
  }, [user]);

  if (localEdition) return children();
  if (screen !== 'ready') return <main className="auth-check">
    <Brand/>
    {screen === 'checking'
      ? <p role="status"><StudyLoader variant="dots"/> Verificando sua sessão…</p>
      : <><p role="alert">Não foi possível verificar sua sessão.</p><button className="btn" type="button" onClick={() => {
        setScreen('checking');
        setVersion(current => current + 1);
      }}>Tentar novamente</button></>}
  </main>;

  async function login(values: Record<string, string>) {
    const session = await api<{user:Account}>(register?'auth/register':'auth/login',{...values,role:manager?'manager':'student'});
    replaceHash(session.user.role==='manager' ? managerHome : privateHome);
    setUser(session.user);
    notifyOtherTabs();
  }

  async function logout() {
    await api<SessionResponse>('auth/logout',{});
    window.dispatchEvent(new Event('estudyng.session.expired'));
    notifyOtherTabs();
  }

  if (user?.role==='manager') return <ManagerDashboard accountMenu={<AccountMenu account={user} logout={logout}/>}/>;
  return user
    ? <StudyStorage.Provider value={'javalab.account.'+user.id+'.'} key={user.id}>{children(user, logout)}</StudyStorage.Provider>
    : <AuthPage entry={entry} onSubmit={login}/>;
}

function Brand() {
  return <span className="auth-brand"><span><BookOpen size={21} strokeWidth={2.2}/></span><b>estudyng<i>.</i></b></span>;
}

function PasswordField({ name, label, newPassword }: {name: string; label: string; newPassword: boolean}) {
  const [visible, setVisible] = useState(false);
  return <label className="auth-field">
    {label}
    <span className="auth-password">
      <input name={name} type={visible?'text':'password'} autoComplete={newPassword?'new-password':'current-password'}
        maxLength={128} minLength={newPassword?8:undefined} required placeholder={newPassword?'Pelo menos 8 caracteres':'Sua senha'}/>
      <button type="button" aria-label={(visible?'Ocultar ':'Mostrar ')+label.toLowerCase()} aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible?<EyeOff size={19}/>:<Eye size={19}/>}
      </button>
    </span>
  </label>;
}

type AuthSubmit = (fields: Record<string,string>)=>Promise<void>;

function AuthPage({entry,onSubmit}: {entry:string; onSubmit:AuthSubmit}) {
  const hero=useHeroPointer();
  const page=useRef<HTMLElement>(null);
  const lastEntry=useRef(entry);
  useEffect(()=>{
    if (lastEntry.current===entry) return;
    lastEntry.current=entry;
    page.current?.querySelector<HTMLElement>('#auth-title')?.focus({preventScroll:true});
  },[entry]);

  return <main className="auth-page" ref={page}>
    <div className="auth-layout">
      <aside className="auth-visual" ref={hero} data-hero-motion aria-label="Estudyng">
        <Smoke/>
        <div className="studio-hero-art auth-book" aria-hidden="true"/>
        <StudyHeroTexture/>
        <Brand/>
        <p><span>Aprenda no</span>{' '}<span>seu <em>ritmo.</em></span></p>
      </aside>
      <AuthForm key={entry} register={entry===studentSignup} manager={entry===managerLogin} onSubmit={onSubmit}/>
    </div>
  </main>;
}

function AuthForm({register,manager,onSubmit}: {register:boolean; manager:boolean; onSubmit:AuthSubmit}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const inFlight=useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const values=Object.fromEntries(Array.from(new FormData(event.currentTarget),([name,value])=>[name,String(value)]));
    setError('');
    if (register && values.password!==values.confirmation) {
      setError('As senhas precisam ser iguais.');
      return;
    }
    inFlight.current=true;
    setBusy(true);
    try { await onSubmit(values); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível continuar. Tente novamente.'); }
    finally { inFlight.current=false;setBusy(false); }
  }

  return <section className="auth-pane" aria-labelledby="auth-title">
        <nav className="auth-entry" aria-label="Tipo de acesso">
          <a href={studentLogin} aria-current={!manager?'page':undefined}>Aluno</a>
          <a href={managerLogin} aria-current={manager?'page':undefined}>Gerente</a>
        </nav>
        <h1 id="auth-title" tabIndex={-1}>{register?'Crie sua conta de aluno':manager?'Acesso de gerente':'Entre como aluno'}</h1>
        <p>{register?'Comece a estudar e acompanhe seu progresso.':manager?'Consulte as contas e as sessões do Estudyng.':'Retome seus estudos de onde parou.'}</p>
        <form className="auth-form" onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={busy}>
            {register&&<label className="auth-field">Nome<input name="name" autoComplete="name" minLength={2} maxLength={80} required placeholder="Seu nome"/></label>}
            <label className="auth-field">E-mail<input name="email" type="email" autoComplete="email" maxLength={254} required placeholder="voce@exemplo.com"/></label>
            <PasswordField name="password" label="Senha" newPassword={register}/>
            {register&&<PasswordField name="confirmation" label="Confirmar senha" newPassword/>}
            {error&&<p className="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit">
              {busy?<><StudyLoader variant="dots"/> {register?'Criando conta…':'Entrando…'}</>
                :<>{register?'Criar conta':'Entrar'} <ArrowRight size={18}/></>}
            </button>
          </fieldset>
        </form>
        {!manager&&<p className="auth-switch">{register?'Já tem conta?':'Ainda não tem conta?'}{' '}
          {busy ? <span>{register?'Entrar':'Criar conta'}</span>
            : <a href={register?'#/entrar':'#/cadastro'}>{register?'Entrar':'Criar conta'}</a>}
        </p>}
      </section>;
}

export function AccountMenu({account,logout}: {account: Account; logout: () => Promise<void>}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const menu=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    const close=(event: PointerEvent)=>{
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open=false;
    };
    document.addEventListener('pointerdown',close);
    return ()=>document.removeEventListener('pointerdown',close);
  },[]);
  return <details className="account-menu" ref={menu} onKeyDown={event=>{
    if (event.key==='Escape'&&event.currentTarget.open) {
      event.currentTarget.open=false;
      event.currentTarget.querySelector('summary')?.focus();
    }
  }}>
    <summary aria-label={'Conta de '+account.name}><UserRound size={16}/><span>{account.name}</span><ChevronDown size={13}/></summary>
    <div className="account-dropdown">
      <strong>{account.name}</strong><small>{account.email}</small>
      {error&&<p className="error-text" role="alert">{error}</p>}
      <button className="btn" type="button" disabled={busy} onClick={async()=>{
        setError('');setBusy(true);
        try { await logout(); }
        catch { setError('Não foi possível sair. Tente novamente.');setBusy(false); }
      }}><LogOut size={16}/>{busy?'Saindo…':'Sair'}</button>
    </div>
  </details>;
}
