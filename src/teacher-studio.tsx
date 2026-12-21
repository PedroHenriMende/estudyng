import { useEffect, useState } from 'react';
import { ArrowRight, GraduationCap, Presentation } from 'lucide-react';
import { AccountMenu } from './auth';
import type { Account } from './auth';
import { AppearanceMenu, ThemeToggle, useAppearance } from './appearance';
import { MaterialStudio } from './material-studio';
import { TeacherTutor } from './teacher-tutor';

const pages=[['tutor','Tutor'],['apresentacoes','Apresentações'],['materiais','Materiais'],['provas','Provas'],['sala','Sala 3D']] as const;

export function TeacherStudio({account,logout,onProfile}:{account:Account;logout:()=>Promise<void>;onProfile:(account:Account)=>void}) {
  const {t}=useAppearance();
  const [route,setRoute]=useState(()=>location.hash);
  const [path,query]=route.split('?');
  const view=pages.find(([id])=>path==='#/professor/'+id)?.[0]??'materiais';
  const classroom=view==='sala';
  const requested=new URLSearchParams(query).get('apresentacao')??undefined;
  useEffect(()=>{
    function update(){setRoute(location.hash);}
    window.addEventListener('hashchange',update);
    return()=>window.removeEventListener('hashchange',update);
  },[]);
  useEffect(()=>{
    document.title=(classroom?t('Sala de aula 3D','3D classroom'):t('Estúdio do professor','Teacher studio'))+' · Estudyng';
    window.scrollTo(0,0);
  },[classroom,view]);

  return <div className="shell teacher-area">
    <header className="topbar"><div className="topbar-inner">
      <a className="brand" href="#/professor"><span className="brand-icon"><GraduationCap size={20}/></span><b>estudyng<span>.</span></b></a>
      <nav className="top-nav teacher-nav" aria-label={t('Área do professor','Teacher workspace')}>
        {pages.map(([id,label])=><a key={id} className={'nav-item'+(view===id?' selected':'')} aria-current={view===id?'page':undefined} href={'#/professor/'+id}>{label}</a>)}
      </nav>
      <div className="top-actions"><AppearanceMenu/><ThemeToggle/><AccountMenu account={account} logout={logout} onProfile={onProfile}/></div>
    </div></header>
    <main className="content teacher-content">
      {path==='#/professor'&&<section className="teacher-corridor" aria-labelledby="teacher-title">
        <div aria-hidden="true"><i/><i/><i/><i/></div>
        <h1 id="teacher-title">{t('Estúdio do professor','Teacher studio')}</h1>
        <p>{t('Prepare o material de uma aula e ensaie a apresentação da perspectiva de um aluno.','Prepare your lessons and rehearse presentations from a student’s perspective.')}</p>
        <a className="btn primary" href="#/professor/sala"><Presentation size={18}/>{t('Entrar na sala 3D','Open the 3D classroom')}<ArrowRight size={17}/></a>
      </section>}
      {view==='tutor'?<TeacherTutor/>:<MaterialStudio key={view} teacher classroom={classroom} classroomDeck={requested}
        teacherView={view==='sala'?'apresentacoes':view}/>}
    </main>
  </div>;
}
