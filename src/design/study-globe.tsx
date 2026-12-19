import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import land from './assets/earth-dots.json';
import './study-globe.css';
import { useAppearance } from '../appearance';

const radians=Math.PI/180;
const tilt=12*radians;
const vector=(longitude:number,latitude:number)=>{
  const lon=longitude*radians, lat=latitude*radians;
  return [Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon)];
};
const dots=land.map(([lon,lat])=>vector(lon,lat));
const grid=[...Array.from({length:9},(_,i)=>Array.from({length:91},(_,j)=>vector(j*4-180,i*18-72))),
  ...Array.from({length:12},(_,i)=>Array.from({length:46},(_,j)=>vector(i*30,j*4-90)))];

export function StudyGlobe() {
  const appearance=useAppearance();
  const ref=useRef<HTMLCanvasElement>(null);
  const angle=useRef(.65);
  const drag=useRef<number|null>(null);
  const drawNow=useRef<()=>void>(()=>{});
  const [paused,setPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [enhanced,setEnhanced]=useState(false);

  useEffect(()=>{
    const canvas=ref.current;
    const context=canvas?.getContext('2d');
    if (!canvas||!context) return;
    const element=canvas;
    const ctx=context;
    let frame=0, last=0;
    let visible=typeof IntersectionObserver==='undefined';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const shadeColors=()=>['halo','mid','dark','accent'].map(token=>getComputedStyle(element).getPropertyValue('--identity-'+token).trim());
    let colors:string[]=[];

    function draw() {
      const size=element.clientWidth;
      if (!size) return;
      const scale=Math.min(devicePixelRatio,2);
      const px=Math.round(size*scale);
      if(element.width!==px||element.height!==px) element.width=element.height=px;
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.clearRect(0,0,size,size);
      const mid=size/2, radius=mid*.87;
      const sine=Math.sin(angle.current), cosine=Math.cos(angle.current);
      const sinTilt=Math.sin(tilt), cosTilt=Math.cos(tilt);
      const project=([x,y,z]:number[])=>{
        const rotated=z*cosine-x*sine;
        return [mid+radius*(x*cosine+z*sine),mid-radius*(y*cosTilt-rotated*sinTilt),y*sinTilt+rotated*cosTilt];
      };
      const shade=ctx.createRadialGradient(mid*.68,mid*.64,radius*.04,mid,mid,radius);
      const [halo,middle,dark,accent]=colors.length?colors:(colors=shadeColors());
      shade.addColorStop(0,halo);shade.addColorStop(.50,middle);shade.addColorStop(1,dark);
      ctx.beginPath();ctx.arc(mid,mid,radius,0,2*Math.PI);ctx.fillStyle=shade;ctx.fill();
      ctx.lineWidth=1;ctx.strokeStyle=accent+'a8';ctx.stroke();
      ctx.lineWidth=.65;ctx.strokeStyle=accent+'36';
      for(const line of grid) {
        ctx.beginPath();
        let drawing=false;
        for(const vertex of line) {
          const [x,y,depth]=project(vertex);
          if(depth<0){drawing=false;continue;}
          if(drawing)ctx.lineTo(x,y);else ctx.moveTo(x,y);
          drawing=true;
        }
        ctx.stroke();
      }
      ctx.fillStyle=accent;
      for(const dot of dots) {
        const [x,y,depth]=project(dot);
        if(depth<=0)continue;
        ctx.globalAlpha=.22+depth*.68;
        ctx.beginPath();ctx.arc(x,y,Math.max(.8,size*.0032)*(.65+depth*.35),0,2*Math.PI);ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    function tick(ms:number) {
      if(last && drag.current===null) angle.current+=Math.min(ms-last,48)*.00017;
      last=ms;
      draw();frame=requestAnimationFrame(tick);
    }
    function update() {
      cancelAnimationFrame(frame);last=0;
      if(visible&&!document.hidden&&!paused&&!reduced.matches&&!appearance.reduced)frame=requestAnimationFrame(tick);
    }
    const resize=new ResizeObserver(draw);
    const visibility=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();});
    drawNow.current=draw;resize.observe(element);visibility?.observe(element);
    reduced.addEventListener('change',update);document.addEventListener('visibilitychange',update);
    const paint=requestAnimationFrame(()=>{draw();setEnhanced(true);update();});
    return ()=>{
      cancelAnimationFrame(paint);cancelAnimationFrame(frame);resize.disconnect();visibility?.disconnect();
      reduced.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);
    };
  },[paused,appearance.reduced,appearance.preferences.palette]);

  function rotate(amount:number) {angle.current+=amount; drawNow.current();}

  return <div className="study-globe" data-globe-ready={enhanced} role="group" aria-label="Planeta interativo">
    <canvas ref={ref} aria-hidden="true" onPointerDown={event=>{
      if (event.button!==0||appearance.reduced) return;
      drag.current=event.clientX;event.currentTarget.setPointerCapture(event.pointerId);
    }} onPointerMove={event=>{
      if (drag.current===null) return;
      rotate((event.clientX-drag.current)*.012);drag.current=event.clientX;
    }} onLostPointerCapture={()=>{drag.current=null;}}/>
    {enhanced&&!appearance.reduced&&<div className="study-globe-controls">
      <button type="button" aria-label="Girar planeta à esquerda" onClick={()=>rotate(-.35)}><ChevronLeft size={17}/></button>
      <button type="button" className="globe-play" aria-label={paused?'Ativar rotação automática':'Pausar rotação automática'}
        onClick={()=>setPaused(!paused)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>
      <button type="button" aria-label="Girar planeta à direita" onClick={()=>rotate(.35)}><ChevronRight size={17}/></button>
    </div>}
  </div>;
}
