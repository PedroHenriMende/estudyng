import { useEffect, useRef } from 'react';
import { Atom, BookOpen, Calculator, Code2, Globe2, Shapes } from 'lucide-react';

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

function makeShader(gl:WebGLRenderingContext,type:number,source:string) {
  const shader=gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader,source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function StudyWaves() {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    if (!canvas || typeof IntersectionObserver==='undefined') return;
    const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
    if (!gl) return;
    const vs=makeShader(gl,gl.VERTEX_SHADER,vertex);
    const fs=makeShader(gl,gl.FRAGMENT_SHADER,fragment);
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
    function update() {
      cancelAnimationFrame(frame);
      frame=0;
      if (visible&&!failed&&!document.hidden&&!motion.matches) frame=requestAnimationFrame(draw);
      else if (canvas) canvas.style.visibility='hidden';
    }
    function draw(ms:number) {
      if (!canvas || !gl) return;
      const width=Math.max(1,Math.min(950,Math.round(canvas.clientWidth)));
      const height=Math.max(1,Math.round(width*canvas.clientHeight/(canvas.clientWidth||1)));
      if (canvas.width!==width||canvas.height!==height) {canvas.width=width;canvas.height=height;}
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
    motion.addEventListener('change',update);
    document.addEventListener('visibilitychange',update);
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost',lost);
      motion.removeEventListener('change',update);
      document.removeEventListener('visibilitychange',update);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  },[]);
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
