import type { Files, Run } from './state';

export function runJavaInBrowser(files:Files,input:string,entry:string,signal:AbortSignal):Promise<Run> {
  const encoder=new TextEncoder();
  const entries=Object.entries(files);
  if (entries.length<1||entries.length>12||entries.some(([name,source])=>
    !/^[A-Za-z_$][\w$]{0,74}\.java$/.test(name)||name==='JavaLabCheck.java'||encoder.encode(source).length>32768)) {
    throw new Error('Use entre 1 e 12 arquivos Java com nomes válidos e até 32 KiB cada.');
  }
  if (!/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(entry)||entry.length>160) throw new Error('Classe principal inválida.');
  if (encoder.encode(input).length>16384) throw new Error('A entrada pode ter até 16 KiB.');
  signal.throwIfAborted();

  return new Promise(resolve=>{
    const frame=document.createElement('iframe');
    const {port1,port2}=new MessageChannel();
    frame.hidden=true;
    frame.title='Execução isolada de Java';
    frame.sandbox.add('allow-scripts');
    frame.referrerPolicy='no-referrer';
    frame.src='/java-browser/runner.html';
    let timer=window.setTimeout(timeout,90000);

    function finish(result:Run) {
      window.clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
      port1.close();
      frame.remove();
      resolve(result);
    }
    function timeout() {
      finish({status:'timeout',out:'',err:'O Java excedeu o tempo de execução.'});
    }
    function cancel() {
      finish({status:'cancelled',out:'',err:''});
    }
    signal.addEventListener('abort',cancel,{once:true});
    port1.onmessage=({data})=>{
      if (data?.phase==='run') {
        window.clearTimeout(timer);
        timer=window.setTimeout(timeout,8000);
      } else if (typeof data?.status==='string'&&typeof data.out==='string'&&typeof data.err==='string') {
        finish(data);
      }
    };
    frame.addEventListener('load',()=>{
      frame.contentWindow?.postMessage({type:'estudyng-java',files,input,entry},'*',[port2]);
    },{once:true});
    document.body.append(frame);
  });
}
