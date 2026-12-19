import { useEffect, useRef } from 'react';
import { Atom, BookOpen, Calculator, Code2, Globe2, Shapes } from 'lucide-react';
import { useAppearance } from '../appearance';

const vertex = `attribute vec2 point; void main(){gl_Position=vec4(point,0.,1.);}`;
const fragment = `precision mediump float;
uniform vec2 resolution;
uniform float time;
void main(){
  vec2 p=gl_FragCoord.xy/resolution;
  float y=p.y+0.16*sin(p.x*7.5-time*.65)+0.09*sin(p.x*12.+time*.4);
  float ridge=pow(.5+.5*cos(y*21.+p.x*2.),7.);
  float halo=exp(-2.8*length((p-vec2(.8,.56))*vec2(1.,1.22)));
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  vec3 color=mix(vec3(.045,.087,.058),vec3(.34,.55,.19),halo*.65);
  color+=vec3(.47,.76,.29)*(ridge*.26+grain*.036)*smoothstep(.25,.82,p.x);
  gl_FragColor=vec4(color,1.);
}`;

const authFragment = `precision mediump float;
uniform vec2 resolution;
uniform float time;
uniform vec3 shadow;
uniform vec3 pigment;
uniform vec3 glow;
void main(){
  vec2 p=gl_FragCoord.xy/resolution;
  float x=p.x;
  float drift=time*.19;
  float sway=sin(x*6.7-drift)*.22 + sin(x*13.+drift*1.4)*.09;
  float curve=p.y-.54+sway+(x-.5)*.31;
  float fold=curve+sin(p.y*10.+x*7.-drift*1.5)*.064;
  float ribbon=exp(-abs(fold)*8.4);
  float seam=pow(.5+.5*cos(fold*58.+sin(x*17.+drift)*.7),8.);
  float sheen=pow(.5+.5*sin(x*8.+p.y*5.+drift),2.);
  float halo=exp(-length((p-vec2(.38,.62))*vec2(1.4,1.8))*2.);
  vec3 color=mix(shadow,pigment,clamp(.12+halo*.43+ribbon*.41,0.,1.));
  color=mix(color,glow,ribbon*(.24+sheen*.21+seam*.16));
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor=vec4(color+grain*.023,1.);
}`;

function makeShader(gl:WebGLRenderingContext,type:number,source:string) {
  const shader=gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader,source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function StudyWaves({variant='standard'}:{variant?:'standard'|'auth'}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const {reduced,preferences}=useAppearance();
  useEffect(()=>{
    const canvas=ref.current;
    if (!canvas || reduced || typeof IntersectionObserver==='undefined') return;
    const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
    if (!gl) return;
    const vs=makeShader(gl,gl.VERTEX_SHADER,vertex);
    const fs=makeShader(gl,gl.FRAGMENT_SHADER,variant==='auth'?authFragment:fragment);
    const program=gl.createProgram();
    const buffer=gl.createBuffer();
    if (!vs || !fs || !program || !buffer) return;
    gl.attachShader(program,vs);
    gl.attachShader(program,fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const point=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    const size=gl.getUniformLocation(program,'resolution');
    const time=gl.getUniformLocation(program,'time');
    let frame=0;
    let visible=false;
    let failed=false;
    let themed=false;
    function update() {
      cancelAnimationFrame(frame);
      frame=0;
      if (visible&&!failed&&!document.hidden) frame=requestAnimationFrame(draw);
      else if (canvas) canvas.style.visibility='hidden';
    }
    function draw(ms:number) {
      if (!canvas || !gl) return;
      const scale=Math.min(1,950/(canvas.clientWidth||1),850/(canvas.clientHeight||1));
      const width=Math.max(1,Math.round(canvas.clientWidth*scale));
      const height=Math.max(1,Math.round(canvas.clientHeight*scale));
      if (canvas.width!==width||canvas.height!==height) {canvas.width=width;canvas.height=height;}
      if(variant==='auth'&&!themed){
        const style=getComputedStyle(canvas);
        for(const [uniform,token] of [['shadow','dark'],['pigment','mid'],['glow','halo']]){
          const hex=style.getPropertyValue('--identity-'+token).trim();
          const channels=[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16)/255);
          gl.uniform3fv(gl.getUniformLocation(program,uniform),channels);
        }
        themed=true;
      }
      gl.viewport(0,0,width,height);
      gl.uniform2f(size,width,height);
      gl.uniform1f(time,ms/1000);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      canvas.style.visibility='visible';
      frame=requestAnimationFrame(draw);
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();});
    const lost=()=>{failed=true;update();};
    observer.observe(canvas);
    canvas.addEventListener('webglcontextlost',lost);
    document.addEventListener('visibilitychange',update);
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost',lost);
      document.removeEventListener('visibilitychange',update);
      canvas.style.visibility='hidden';
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  },[variant,reduced,preferences.palette]);
  return <canvas className="study-waves" ref={ref} aria-hidden="true" />;
}

const objects=[Calculator,Atom,BookOpen,Globe2,Code2,Shapes];

export function StudyHeroTexture() {
  return <>
    <div className="studio-hero-dots" aria-hidden="true"/>
    <div className="studio-hero-ink" aria-hidden="true"/>
  </>;
}

export function useHeroPointer<T extends HTMLElement = HTMLElement>() {
  const ref=useRef<T>(null);
  useEffect(()=>{
    const hero=ref.current;
    if (!hero) return;
    const motion=matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let frame=0;
    function move(event:PointerEvent) {
      if (!hero || !motion.matches || event.pointerType==='touch') return;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const bounds=hero.getBoundingClientRect();
        const x=Math.max(0,Math.min(1,(event.clientX-bounds.left)/bounds.width));
        const y=Math.max(0,Math.min(1,(event.clientY-bounds.top)/bounds.height));
        hero.style.setProperty('--hero-light-x',`${x*100}%`);
        hero.style.setProperty('--hero-light-y',`${y*100}%`);
        hero.style.setProperty('--hero-shift-x',`${(x-.5)*24}px`);
        hero.style.setProperty('--hero-shift-y',`${(y-.5)*18}px`);
        hero.dataset.pointer='active';
      });
    }
    function reset() {
      cancelAnimationFrame(frame);
      if (!hero) return;
      delete hero.dataset.pointer;
      hero.style.removeProperty('--hero-shift-x');
      hero.style.removeProperty('--hero-shift-y');
    }
    hero.addEventListener('pointermove',move,{passive:true});
    hero.addEventListener('pointerleave',reset);
    motion.addEventListener('change',reset);
    return ()=>{
      reset();
      hero.removeEventListener('pointermove',move);
      hero.removeEventListener('pointerleave',reset);
      motion.removeEventListener('change',reset);
    };
  },[]);
  return ref;
}

export function StudyCrowd() {
  return <div className="study-crowd" aria-hidden="true">
    <div className="study-crowd-path"/>
    {objects.map((Icon,index)=><span key={index}><Icon strokeWidth={1.55}/></span>)}
  </div>;
}

export function StudyLoader({variant='pixels'}:{variant?:'pixels'|'dots'|'trace'|'ring'}) {
  return <span className="study-loader" data-variant={variant} aria-hidden="true"><i/><i/><i/><i/></span>;
}
