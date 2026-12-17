import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';

const require = createRequire(import.meta.url);
const runtime = dirname(require.resolve('@project516/java-web/dist/java-web.js'));
const prefix = '/java-browser/';
const mime = {js:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8'};

export async function serveJavaBrowser(req, res, path, secure) {
    if (!path.startsWith(prefix) || !['GET','HEAD'].includes(req.method)) return false;
    const asset = path.slice(prefix.length);
    const runnerPage = asset === 'runner.html';
    const runnerScript = asset === 'runner.js';
    const license = asset === 'LICENSE';
    if (!runnerPage && !runnerScript && !license &&
        !/^(?:java-web(?:-worker)?\.js|boot\.pack|jdk\/[a-z0-9.]+\.(?:jar|pack)|jdk\/legal\/[a-z0-9.]+\/[A-Za-z0-9_.-]+)$/.test(asset)) return false;
    if (asset.split('/').some(part => part === '.' || part === '..')) return false;
    const filename = runnerPage || runnerScript ? new URL('./java-browser/'+asset,import.meta.url)
        : license ? resolve(runtime,'../LICENSE') : resolve(runtime,asset);
    const info = await stat(filename).catch(error => {
        if (error.code !== 'ENOENT') throw error;
    });
    if (!info?.isFile()) {
        res.writeHead(404,{'Cache-Control':'no-store'}).end();
        return true;
    }
    const headers = {
        'Content-Type':mime[asset.split('.').at(-1)] ?? (license || asset.startsWith('jdk/legal/') ? 'text/plain' : 'application/octet-stream'),
        'Cache-Control':runnerPage || runnerScript ? 'no-cache' : 'public, max-age=86400',
        'X-Content-Type-Options':'nosniff',
        'Access-Control-Allow-Origin':'*',
        'Accept-Ranges':'bytes'
    };
    if (runnerPage) {
        const host = req.headers.host;
        if (!host || !/^[\w.-]+(?::\d+)?$/.test(host)) {
            res.writeHead(400).end();
            return true;
        }
        const assets = `${secure?'https':'http'}://${host}${prefix}`;
        headers['Content-Security-Policy'] = `default-src 'none'; sandbox allow-scripts; frame-ancestors 'self'; ` +
            `script-src ${assets} 'unsafe-eval'; connect-src ${assets}; worker-src blob:; base-uri 'none'; form-action 'none'`;
    }
    let start = 0;
    let end = info.size - 1;
    const range = req.headers.range;
    if (range) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(range);
        start = Number(match?.[1]);
        end = match?.[2] ? Math.min(Number(match[2]),end) : end;
        if (!Number.isSafeInteger(start) || start > end || start >= info.size) {
            res.writeHead(416,{'Content-Range':`bytes */${info.size}`}).end();
            return true;
        }
        headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
    }
    res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1});
    if (req.method === 'HEAD' || info.size === 0) res.end();
    else await pipeline(createReadStream(filename,{start,end}),res).catch(error => {
        if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('Arquivos do Java no navegador:',error.code);
    });
    return true;
}
