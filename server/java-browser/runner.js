// An opaque-origin frame needs a blob to start its worker. The frame CSP is inherited.
const workerEntry = new URL('./java-web-worker.js',location.href).href;
const workerUrl = URL.createObjectURL(new Blob([
    'importScripts(' + JSON.stringify(workerEntry) + ');'
],{type:'text/javascript'}));
const NativeWorker = Worker;
window.Worker = class extends NativeWorker {
    constructor(url, options) {
        super(String(url) === workerEntry ? workerUrl : url,options);
    }
};

window.addEventListener('message',async event => {
    if (event.source !== parent || event.origin !== location.origin || event.data?.type !== 'estudyng-java' || !event.ports[0]) return;
    const port = event.ports[0];
    const {files,input,entry} = event.data;
    let out = '';
    let err = '';
    let finished = false;
    function finish(status) {
        if (finished) return;
        finished = true;
        port.postMessage({status,out,err});
    }

    try {
        await cheerpjInit({runtime:new URL('./',location.href).href,maxHeap:'128m',onOutput(text,stream) {
            const room = 40000 - out.length - err.length;
            if (stream === 'stderr') err += text.slice(0,room);
            else out += text.slice(0,room);
            if (text.length > room) finish('output_limit');
        }});
        const paths = Object.entries(files).map(([name,source]) => {
            const path = '/str/'+name;
            cheerpOSAddStringFile(path,source);
            return path;
        });
        const compile = await cheerpjRunMain('com.sun.tools.javac.Main','',
            '--release','21','-proc:none','-encoding','UTF-8','-d','/files/estudyng',...paths);
        if (compile !== 0) return finish('compile_error');
        port.postMessage({phase:'run'});
        const run = cheerpjRunMain(entry,'/files/estudyng');
        if (input) javaWebWriteStdin(input);
        javaWebWriteStdin(null);
        finish(await run === 0 ? 'ok' : 'runtime_error');
    } catch (error) {
        console.error('Executor Java:',error);
        err = 'Não foi possível iniciar o Java no navegador. Recarregue a página e tente de novo.';
        finish('unavailable');
    }
},{once:true});
