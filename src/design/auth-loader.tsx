import type { CSSProperties } from 'react';
import { BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import { useAppearance } from '../appearance';

export type AccessRole='student'|'teacher'|'manager';

// Adapted from Yash Bavadiya's Loader set (MIT). See XEVRION-LICENSE.
export function AuthDots() {
  return <span className="auth-loader-dots" aria-hidden="true">{[0,1,2].map(index=>
    <span key={index} style={{'--loader-delay':`${-.5*index}s`,'--loader-slot':`${14*index}px`} as CSSProperties}><i/></span>
  )}</span>;
}

export function AuthLoadingBar() {
  return <span className="auth-loader-track" aria-hidden="true"><i/></span>;
}

export function RoleLoading({role}:{role:AccessRole}) {
  const {t}=useAppearance();
  const Icon=role==='manager'?ShieldCheck:role==='teacher'?GraduationCap:BookOpen;
  const title=role==='manager'?t('Abrindo o painel da gerência','Opening the manager dashboard'):
    role==='teacher'?t('Preparando o estúdio do professor','Preparing your teaching studio'):t('Abrindo seu espaço de estudo','Opening your study space');
  return <div className="role-loading" data-access-role={role} role="status" aria-atomic="true">
    <div className="role-loading-art" aria-hidden="true"><i/><i/><i/><Icon size={39} strokeWidth={1.6}/></div>
    <p>{title}</p>
  </div>;
}
