import { useRef } from 'react';
import { GraduationCap, Presentation, ShieldCheck } from 'lucide-react';
import { useAppearance } from '../appearance';

type Gesture = { id:number; start:number; dragging:boolean };

type AccessRole='student'|'teacher'|'manager';
const links=[['student','Aluno','Student',GraduationCap],['teacher','Professor','Teacher',Presentation],['manager','Gerente','Manager',ShieldCheck]] as const;

export function AccessGlass({role,hrefs}:{role:AccessRole;hrefs:Record<AccessRole,string>}) {
  const {t}=useAppearance();
  const gesture=useRef<Gesture|null>(null);
  const suppressClick=useRef(false);
  const target=(nav:HTMLElement,x:number)=>{
    const bounds=nav.getBoundingClientRect();
    return Math.max(0,Math.min(2,(x-bounds.left)/(bounds.width/3)-.5));
  };
  function clear(nav:HTMLElement) {
    gesture.current=null;
    delete nav.dataset.dragging;
    nav.style.removeProperty('--glass-drag');
  }

  return <nav className="auth-entry" aria-label="Tipo de acesso" data-role={role}
    onPointerDown={event=>{
      if (event.button!==0 || !event.isPrimary) return;
      suppressClick.current=false;
      gesture.current={id:event.pointerId,start:event.clientX,dragging:false};
    }}
    onPointerMove={event=>{
      const active=gesture.current;
      if (!active || active.id!==event.pointerId) return;
      const nav=event.currentTarget;
      if (!active.dragging) {
        if (Math.abs(event.clientX-active.start)<7) return;
        active.dragging=true;
        nav.setPointerCapture(event.pointerId);
        nav.dataset.dragging='';
      }
      nav.style.setProperty('--glass-drag',`${target(nav,event.clientX)*100}%`);
    }}
    onPointerUp={event=>{
      const active=gesture.current;
      if (!active || active.id!==event.pointerId) return;
      const nav=event.currentTarget;
      if (active.dragging) {
        suppressClick.current=true;
        const next=links[Math.round(target(nav,event.clientX))][0];
        if (next!==role) {
          nav.dataset.role=next;
          location.hash=hrefs[next];
        }
      }
      clear(nav);
    }}
    onPointerCancel={event=>clear(event.currentTarget)}
    onLostPointerCapture={event=>clear(event.currentTarget)}
    onPointerLeave={event=>{if (!gesture.current?.dragging) clear(event.currentTarget);}}
    onClickCapture={event=>{
      if (suppressClick.current && event.detail!==0) event.preventDefault();
      suppressClick.current=false;
    }}>
    <span className="auth-entry-lens" aria-hidden="true"/>
    {links.map(([id,pt,en,Icon])=><a key={id} href={hrefs[id]} aria-current={role===id?'page':undefined}><Icon size={21} strokeWidth={1.9} aria-hidden="true"/>{t(pt,en)}</a>)}
  </nav>;
}
