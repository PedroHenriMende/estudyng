import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight, BookOpen, Gamepad2, Layers3, MessageCircle } from 'lucide-react';
import './immersive-study.css';
import { useAppearance } from '../appearance';

const CONTENT={
  title:'O que vamos estudar hoje?',
  description:'Tire uma dúvida, monte uma trilha ou faça uma pausa para jogar.',
  chapters:[
    {id:'tutor',title:'Tutor',description:'Entenda um assunto com a IA.',href:'#/dashboard/tutor',icon:MessageCircle},
    {id:'tracks',title:'Trilhas',description:'Organize o que você quer aprender.',href:'#/dashboard/projetos',icon:Layers3},
    {id:'games',title:'Jogos',description:'Faça uma pausa entre os estudos.',href:'#/jogos',icon:Gamepad2}
  ]
} as const;

const clamp=(value:number)=>Math.max(0,Math.min(1,value));
function ease(value:number) {
  const bounded=clamp(value);
  return bounded*bounded*(3-2*bounded);
}

export function ImmersiveStudy() {
  const {reduced}=useAppearance();
  const section=useRef<HTMLElement>(null);
  const panel=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const root=section.current, pinned=panel.current;
    if(!root||!pinned||!CSS.supports('transform-style','preserve-3d'))return;
    const motion=matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 540px)');
    const topbar=root.closest('.shell')?.querySelector<HTMLElement>('.topbar');
    let frame=0;
    const render=()=>{
      frame=0;
      const bounds=root.getBoundingClientRect();
      if(bounds.bottom<0||bounds.top>innerHeight)return;
      const run=Math.max(1,root.offsetHeight-pinned.offsetHeight);
      const position=clamp((parseFloat(getComputedStyle(pinned).top)-bounds.top)/run);
      const opening=ease(position/.43);
      root.style.setProperty('--book-open',`${-172*opening}deg`);
      root.style.setProperty('--book-turn',`${-13+16*opening}deg`);
      root.style.setProperty('--book-travel',`${22-22*opening}%`);
      root.style.setProperty('--book-read',String(ease((position-.04)/.45)));
      root.dataset.chapter=CONTENT.chapters[position<.53?0:position<.76?1:2].id;
    };
    const queue=()=>{if(!frame)frame=requestAnimationFrame(render);};
    const sizeHeader=()=>{
      if(topbar)root.style.setProperty('--immersive-top',`${topbar.offsetHeight+8}px`);
      if(motion.matches)queue();
    };
    const headerObserver=topbar&&typeof ResizeObserver!=='undefined'?new ResizeObserver(sizeHeader):null;
    if(topbar)headerObserver?.observe(topbar);
    const sync=()=>{
      if(reduced||!motion.matches) {
        root.removeAttribute('data-motion');
        root.removeAttribute('data-chapter');
        for(const property of ['--book-open','--book-turn','--book-travel','--book-read'])root.style.removeProperty(property);
        cancelAnimationFrame(frame);frame=0;
      } else {root.dataset.motion='yes';queue();}
    };
    const onScroll=()=>{if(!reduced&&motion.matches)queue();};
    motion.addEventListener('change',sync);
    window.addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('resize',sizeHeader);
    sizeHeader();
    sync();
    return ()=>{
      cancelAnimationFrame(frame);
      motion.removeEventListener('change',sync);
      window.removeEventListener('scroll',onScroll);
      window.removeEventListener('resize',sizeHeader);
      headerObserver?.disconnect();
    };
  },[reduced]);

  return <section className="immersive-study" aria-labelledby="immersive-study-title" ref={section}>
    <div className="immersive-panel" ref={panel}>
      <div className="immersive-layout">
        <div className="immersive-copy">
          <h1 id="immersive-study-title">{CONTENT.title}</h1>
          <p>{CONTENT.description}</p>
          <a className="studio-start" href={CONTENT.chapters[0].href}>Começar a estudar <ArrowUpRight size={17}/></a>
          <span className="immersive-scroll" aria-hidden="true"><ArrowDown size={15}/> Role para abrir o livro</span>
        </div>
        <div className="immersive-scene" aria-hidden="true">
          <div className="immersive-plinth"/>
          <div className="immersive-book">
            <div className="immersive-paper">
              {CONTENT.chapters.map(({id,title,icon:Icon})=><div key={id} className="immersive-page-mark" data-page={id}><Icon/><strong>{title}</strong></div>)}
            </div>
            <div className="immersive-cover">
              <div className="immersive-cover-face"><BookOpen/><span>estudyng<b>.</b></span></div>
              <div className="immersive-cover-inside"><i/><i/><i/></div>
            </div>
          </div>
        </div>
      </div>
      <nav className="immersive-chapters" aria-label="Capítulos do Estudyng">
        {CONTENT.chapters.map(({id,title,description,href,icon:Icon})=><a key={id} data-link={id} href={href}>
          <Icon size={17} aria-hidden="true"/><span><strong>{title}</strong><small>{description}</small></span><ArrowUpRight size={16} aria-hidden="true"/>
        </a>)}
      </nav>
    </div>
  </section>;
}
