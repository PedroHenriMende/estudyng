import { useEffect, useRef } from 'react';

// Adapted from Smoke Login by Aakash Mehra.
const vertex = 'attribute vec2 position; void main() { gl_Position = vec4(position, 0., 1.); }';
const fragment = [
  'precision mediump float;',
  'uniform vec2 resolution;',
  'uniform vec2 pointer;',
  'uniform float time;',
  'float hash(vec2 p) { p=fract(p*vec2(234.34,435.345)); p+=dot(p,p+34.23); return fract(p.x*p.y); }',
  'float noise(vec2 p) {',
  '  vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);',
  '  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);',
  '}',
  'float cloud(vec2 p) {',
  '  float value=0., weight=.5;',
  '  for(int i=0;i<5;i++){ value+=weight*noise(p); p=mat2(.8,.6,-.6,.8)*p*2.02+vec2(1.7,9.2); weight*=.5; }',
  '  return value;',
  '}',
  'void main() {',
  '  vec2 uv=gl_FragCoord.xy/resolution;',
  '  vec2 aspect=vec2(resolution.x/resolution.y,1.);',
  '  vec2 p=uv*aspect*1.8, d=p-pointer*aspect*1.8;',
  '  p+=vec2(-d.y,d.x)*exp(-dot(d,d)*1.8)*.42;',
  '  float t=time*.075;',
  '  vec2 q=vec2(cloud(p+vec2(0.,t)),cloud(p+vec2(5.2,1.3)-t*.8));',
  '  vec2 r=vec2(cloud(p+3.*q+vec2(1.7,9.2)+t),cloud(p+3.*q+vec2(8.3,2.8)-t));',
  '  float f=cloud(p+2.6*r+vec2(t*.3,-t*.2));',
  '  float smoke=pow(smoothstep(.26,.82,f),2.);',
  '  float wisp=smoothstep(.48,.69,f)*(1.-smoothstep(.69,.9,f));',
  '  float glow=(1.-smoothstep(0.,.052,abs(f-.57)))*smoothstep(.39,.72,r.y);',
  '  float y=uv.y+.16*sin(uv.x*7.5-time*.65)+.09*sin(uv.x*12.+time*.4);',
  '  float ridge=pow(.5+.5*cos(y*21.+uv.x*2.),7.);',
  '  vec3 color=vec3(.045,.087,.058)+vec3(.39,.60,.38)*smoke*.59+vec3(.33,.51,.29)*wisp*.22;',
  '  color+=vec3(.61,.95,.30)*(glow*.48+ridge*.20*smoothstep(.18,.82,uv.x));',
  '  gl_FragColor=vec4(color,1.);',
  '}'
].join('\n');

function compile(gl: WebGLRenderingContext, kind: number, source: string) {
  const shader = gl.createShader(kind);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function Smoke() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const panel = canvas?.parentElement;
    if (!canvas || !panel) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;

    function update() {
      cleanup?.();
      cleanup = undefined;
      if (preference.matches || !canvas) return;
      const gl = canvas.getContext('webgl', { antialias: false, depth: false, alpha: false });
      if (!gl) return;
      const program = gl.createProgram();
      const buffer = gl.createBuffer();
      const vert = compile(gl, gl.VERTEX_SHADER, vertex);
      const frag = compile(gl, gl.FRAGMENT_SHADER, fragment);
      function release() {
        gl?.deleteShader(vert);
        gl?.deleteShader(frag);
        gl?.deleteProgram(program);
        gl?.deleteBuffer(buffer);
      }
      if (!program || !buffer || !vert || !frag) {
        release();
        return;
      }
      gl.attachShader(program, vert);
      gl.attachShader(program, frag);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        release();
        return;
      }
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const resolution = gl.getUniformLocation(program, 'resolution');
      const pointer = gl.getUniformLocation(program, 'pointer');
      const time = gl.getUniformLocation(program, 'time');
      const start = performance.now();
      let raf = 0;
      let last = -Infinity;
      let x = .66, y = .5, targetX = x, targetY = y;

      const draw = (now: number) => {
        if (gl.isContextLost()) {
          delete canvas.dataset.ready;
          return;
        }
        raf = requestAnimationFrame(draw);
        if (now-last < 32) return;
        last = now;
        x += (targetX-x)*.1;
        y += (targetY-y)*.1;
        gl.uniform2f(resolution,canvas.width,canvas.height);
        gl.uniform2f(pointer,x,y);
        gl.uniform1f(time,40+(now-start)/1000);
        gl.drawArrays(gl.TRIANGLES,0,3);
        canvas.dataset.ready='true';
      };
      const resize = () => {
        canvas.width = Math.max(1,Math.round(canvas.clientWidth*.5));
        canvas.height = Math.max(1,Math.round(canvas.clientHeight*.5));
        gl.viewport(0,0,canvas.width,canvas.height);
      };
      const move = (event: PointerEvent) => {
        const bounds = canvas.getBoundingClientRect();
        targetX = (event.clientX-bounds.left)/bounds.width;
        targetY = 1-(event.clientY-bounds.top)/bounds.height;
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      panel?.addEventListener('pointermove',move,{passive:true});
      raf = requestAnimationFrame(draw);
      cleanup = () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
        panel?.removeEventListener('pointermove',move);
        delete canvas.dataset.ready;
        release();
      };
    }

    update();
    preference.addEventListener('change',update);
    return () => { preference.removeEventListener('change',update); cleanup?.(); };
  }, []);
  return <canvas className="auth-smoke" ref={ref} aria-hidden="true"/>;
}
