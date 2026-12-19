import { useEffect, useState } from 'react';
import { ArrowRight, GraduationCap, Presentation } from 'lucide-react';
import { AccountMenu } from './auth';
import type { Account } from './auth';
import { AppearanceMenu, ThemeToggle, useAppearance } from './appearance';
import { MaterialStudio } from './material-studio';

export function TeacherStudio({account,logout,onProfile}:{account:Account;logout:()=>Promise<void>;onProfile:(account:Account)=>void}) {
  const {t}=useAppearance();
  const [route,setRoute]=useState(()=>location.hash);
  const [path,query]=route.split('?');
  const classroom=path==='#/professor/sala';
  const requested=new URLSearchParams(query).get('apresentacao')??undefined;
  useEffect(()=>{
    function update(){setRoute(location.hash);}
    window.addEventListener('hashchange',update);
    return()=>window.removeEventListener('hashchange',update);
  },[]);
  useEffect(()=>{
    document.title=(classroom?t('Sala de aula 3D','3D classroom'):t('Estúdio do professor','Teacher studio'))+' · Estudyng';
    window.scrollTo(0,0);
  },[classroom]);

  return <div className="shell teacher-area">
    <header className="topbar"><div className="topbar-inner">
      <a className="brand" href="#/professor"><span className="brand-icon"><GraduationCap size={20}/></span><b>estudyng<span>.</span></b></a>
      <nav className="top-nav teacher-nav" aria-label={t('Área do professor','Teacher workspace')}>
        <a className={'nav-item'+(!classroom?' selected':'')} aria-current={!classroom?'page':undefined} href="#/professor"><GraduationCap size={17}/>{t('Materiais','Materials')}</a>
        <a className={'nav-item'+(classroom?' selected':'')} aria-current={classroom?'page':undefined} href="#/professor/sala"><Presentation size={17}/>{t('Sala 3D','3D classroom')}</a>
      </nav>
      <div className="top-actions"><AppearanceMenu/><ThemeToggle/><AccountMenu account={account} logout={logout} onProfile={onProfile}/></div>
    </div></header>
    <main className="content teacher-content">
      {!classroom&&<section className="teacher-corridor" aria-labelledby="teacher-title">
        <div aria-hidden="true"><i/><i/><i/><i/></div>
        <h1 id="teacher-title">{t('Estúdio do professor','Teacher studio')}</h1>
        <p>{t('Prepare o material de uma aula e ensaie a apresentação da perspectiva de um aluno.','Prepare your lessons and rehearse presentations from a student’s perspective.')}</p>
        <a className="btn primary" href="#/professor/sala"><Presentation size={18}/>{t('Entrar na sala 3D','Open the 3D classroom')}<ArrowRight size={17}/></a>
      </section>}
      <MaterialStudio teacher classroom={classroom} classroomDeck={requested}/>
    </main>
  </div>;
}
