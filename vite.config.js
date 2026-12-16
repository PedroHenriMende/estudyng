import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { catalog, publicCatalog } from './server/catalog.mjs';

const require = createRequire(import.meta.url);
const fromTesseract = createRequire(require.resolve('tesseract.js'));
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
const localOcr = {
  name:'estudyng-local-ocr',
  configureServer(server) {
    server.middlewares.use('/ocr', (req, res, next) => {
      const path = ocrAssets.get(req.url?.split('?')[0].slice(1));
      if (!path) return next();
      res.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : 'application/gzip');
      res.end(readFileSync(path));
    });
  },
  generateBundle() {
    for (const [name, path] of ocrAssets) {
      this.emitFile({type:'asset', fileName:'ocr/'+name, source:readFileSync(path)});
    }
  }
};

export default defineConfig(({ mode }) => ({
  base: mode==='live'?'./':'/',
  plugins: [react(), ...(mode==='live' ? [] : [localOcr]), {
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
