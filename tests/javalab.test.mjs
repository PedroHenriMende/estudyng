import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, publicCatalog } from '../server/catalog.mjs';
import { grade, runJava, validateFiles } from '../server/runner.mjs';
import { createApp } from '../server/index.mjs';

test('catálogo completo, público sem soluções nem testes ocultos',()=>{
    assert.deepEqual([0,1,2,3,4].map(group=>catalog.filter(ex=>ex.group===group).length),[10,10,15,10,15]);
    assert.equal(catalog.filter(ex=>ex.diagram).length,15);
    assert.equal(new Set(catalog.map(ex=>ex.id)).size,60);
    for (const ex of publicCatalog) {
        for (const key of ['cases','harness','hiddenHarness','solution']) assert.ok(!(key in ex));
        assert.doesNotMatch(ex.prompt,/\bimplements\b/);
        assert.ok(ex.hidden >= 1);
    }
});

test('validação recusa nomes reservados, caminhos, entradas e classes inválidas',()=>{
    for (const file of ['../Main.java','A.js','JavaLabCheck.java','-Main.java']) {
        assert.throws(()=>validateFiles({[file]:''}),TypeError);
    }
    assert.throws(()=>validateFiles({'Main.java':''},'a'.repeat(20000)),TypeError);
    assert.throws(()=>validateFiles({'Main.java':''},'','-version'),TypeError);
});

test('API de catálogo e validação de requisições',async()=>{
    const server=createApp({databasePath:':memory:'});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port;
    try {
        assert.equal((await fetch(url+'/api/exercises')).status,401);
        const login=await fetch(url+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},
            body:JSON.stringify({name:'Estudante',email:'java@example.com',password:'teste-java-1',confirmation:'teste-java-1'})});
        assert.equal(login.status,201);
        const cookie=login.headers.get('set-cookie').split(';')[0];
        const list=await (await fetch(url+'/api/exercises',{headers:{cookie}})).json();
        assert.equal(list.length,60);
        assert.equal((await fetch(url+'/api/run',{method:'POST',headers:{cookie,'content-type':'application/json'},body:'{"files":{"../Main.java":""}}'})).status,400);
        assert.equal((await fetch(url+'/api/run',{method:'POST',headers:{cookie,'content-type':'text/plain'}})).status,403);
    } finally { server.close(); }
});

const main=(body)=>({'Main.java':`public class Main { public static void main(String[] a) throws Exception { ${body} }}`});
test('executor real lida com entrada, classes, erros e limite de tempo', {timeout:120000}, async()=>{
    const jobs=[
        runJava({...main('System.out.println(Conta.dobro(new java.util.Scanner(System.in).nextInt()));'),'Conta.java':'public class Conta { public static int dobro(int n) { return n * 2; }}'},'21'),
        runJava(main('System.out.println(42)')),
        runJava(main('throw new IllegalStateException("teste");')),
        runJava(main('while (true) {}')),
        runJava(main('System.out.println(java.nio.file.Files.exists(java.nio.file.Path.of("/workspace/site/server/index.mjs")));')),
        runJava(main('System.out.println(java.net.NetworkInterface.networkInterfaces().filter(n -> !n.getName().equals("lo")).count());')),
        runJava(main('System.out.println(new java.util.Scanner(System.in).hasNextLine());'))
    ];
    const [ok,compile,runtime,timeout,isolated,network,empty]=await Promise.all(jobs);
    assert.equal(ok.out.trim(),'42');
    assert.equal(compile.status,'compile_error');
    assert.match(compile.err,/Main\.java:1/);
    assert.equal(runtime.status,'runtime_error');
    assert.equal(timeout.status,'timeout');
    assert.equal(isolated.out.trim(),'false');
    assert.equal(network.out.trim(),'0');
    assert.equal(empty.out.trim(),'false');
});

test('soluções de referência aprovam em todos os casos', {timeout:1000000}, async()=>{
    const failures=[];
    let next=0;
    async function check() {
        for (let i=next++;i<catalog.length;i=next++) {
            const ex=catalog[i];
            const result=await grade(ex,ex.solution);
            if (result.passed!==result.total) failures.push({id:ex.id,title:ex.title,...result});
        }
    }
    await Promise.all([check(),check(),check()]);
    assert.deepEqual(failures,[]);
});
