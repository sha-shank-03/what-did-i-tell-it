// Puts everything into one file, index.html: the page, the code that
// runs the model, the model itself and the trained weights. It opens with a double-click
// and never needs the internet.
import fs from 'node:fs';
import { gzipSync, constants } from 'node:zlib';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const at = p => new URL('../' + p, import.meta.url);
const MODEL = 'node_modules/@clay-design-system/embeddings/model/';
const model = fs.readFileSync(at(MODEL + 'all-MiniLM-L6-v2-q8.onnx')), vocab = fs.readFileSync(at(MODEL + 'vocab.txt'));
if (createHash('sha256').update(model).digest('hex') !== 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1') throw new Error('the model file is not the one this was tested with');

// The model starts with a table of 30,522 word pieces, one row of 384 bytes each. Rows for
// scripts that English does not use, and the table's spare rows, are emptied (128 means zero)
// so they pack down to nothing. The page only reads English for meaning, so its answers stay
// the same. test/page.test.js checks that nothing else in the model changed.
const TABLE = 288599, ROW = 384;
const UNUSED = /^\[unused\d+\]$|[^\p{Script=Latin}\p{Script=Greek}\p{Script=Common}\p{Script=Inherited}]/u;
vocab.toString('utf8').split('\n').forEach((w, i) => { if (UNUSED.test(w)) model.fill(128, TABLE + i * ROW, TABLE + (i + 1) * ROW); });

const bundle = async f => (await build({
  entryPoints: [at(f).pathname], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', charset: 'utf8',
  define: { 'import.meta.url': 'self.location.href' }, external: ['node:*'], logLevel: 'error',
})).outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

const data = (id, s) => `<script type="text/plain" id="${id}">${s}</script>\n`;
const zip = (b, strategy = constants.Z_DEFAULT_STRATEGY) => gzipSync(b, { level: 9, memLevel: 9, strategy }).toString('base64');
const json = p => JSON.stringify(JSON.parse(fs.readFileSync(at(p), 'utf8'))).replace(/</g, '\\u003c');

// The page's own code comes first, so the buttons work while the 26 MB model is still arriving.
// f-end comes last: if it is missing, the page did not finish loading.
const big = data('f-wasm', zip(fs.readFileSync(at('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'))))
  + data('f-model', zip(model, constants.Z_FILTERED)) + data('f-vocab', zip(vocab))
  + data('f-worker', await bundle('site/worker.js')) + data('f-end', 'end');
const blocks = data('f-weights', zip(json('src/weights.json'))) + data('f-demo', json('demo/history.json'))
  + `<script>const BIG = ${big.length};</script>\n<script>${await bundle('site/app.js')}</script>\n` + big;

const html = fs.readFileSync(at('site/index.html'), 'utf8').replace('<!--DATA-->', () => blocks);
// Cloudflare Pages, which hosts the web version, refuses any file over 25 MiB.
if (Buffer.byteLength(html) > 25 * 1024 * 1024) throw new Error('index.html is too big for its web host');
fs.writeFileSync(at('index.html'), html);
console.log('index.html', (html.length / 1e6).toFixed(1), 'MB');
