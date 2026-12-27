// Puts everything into one file, index.html: the page, the code that
// runs the model, the model itself and the trained weights. It opens with a double-click
// and never needs the internet.
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const at = p => new URL('../' + p, import.meta.url);
const MODEL = 'node_modules/@clay-design-system/embeddings/model/';
const model = fs.readFileSync(at(MODEL + 'all-MiniLM-L6-v2-q8.onnx'));
if (createHash('sha256').update(model).digest('hex') !== 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1') throw new Error('the model file is not the one this was tested with');

const bundle = async f => (await build({
  entryPoints: [at(f).pathname], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', charset: 'utf8',
  define: { 'import.meta.url': 'self.location.href' }, external: ['node:*'], logLevel: 'error',
})).outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

const data = (id, s) => `<script type="text/plain" id="${id}">${s}</script>\n`;
const zip = b => gzipSync(b, { level: 9 }).toString('base64');
const json = p => JSON.stringify(JSON.parse(fs.readFileSync(at(p), 'utf8'))).replace(/</g, '\\u003c');

// The page's own code comes first, so the buttons work while the 27 MB model is still arriving.
// f-end comes last: if it is missing, the page did not finish loading.
const big = data('f-wasm', zip(fs.readFileSync(at('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'))))
  + data('f-model', zip(model)) + data('f-vocab', zip(fs.readFileSync(at(MODEL + 'vocab.txt'))))
  + data('f-worker', await bundle('site/worker.js')) + data('f-end', 'end');
const blocks = data('f-weights', json('src/weights.json')) + data('f-demo', json('demo/history.json'))
  + `<script>const BIG = ${big.length};</script>\n<script>${await bundle('site/app.js')}</script>\n` + big;


const html = fs.readFileSync(at('site/index.html'), 'utf8').replace('<!--DATA-->', () => blocks);
fs.writeFileSync(at('index.html'), html);
console.log('index.html', (html.length / 1e6).toFixed(1), 'MB');
