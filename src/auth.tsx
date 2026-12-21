import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ArrowRight, BookOpen, ChevronDown, Eye, EyeOff, LogOut, UserRound } from 'lucide-react';
import { api, localEdition, StudyStorage } from './state';
import { ManagerDashboard } from './manager';
import { StudyWaves } from './design/study-motion';
import { StudyGlobe } from './design/study-globe';
import { AccessGlass } from './design/access-glass';
import { AuthDots, AuthLoadingBar, RoleLoading } from './design/auth-loader';
import type { AccessRole } from './design/auth-loader';
import { AccountAvatar, ProfileDialog } from './profile';
import { AppearanceMenu, useAppearance } from './appearance';
import './auth.css';

export type Account = { id: string; name: string; email: string; role: 'student' | 'manager'; avatarIcon?:string; avatar?:string; teacherEnabled?:boolean; teacherMode?:boolean };
type SessionResponse = { user: Account | null; emailVerification?:boolean; passwordRecovery?:boolean; emailLogin?:boolean; googleLogin?:boolean };
type Screen = 'checking' | 'unavailable' | 'ready';

const studentLogin = '#/entrar';
const studentSignup = '#/cadastro';
const managerLogin = '#/gerente/entrar';
const managerHome = '#/gerente/painel';
const teacherLogin = '#/professor/entrar';
const teacherHome = '#/professor';
const isTeacherArea=(hash:string)=>/^#\/professor(?:\/(?:sala|tutor|apresentacoes|materiais|provas))?$/.test(hash.split('?')[0]);
const isTeacherLogin=(hash:string)=>hash.split('?')[0]===teacherLogin;
const isTeacherEntry=(hash:string)=>isTeacherLogin(hash)||new URLSearchParams(hash.split('?')[1]).get('perfil')==='professor';
const recoveryPath = '#/recuperar-senha';
const emailPath = '#/acesso-email';
const isManagerPath = () => /^#\/gerente(?:\/|$)/.test(location.hash);
const isSignup = (hash:string) => hash===studentSignup || hash.startsWith(studentSignup+'?');
const isRecovery = (hash:string) => hash===recoveryPath || hash.startsWith(recoveryPath+'?');
const isEmailAccess=(hash:string)=>hash===emailPath||hash.startsWith(emailPath+'?');
const authPath = () => isManagerPath() ? managerLogin : isSignup(location.hash)||isRecovery(location.hash)||isEmailAccess(location.hash)||isTeacherLogin(location.hash)||location.hash.startsWith(studentLogin+'?') ? location.hash : isTeacherArea(location.hash) ? teacherLogin : studentLogin;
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
  children: (account?: Account, logout?: () => Promise<void>, onProfile?: (account:Account)=>void) => ReactNode;
}) {
  const {t,reduced}=useAppearance();
  const [screen, setScreen] = useState<Screen>('checking');
  const [user, setUser] = useState<Account | null>(null);
  const [version, setVersion] = useState(0);
  const [entry, setEntry] = useState(authPath);
  const [emailVerification,setEmailVerification]=useState(false);
  const [passwordRecovery,setPasswordRecovery]=useState(false);
  const [emailLogin,setEmailLogin]=useState(false);
  const [googleLogin,setGoogleLogin]=useState(false);
  const [loadingRole,setLoadingRole]=useState<AccessRole>();
  const register = isSignup(entry);
  const manager = entry === managerLogin, teacher=isTeacherEntry(entry);

  useEffect(() => {
    if (localEdition) return;
    let current = true;
    api<SessionResponse>('auth/session').then(session => {
      if (!current) return;
      if (isRecovery(location.hash)||(!session.user&&(isEmailAccess(location.hash)||isTeacherLogin(location.hash)))) setEntry(location.hash);
      else if (session.user) {
        setEntry(studentLogin);
        if (session.user.role==='manager') replaceHash(managerHome);
        else if (session.user.teacherMode) {if(!isTeacherArea(location.hash))replaceHash(teacherHome);}
        else if (isTeacherArea(location.hash)||isTeacherLogin(location.hash)) { replaceHash(privateHome);setEntry(studentLogin); }
        else if (isManagerPath() || isSignup(location.hash) || location.hash===studentLogin) replaceHash(privateHome);
      } else {
        const target = authPath();
        replaceHash(target);
        setEntry(target);
      }
      setUser(session.user);
      setEmailVerification(Boolean(session.emailVerification));
      setPasswordRecovery(Boolean(session.passwordRecovery));
      setEmailLogin(Boolean(session.emailLogin));
      setGoogleLogin(Boolean(session.googleLogin));
      setScreen('ready');
    }).catch(() => { if (current) setScreen('unavailable'); });
    return () => { current = false; };
  }, [version]);

  useEffect(() => {
    if (localEdition) return;
    const expired = () => {
      const target = user?.role==='manager' ? managerLogin : user?.teacherMode ? teacherLogin : studentLogin;
      replaceHash(target);
      setEntry(target);
      setUser(null);
    };
    const switchRoute = () => {
      if (isRecovery(location.hash)||(!user&&(isEmailAccess(location.hash)||isTeacherLogin(location.hash)))) { setEntry(location.hash);return; }
      if (user) {
        if (user.role==='manager' && location.hash!==managerHome) replaceHash(managerHome);
        else if (user.teacherMode && !isTeacherArea(location.hash)) replaceHash(teacherHome);
        else if (!user.teacherMode && (isTeacherArea(location.hash)||isTeacherLogin(location.hash))) {location.hash=privateHome;setEntry(studentLogin);return;}
        else if (user.role==='student' && (isManagerPath() || isSignup(location.hash) || location.hash===studentLogin)) location.hash = privateHome;
        setEntry(studentLogin);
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
    if (!localEdition && (!user||isRecovery(entry)||teacher)) document.title = (isRecovery(entry)?'Recuperar senha':register ? 'Criar conta' : manager ? 'Gerência' : teacher ? 'Acesso de professor' : 'Entrar') + ' · Estudyng';
  }, [entry, register, manager, teacher, user]);

  useEffect(() => {
    if (!user) return;
    let current = true;
    const heartbeat = () => {
      if (document.visibilityState!=='visible') return;
      api<SessionResponse>('auth/session').then(session => {
        if (current && (session.user?.id!==user.id || session.user?.teacherMode!==user.teacherMode)) {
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
  const checkingRole=location.hash===managerHome?'manager':isTeacherArea(location.hash)?'teacher':
    location.hash.startsWith(privateHome)?'student':undefined;
  if(screen==='checking'&&checkingRole)return <RoleLoading role={checkingRole}/>;
  if (screen !== 'ready') return <main className={'auth-check'+(screen==='checking'?' auth-zip':'')} aria-busy={screen==='checking'}>
    <div className="auth-check-card">
    <Brand/>
    {screen === 'checking'
      ? <><AuthLoadingBar/><p role="status">{t('Verificando sua sessão…','Checking your session…')}</p></>
      : <><p role="alert">Não foi possível verificar sua sessão.</p><button className="btn" type="button" onClick={() => {
        setScreen('checking');
        setVersion(current => current + 1);
      }}>Tentar novamente</button></>}
    </div>
  </main>;

  async function enter(role:AccessRole, request:()=>Promise<{user:Account}>) {
    const started=performance.now();
    setLoadingRole(role);
    try {
      const {user}=await request();
      const remaining=520-(performance.now()-started);
      if(!reduced&&remaining>0)await new Promise(resolve=>window.setTimeout(resolve,remaining));
      replaceHash(user.role==='manager'?managerHome:user.teacherMode?teacherHome:privateHome);
      setEntry(studentLogin);
      setUser(user);
      notifyOtherTabs();
    } finally {
      setLoadingRole(undefined);
    }
  }

  function login(values: Record<string, string>) {
    const role=manager?'manager':teacher?'teacher':'student';
    return enter(role,()=>api<{user:Account}>(register?'auth/register':'auth/login',{...values,role}));
  }

  async function logout() {
    await api<SessionResponse>('auth/logout',{});
    window.dispatchEvent(new Event('estudyng.session.expired'));
    notifyOtherTabs();
  }

  if (!user || isRecovery(entry)) return <AuthPage entry={entry} emailVerification={emailVerification} passwordRecovery={passwordRecovery}
    emailLogin={emailLogin} googleLogin={googleLogin} loadingRole={loadingRole} onSubmit={login} onRecovered={()=>{setUser(null);notifyOtherTabs();}}
    onEmailLogin={token=>enter('student',()=>api<{user:Account}>('auth/loginLink',{token}))}/>;
  if (user.role==='manager') return <ManagerDashboard accountMenu={<AccountMenu account={user} logout={logout} onProfile={setUser}/>}/>;
  return <StudyStorage.Provider value={'javalab.account.'+user.id+'.'} key={user.id}>{children(user, logout, setUser)}</StudyStorage.Provider>;
}

function Brand() {
  return <span className="auth-brand"><span><BookOpen size={21} strokeWidth={2.2}/></span><b>estudyng<i>.</i></b></span>;
}

function PasswordField({ name, label, newPassword }: {name: string; label: string; newPassword: boolean}) {
  const {t}=useAppearance();
  const [visible, setVisible] = useState(false);
  return <label className="auth-field">
    {label}
    <span className="auth-password">
      <input name={name} type={visible?'text':'password'} autoComplete={newPassword?'new-password':'current-password'}
        maxLength={128} minLength={newPassword?8:undefined} required placeholder={newPassword?t('Pelo menos 8 caracteres','At least 8 characters'):t('Sua senha','Your password')}/>
      <button type="button" aria-label={(visible?t('Ocultar ','Hide '):t('Mostrar ','Show '))+label.toLowerCase()} aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible?<EyeOff size={19}/>:<Eye size={19}/>}
      </button>
    </span>
  </label>;
}

type AuthSubmit = (fields: Record<string,string>)=>Promise<void>;

function AuthPage({entry,emailVerification,passwordRecovery,emailLogin,googleLogin,loadingRole,onSubmit,onRecovered,onEmailLogin}: {
  entry:string; emailVerification:boolean; passwordRecovery:boolean; emailLogin:boolean; googleLogin:boolean; onSubmit:AuthSubmit; onRecovered:()=>void;
  loadingRole?:AccessRole; onEmailLogin:(token:string)=>Promise<void>;
}) {
  const {t}=useAppearance();
  const page=useRef<HTMLElement>(null);
  const lastEntry=useRef(entry);
  const recovery=isRecovery(entry);
  const byEmail=isEmailAccess(entry);
  const query=new URLSearchParams(entry.split('?')[1]??'');
  const manager=entry===managerLogin || (recovery&&query.get('gerencia')==='1');
  const teacher=isTeacherEntry(entry);
  useEffect(()=>{
    if (lastEntry.current===entry) return;
    lastEntry.current=entry;
    page.current?.querySelector<HTMLElement>('#auth-title')?.focus({preventScroll:true});
  },[entry]);

  return <main className="auth-page auth-fluid" ref={page}>
    <div className="auth-fluid-backdrop" aria-hidden="true"><StudyWaves variant="auth"/></div>
    <div className="auth-layout" inert={Boolean(loadingRole)}>
      <aside className="auth-visual" aria-label="Estudyng">
        <Brand/>
        <StudyGlobe/>
        <p><span>{t('Aprenda no','Learn at')}</span>{' '}<span>{t('seu','your own')} <em>{t('ritmo.','pace.')}</em></span></p>
      </aside>
      <section className="auth-pane" aria-labelledby="auth-title">
        <div className="auth-prefs"><AppearanceMenu/></div>
        {!recovery&&!byEmail&&<AccessGlass role={manager?'manager':teacher?'teacher':'student'} hrefs={{student:studentLogin,teacher:teacherLogin,manager:managerLogin}}/>}
        {recovery ? <RecoveryForm key={entry} token={query.get('token')} manager={manager} teacher={teacher} onRecovered={onRecovered}/>
          : byEmail ? <EmailAccessForm key={entry} token={query.get('token')} onLogin={onEmailLogin}/>
          : <AuthForm key={entry} register={isSignup(entry)} manager={manager} teacher={teacher} googleLogin={googleLogin} googleFailed={query.get('google')==='failed'} emailVerification={emailVerification} passwordRecovery={passwordRecovery}
            emailLogin={emailLogin} token={isSignup(entry) ? query.get('confirmar') : null} onSubmit={onSubmit}/>}
        <nav className="auth-legal" aria-label="Informações públicas"><a href="/sobre">Sobre</a><a href="/privacidade">Privacidade</a><a href="/termos">Termos de uso</a></nav>
      </section>
    </div>
    {loadingRole&&<RoleLoading role={loadingRole}/>}
  </main>;
}

function AuthForm({register,manager,teacher,googleLogin,googleFailed,emailVerification,passwordRecovery,emailLogin,token,onSubmit}: {
  register:boolean; manager:boolean; teacher:boolean; googleLogin:boolean; googleFailed:boolean; emailVerification:boolean; passwordRecovery:boolean; emailLogin:boolean; token:string|null; onSubmit:AuthSubmit;
}) {
  const {t}=useAppearance();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [sent,setSent]=useState(false);
  const inFlight=useRef(false);
  const requestEmail=register && emailVerification && token===null;
  const title=sent?t('Confira sua caixa de entrada','Check your inbox'):token!==null?t('Crie sua senha','Create your password'):register?(teacher?t('Cadastro de professor','Create a teacher account'):t('Cadastro de aluno','Create a student account')):manager?t('Acesso de gerente','Manager sign-in'):teacher?t('Entre como professor','Teacher sign-in'):t('Entre como aluno','Student sign-in');
  const description=sent?t('Confira sua caixa de entrada e o spam. Se o Gmail puder ser cadastrado, enviaremos o link.','Check your inbox and spam folder. If your Gmail is eligible, we will send a link.'):
    requestEmail?t('Informe seu Gmail para receber um link de confirmação.','Enter your Gmail address to receive a confirmation link.'):token!==null?t('Escolha seu nome e sua senha para concluir o cadastro.','Choose a name and password to finish signing up.'):
    register?t('Use seu Gmail para criar a conta.','Use your Gmail address to create an account.'):manager?t('Consulte as contas e a saúde do Estudyng.','Review accounts and system health.'):teacher?t('Prepare aulas e avaliações para sua turma.','Prepare lessons and assessments for your class.'):t('Retome seus estudos de onde parou.','Pick up where you left off.');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const values=Object.fromEntries(Array.from(new FormData(event.currentTarget),([name,value])=>[name,String(value)]));
    setError('');
    if (register && !requestEmail && values.password!==values.confirmation) {
      setError('As senhas precisam ser iguais.');
      return;
    }
    inFlight.current=true;
    setBusy(true);
    try {
      if (requestEmail) {
        await api('auth/requestEmail',{email:values.email,role:teacher?'teacher':'student'});
        setSent(true);
      } else await onSubmit(token===null?values:{...values,verificationToken:token});
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível continuar. Tente novamente.'); }
    finally { inFlight.current=false;setBusy(false); }
  }

  return <div className="auth-form-content">
        <h1 id="auth-title" tabIndex={-1}>{title}</h1>
        <p role={sent?'status':undefined}>{description}</p>
        {googleFailed&&<p className="auth-error" role="alert">Não foi possível entrar com o Google. Use uma conta Gmail ou confirme seu endereço pelo link de acesso do Estudyng.</p>}
        {sent ? <button className="auth-resend" type="button" onClick={()=>setSent(false)}>Usar outro e-mail ou reenviar</button> :
        <form className="auth-form" onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={busy}>
            {register&&!requestEmail&&<label className="auth-field">{t('Nome','Name')}<input name="name" autoComplete="name" minLength={2} maxLength={80} required placeholder={t('Seu nome','Your name')}/></label>}
            {token===null&&<label className="auth-field">{t('E-mail','Email')}<input name="email" type="email" autoComplete="email" maxLength={254} required placeholder={manager?'gerente@exemplo.com':'voce@gmail.com'}/></label>}
            {!requestEmail&&<PasswordField name="password" label={t('Senha','Password')} newPassword={register}/>}
            {!register&&passwordRecovery&&<a className="auth-forgot" href={recoveryPath+(manager?'?gerencia=1':teacher?'?perfil=professor':'')}>{t('Esqueci minha senha','Forgot my password')}</a>}
            {register&&!requestEmail&&<PasswordField name="confirmation" label={t('Confirmar senha','Confirm password')} newPassword/>}
            {error&&<p className="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit">
              {busy?<><AuthDots/> {requestEmail?t('Enviando confirmação…','Sending confirmation…'):register?t('Criando conta…','Creating account…'):t('Entrando…','Signing in…')}</>
                :<>{requestEmail?t('Enviar confirmação','Send confirmation'):register?t('Criar conta','Create account'):t('Entrar','Sign in')} <ArrowRight size={18}/></>}
            </button>
          </fieldset>
        </form>}
        {!manager&&googleLogin&&!sent&&token===null&&<a className="auth-google" href={'/api/auth/google'+(teacher?'?access=teacher':'')}>
          <GoogleLogo/> {t('Continuar com Google','Continue with Google')}</a>}
        {!register&&!manager&&!teacher&&emailLogin&&<a href={emailPath} className="auth-email-link btn">{t('Entrar com link por e-mail','Sign in with an email link')} <ArrowRight size={16}/></a>}
        {token!==null&&<p className="auth-switch"><a href={studentSignup}>Solicitar outro link</a></p>}
        {!manager&&<p className="auth-switch">{register?t('Já tem conta?','Already have an account?'):t('Ainda não tem conta?','Need an account?')}{' '}
          {busy ? <span>{register?'Entrar':'Criar conta'}</span>
            : <a href={register?(teacher?teacherLogin:studentLogin):studentSignup+(teacher?'?perfil=professor':'')}>{register?t('Entrar','Sign in'):t('Criar conta','Create account')}</a>}
        </p>}
      </div>;
}

function GoogleLogo() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.8 6-14.8z"/>
    <path fill="#34A853" d="M24 44c5.6 0 10.3-1.8 13.6-4.9l-6.7-5a12.3 12.3 0 0 1-18.3-6.4H5.7v5.2A20 20 0 0 0 24 44z"/>
    <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4v-5.2H5.7a20 20 0 0 0 0 17.8z"/>
    <path fill="#EA4335" d="M24 12.1c3 0 5.6 1 7.7 3l5.9-5.9A20 20 0 0 0 5.7 15.1l6.9 5.2A12.1 12.1 0 0 1 24 12.1z"/>
  </svg>;
}

function EmailAccessForm({token,onLogin}:{token:string|null;onLogin:(token:string)=>Promise<void>}) {
  const [sent,setSent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(busy)return;
    const email=new FormData(event.currentTarget).get('email');
    setBusy(true);setError('');
    try {
      if(token!==null)await onLogin(token);
      else {await api('auth/requestLoginLink',{email});setSent(true);}
    } catch(reason) {setError(reason instanceof Error?reason.message:'Não foi possível entrar.');}
    finally {setBusy(false);}
  }
  return <div className="auth-form-content"><h1 id="auth-title" tabIndex={-1}>{sent?'Confira sua caixa de entrada':token===null?'Entre com seu e-mail':'Confirme seu acesso'}</h1>
    {sent?<p role="status">Se o endereço estiver cadastrado, você receberá um link de acesso. Confira também o spam.</p>:
      <form className="auth-form" onSubmit={submit} aria-busy={busy}><fieldset disabled={busy}>
        {token===null&&<label className="auth-field">E-mail da conta<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>}
        {error&&<p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit">{busy?'Aguarde…':token===null?'Enviar link de acesso':'Entrar no Estudyng'}</button>
      </fieldset></form>}
    {token!==null&&<p className="auth-switch"><a href={emailPath}>Solicitar outro link</a></p>}
    <p className="auth-switch"><a href={studentLogin}>Voltar para o login</a></p>
  </div>;
}

function RecoveryForm({token,manager,teacher,onRecovered}: {token:string|null;manager:boolean;teacher:boolean;onRecovered:()=>void}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [done,setDone]=useState(false);
  const loginHref=manager?managerLogin:teacher?teacherLogin:studentLogin;
  const requestHref=recoveryPath+(manager?'?gerencia=1':teacher?'?perfil=professor':'');

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError('');
    try {
      if (token===null) await api('auth/requestReset',{email:data.email});
      else {
        await api('auth/resetPassword',{token,password:data.password,confirmation:data.confirmation});
        onRecovered();
      }
      setDone(true);
    } catch (reason) {setError(reason instanceof Error?reason.message:'Não foi possível continuar. Tente novamente.');}
    finally {setBusy(false);}
  }

  return <div className="auth-form-content">
    <h1 id="auth-title" tabIndex={-1}>{done?(token===null?'Confira sua caixa de entrada':'Senha atualizada'):token===null?'Recupere sua senha':'Escolha uma nova senha'}</h1>
    {done ? <p role="status">{token===null?'Se o e-mail estiver cadastrado, você receberá um link válido por 30 minutos. Confira também o spam.':'As sessões anteriores foram encerradas. Entre com a nova senha.'}</p>
      : <form className="auth-form" onSubmit={submit} aria-busy={busy}><fieldset disabled={busy}>
        {token===null?<label className="auth-field">E-mail da conta<input name="email" type="email" autoComplete="email" maxLength={254} required placeholder="voce@exemplo.com"/></label>
          : <><PasswordField name="password" label="Nova senha" newPassword/><PasswordField name="confirmation" label="Confirmar nova senha" newPassword/></>}
        {error&&<p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit">{busy?<><AuthDots/> Aguarde…</>:<>{token===null?'Enviar link':'Salvar nova senha'} <ArrowRight size={18}/></>}</button>
      </fieldset></form>}
    {token!==null&&!done&&<p className="auth-switch"><a href={requestHref}>Solicitar outro link</a></p>}
    <p className="auth-switch"><a href={loginHref}>Voltar para o login</a></p>
  </div>;
}

export function AccountMenu({account,logout,onProfile}: {account: Account; logout: () => Promise<void>;onProfile:(user:Account)=>void}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [editing,setEditing]=useState(false);
  const menu=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    const close=(event: PointerEvent)=>{
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open=false;
    };
    document.addEventListener('pointerdown',close);
    return ()=>document.removeEventListener('pointerdown',close);
  },[]);
  return <><details className="account-menu" ref={menu} onKeyDown={event=>{
    if (event.key==='Escape'&&event.currentTarget.open) {
      event.currentTarget.open=false;
      event.currentTarget.querySelector('summary')?.focus();
    }
  }}>
    <summary aria-label={'Conta de '+account.name}><AccountAvatar avatar={account.avatar} icon={account.avatarIcon}/><span>{account.name}</span><ChevronDown size={13}/></summary>
    <div className="account-dropdown">
      <strong>{account.name}</strong><small>{account.email}</small>
      {error&&<p className="error-text" role="alert">{error}</p>}
      <button className="btn" type="button" onClick={()=>{if(menu.current)menu.current.open=false;setEditing(true);}}><UserRound size={16}/> Editar perfil</button>
      <button className="btn" type="button" disabled={busy} onClick={async()=>{
        setError('');setBusy(true);
        try { await logout(); }
        catch { setError('Não foi possível sair. Tente novamente.');setBusy(false); }
      }}><LogOut size={16}/>{busy?'Saindo…':'Sair'}</button>
    </div>
  </details>{editing&&<ProfileDialog account={account} onSave={onProfile} close={()=>{setEditing(false);menu.current?.querySelector('summary')?.focus();}}/>}</>;
}
