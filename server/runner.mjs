import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const image = process.env.JAVA_IMAGE || 'eclipse-temurin:21-jdk';
const dockerHost = process.env.JAVALAB_DOCKER_HOST || 'unix:///var/run/docker.sock';
const env = {...process.env};
for (const key of ['DOCKER_HOST','DOCKER_CONTEXT','DOCKER_TLS','DOCKER_TLS_VERIFY','DOCKER_CERT_PATH']) delete env[key];

const compileAndRun = `
ulimit -f 8192
mkdir /work/classes /work/source
IFS= read -r files
while [ "$files" -gt 0 ]; do
    IFS= read -r filename
    IFS= read -r encoded
    printf '%s' "$encoded" | base64 -d > "/work/source/$filename"
    files=$((files - 1))
done
timeout -s KILL 9 javac -J-XX:ActiveProcessorCount=1 -J-Xmx160m -proc:none -encoding UTF-8 -d /work/classes /work/source/*.java </dev/null
compile=$?
case "$compile" in
    0) ;;
    124|137) exit 124 ;;
    *) exit 65 ;;
esac
rm -rf /work/source
cd /work
timeout -s KILL 3 java -XX:ActiveProcessorCount=1 -Xmx96m -XX:MaxMetaspaceSize=68m -XX:+ExitOnOutOfMemoryError -Djava.io.tmpdir=/work -cp /work/classes "$1"
runtime=$?
case "$runtime" in
    0) exit 0 ;;
    124|137) exit 124 ;;
    *) exit 70 ;;
esac
`;

export function validateFiles(files, input = '', entry = 'Main') {
    const valid = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
    if (!files || typeof files !== 'object' || Array.isArray(files)) throw new TypeError('Informe os arquivos Java.');
    const list = Object.entries(files);
    if (!list.length || list.length > 12) throw new TypeError('Use entre 1 e 12 arquivos Java.');
    if (list.some(([name, content]) => !name.endsWith('.java') || name.length>80 || !valid.test(name.slice(0,-5)) ||
        name === 'JavaLabCheck.java' || typeof content !== 'string' || Buffer.byteLength(content) > 32768)) {
        throw new TypeError('Use nomes de classes Java válidos e até 32 KiB por arquivo.');
    }
    if (typeof input !== 'string' || Buffer.byteLength(input) > 16384) throw new TypeError('A entrada pode ter até 16 KiB.');
    if (typeof entry !== 'string' || entry.length>160 || !entry.split('.').every(p=>valid.test(p))) throw new TypeError('Classe principal inválida.');
}

let active = 0;
const pending = [];
const configuredConcurrency = Number(process.env.JAVA_MAX_CONCURRENT);
const maxActive = Number.isInteger(configuredConcurrency) && configuredConcurrency >= 1 && configuredConcurrency <= 3
    ? configuredConcurrency : 3;
async function acquire() {
    if (active < maxActive) { active++; return; }
    if (pending.length >= 24) throw new Error('Fila cheia. Tente novamente em instantes.');
    await new Promise(resolve => pending.push(resolve));
}
function release() {
    const giveSlot = pending.shift();
    if (giveSlot) giveSlot();
    else active--;
}

export async function runJava(files, input = '', entry = 'Main') {
    if (process.env.ESTUDYNG_JAVA_DISABLED === '1') {
        return {status:'unavailable',out:'',err:'Nesta edição, use o editor para escrever e revise o código na sua IDE Java.'};
    }
    await acquire();
    try {
        const entries = Object.entries(files);
        const payload = [entries.length,...entries.flatMap(([name,source])=>[name,Buffer.from(source).toString('base64')]),''].join('\n') + input;
        return await new Promise(resolve=>{
            const name = 'javalab-'+randomUUID();
            const args = ['--host',dockerHost,'run','--rm','--pull','never','--name',name,'-i',
                '--network','none','--read-only','--tmpfs','/work:rw,exec,nosuid,nodev,size=32m,mode=1777',
                '--cap-drop','ALL','--security-opt','no-new-privileges','--memory','512m','--memory-swap','512m',
                '--cpus','1','--pids-limit','96','--user','65534:65534','--ulimit','nofile=128:128',
                '--env','LANG=C.UTF-8','--env','HOME=/work',
                '--entrypoint','/bin/sh',image,'-c',compileAndRun,'runner',entry];
            const child = spawn('docker',args,{env,stdio:['pipe','pipe','pipe']});
            let out = '', err = '', reason;
            const stop = (status)=>{
                if (reason) return;
                reason = status;
                const kill = spawn('docker',['--host',dockerHost,'rm','-f',name],{env,stdio:'ignore'});
                kill.on('error',()=>{});
                child.kill('SIGKILL');
            };
            const timer = setTimeout(()=>stop('timeout'),30000);
            child.stdout.setEncoding('utf8').on('data', chunk=>{
                out += chunk;
                if (out.length+err.length > 40000) stop('output_limit');
            });
            child.stderr.setEncoding('utf8').on('data', chunk=>{
                err += chunk;
                if (out.length+err.length > 40000) stop('output_limit');
            });
            child.stdin.on('error',()=>{});
            child.stdin.end(payload);
            child.on('error',()=>{
                clearTimeout(timer);
                resolve({status:'unavailable',out:'',err:'Instale e inicie o Docker para usar o compilador.'});
            });
            child.once('close', code=>{
                clearTimeout(timer);
                const status = reason ?? ({0:'ok',65:'compile_error',70:'runtime_error',124:'timeout'}[code] ?? 'unavailable');
                if (status === 'unavailable' && err) console.error(err.slice(0,2000));
                resolve({status,out:out.slice(0,40000),err:status === 'unavailable' ? 'Executor Docker indisponível. Verifique o daemon e a imagem Java.' : err.slice(0,20000)});
            });
        });
    } finally {
        release();
    }
}

const normalize = s=>s.replace(/\r\n/g,'\n').trim().split('\n').map(line=>line.trimEnd()).join('\n');
export async function grade(exercise,files,mode='all') {
    const cases = mode==='public' ? exercise.cases.slice(0,1) : exercise.cases;
    const results = [];
    for (const [i,test] of cases.entries()) {
        const hidden = i > 0;
        const actual = await runJava(files,test.input);
        results.push({
            name:test.name, hidden,
            status:actual.status==='ok' ? normalize(actual.out)===normalize(test.expected) ? 'pass':'wrong' : actual.status,
            ...(!hidden ? {input:test.input,expected:test.expected,actual:actual.out,error:actual.err} : {})
        });
        if (['compile_error','unavailable'].includes(actual.status)) {
            return {results,passed:0,total:cases.length+Number(Boolean(exercise.harness))+Number(mode!=='public'&&Boolean(exercise.hiddenHarness))};
        }
    }
    for (const [harness,hidden] of [[exercise.harness,false],[mode==='public'?undefined:exercise.hiddenHarness,true]]) {
        if (!harness) continue;
        const actual = await runJava({...files,'JavaLabCheck.java':harness},'','JavaLabCheck');
        const status = actual.status==='ok' && normalize(actual.out)==='OK' ? 'pass':
            ['timeout','unavailable','output_limit'].includes(actual.status) ? actual.status : 'requirement';
        results.push({name:hidden?'Regras de negócio adicionais':'Estrutura e comportamento',status,hidden,
            ...(!hidden?{error:actual.err.replace(/^.*JavaLabCheck\.java:\d+: error: /gm,'Requisito: ')}:{})});
    }
    return {results,passed:results.filter(r=>r.status==='pass').length,total:results.length};
}
