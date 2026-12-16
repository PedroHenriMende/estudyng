import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';

const target = new URL(process.argv[2]);
if (target.protocol !== 'https:' || !target.hostname.endsWith('.trycloudflare.com') ||
    target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
    throw new Error('Informe a origem HTTPS publicada pelo túnel do Estudyng.');
}
const login = target.origin + '/#/gerente/entrar';
const host = '127.0.0.1';
const port = 3011;
const origin = 'http://' + host + ':' + port;
const formToken = randomBytes(24).toString('base64url');
let completed = false;

const escapeHtml = value => String(value).replace(/[&<>"']/g, symbol => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[symbol]));

function send(res, status, body) {
    res.writeHead(status, {
        'Content-Type':'text/html; charset=utf-8',
        'Cache-Control':'no-store',
        'Referrer-Policy':'same-origin',
        'X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    }).end('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Configurar gerência · Estudyng</title><style>body{display:grid;place-items:center;min-height:100vh;margin:0;background:#f7f7f0;color:#151812;font:16px system-ui}main{width:min(420px,calc(100% - 48px));box-sizing:border-box;background:#fff;border:1px solid #dadfce;border-radius:18px;padding:24px}h1{margin:0 0 12px;font-size:27px}label{display:grid;gap:5px;margin:12px 0;font-size:14px;font-weight:600}input,button{box-sizing:border-box;width:100%;padding:11px;font:inherit;border:1px solid #a9ad9e;border-radius:8px}button{background:#cafd65;color:#141810;font-weight:720;cursor:pointer}a{color:#355520}input:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid #42691d;outline-offset:2px}.error{color:#8b2121}</style></head><body><main>'+body+'</main></body></html>');
}

function form(res, status = 200, error = '') {
    const heading = '<h1>Configurar conta de gerente</h1><p>Escolha as credenciais que você vai usar no painel online.</p>';
    const feedback = error ? '<p class="error" role="alert">'+escapeHtml(error)+'</p>' : '';
    send(res,status,heading+feedback+
        '<form method="post"><input type="hidden" name="token" value="'+formToken+'">'+
        '<label>Nome<input name="name" autocomplete="name" minlength="2" maxlength="80" required></label>'+
        '<label>E-mail do gerente<input type="email" name="email" autocomplete="email" maxlength="254" required></label>'+
        '<label>Senha<input type="password" name="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>'+
        '<label>Confirme a senha<input type="password" name="confirmation" autocomplete="new-password" minlength="8" maxlength="128" required></label>'+
        '<button type="submit">Criar conta de gerente</button></form>');
}

const server = createServer(async (req,res) => {
    if (req.headers.host !== host+':'+port || req.url !== '/') return send(res,404,'<h1>Página indisponível</h1>');
    if (completed) return send(res,410,'<h1>Configuração concluída</h1><p><a href="'+escapeHtml(login)+'">Entrar na gerência</a></p>');
    if (req.method === 'GET') return form(res);
    const requestOrigin = req.headers.origin;
    const foreignOrigin = requestOrigin !== undefined && requestOrigin !== 'null' && requestOrigin !== origin;
    const mediaType = req.headers['content-type']?.split(';',1)[0].trim();
    if (req.method !== 'POST' || foreignOrigin || mediaType !== 'application/x-www-form-urlencoded') {
        return send(res,403,'<h1>Requisição inválida</h1>');
    }
    try {
        let body='';
        req.setEncoding('utf8');
        for await (const chunk of req) {
            body+=chunk;
            if (body.length>8192) return send(res,413,'<h1>Dados grandes demais</h1>');
        }
        const { token, ...profile } = Object.fromEntries(new URLSearchParams(body));
        // Privacy settings can remove the Origin header, so the form token is always required.
        if (token !== formToken || completed) {
            return send(res,403,'<h1>Formulário expirado</h1><p><a href="/">Abra um formulário novo</a> e tente novamente.</p>');
        }
        const processResult=spawnSync('docker',['exec','-i','estudyng-demo-app-1','node','server/create-manager.mjs'],{
            input:JSON.stringify(profile),encoding:'utf8',timeout:12000,windowsHide:true
        });
        const result=JSON.parse(processResult.stdout);
        if (processResult.status !== 0 || !result.user) return form(res,400,result.error || 'Não foi possível criar a conta de gerente.');
        completed=true;
        server.close();
        send(res,200,'<h1>Conta de gerente criada</h1><p><a href="'+escapeHtml(login)+'">Entrar na gerência do Estudyng</a></p>');
    } catch {
        form(res,503,'Não foi possível executar o cadastro. Verifique se o aplicativo está ativo no Docker.');
    }
});
server.listen(port,host,()=>console.log('Configuração local de gerente em '+origin));
setTimeout(()=>server.close(),60*60*1000).unref();
