import { useRef } from 'react';
import { GraduationCap, ShieldCheck } from 'lucide-react';

type Gesture = { id:number; start:number; dragging:boolean };

export function AccessGlass({manager,studentHref,managerHref}:{manager:boolean;studentHref:string;managerHref:string}) {
  const gesture=useRef<Gesture|null>(null);
  const suppressClick=useRef(false);
  const target=(nav:HTMLElement,x:number)=>{
    const bounds=nav.getBoundingClientRect();
    return Math.max(0,Math.min(1,(x-bounds.left-bounds.width*.25)/(bounds.width*.5)));
  };
  function clear(nav:HTMLElement) {
    gesture.current=null;
    delete nav.dataset.dragging;
    nav.style.removeProperty('--glass-drag');
  }

  return <nav className="auth-entry" aria-label="Tipo de acesso" data-role={manager?'manager':'student'}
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
        const next=target(nav,event.clientX)>=.5;
        if (next!==manager) {
          nav.dataset.role=next?'manager':'student';
          location.hash=next?managerHref:studentHref;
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
    <a href={studentHref} aria-current={!manager?'page':undefined}><GraduationCap size={21} strokeWidth={1.9} aria-hidden="true"/>Aluno</a>
    <a href={managerHref} aria-current={manager?'page':undefined}><ShieldCheck size={20} strokeWidth={1.9} aria-hidden="true"/>Gerente</a>
  </nav>;
}
