import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { catalog, publicCatalog } from './server/catalog.mjs';

const require = createRequire(import.meta.url);
const fromTesseract = createRequire(require.resolve('tesseract.js'));
const pdfRoot = dirname(require.resolve('pdfjs-dist/package.json'));
const ocrAssets = new Map([
  ['worker.min.js', require.resolve('tesseract.js/dist/worker.min.js')],
  ...['lstm','simd-lstm','relaxedsimd-lstm'].map(variant => {
    const name = 'tesseract-core-' + variant + '.wasm.js';
    return [name, fromTesseract.resolve('tesseract.js-core/' + name)];
  }),
  ...['por','eng'].map(language => {
    const name = language + '.traineddata.gz';
    return [name, require.resolve('@tesseract.js-data/' + language + '/4.0.0_best_int/' + name)];
  })
]);
const fileAssets = new Map([...ocrAssets].map(([name,path])=>['ocr/'+name,path]));
for (const folder of ['cmaps','standard_fonts','iccs','wasm']) {
  for (const name of readdirSync(join(pdfRoot,folder))) {
    fileAssets.set(`pdf-data/${folder}/${name}`,join(pdfRoot,folder,name));
  }
}
const localFileReaders = {
  name:'estudyng-local-file-readers',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = fileAssets.get(req.url?.split('?')[0].slice(1));
      if (!path) return next();
      res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':path.endsWith('.wasm')?'application/wasm':'application/octet-stream');
      res.end(readFileSync(path));
    });
  },
  generateBundle() {
    for (const [fileName, path] of fileAssets) {
      this.emitFile({type:'asset', fileName, source:readFileSync(path)});
    }
  }
};

export default defineConfig(({ mode }) => ({
  base: mode==='live'?'./':'/',
  plugins: [react(), ...(mode==='live' ? [] : [localFileReaders]), {
    name: 'estudyng-local-catalog',
    apply: 'build',
    generateBundle() {
      if (mode==='live') this.emitFile({
        type:'asset', fileName:'local-catalog.json',
        source:JSON.stringify({ exercises: publicCatalog, solutions: Object.fromEntries(catalog.map(ex=>[ex.id,ex.solution])) })
      });
    }
  }],
  build: { outDir: mode==='live'?'dist-live':'dist', rollupOptions: { output: { manualChunks(id) {
    if (/[\/](?:@codemirror|@uiw|@lezer)[\/]/.test(id)) return 'editor';
  } } } },
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } }
}));
