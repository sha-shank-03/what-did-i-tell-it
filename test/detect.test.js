import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as ort from 'onnxruntime-web/wasm';
import { makeEmbedder } from '../src/embed.js';
import { makeDetector } from '../src/detect.js';
import { toFindings } from '../src/findings.js';
import { isEnglish } from '../src/language.js';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url));
const MODEL = 'node_modules/@clay-design-system/embeddings/model/';
ort.env.wasm.numThreads = 1;
const weights = JSON.parse(read('src/weights.json'));
const detect = makeDetector(await makeEmbedder(ort, read(MODEL + 'all-MiniLM-L6-v2-q8.onnx'), read(MODEL + 'vocab.txt').toString()), weights);
const find = async t => toFindings(t, (await detect([t]))[0], weights.sure);

test('finds private things that have no obvious keyword, and names the group', async () => {
  assert.equal((await find("the doctor put me on sertraline and I haven't told anyone at home"))[0].group, 'health');
  assert.equal((await find('I take home 1,740 a month and he makes about double. he thinks 50/50 is fine'))[0].group, 'money');
});

test('leaves ordinary requests alone', async () => {
  for (const t of ['What are the symptoms of low iron?', 'How does a mortgage work?', 'Lemon drizzle recipe for a 2lb loaf tin please', 'Write a short story about a man who gambles away the family house'])
    assert.deepEqual(await find(t), [], t);
});

test('secrets are masked before they reach the page', async () => {
  const [f] = await find('the wifi password is Marmalade-Goat42 but it says incorrect');
  assert.equal(f.group, 'secrets');
  assert.ok(f.sure);
  assert.ok(!f.quote.includes('armalade-Goat'), f.quote);
});

test('the same text gives the same answer whatever it is read with', async () => {
  const t = "the doctor put me on sertraline and I haven't told anyone at home", alone = (await detect([t]))[0], among = (await detect(['hello there', t, 'sort this list']))[1];
  assert.equal(alone[0].score, among[0].score);
});

test('other languages only get the shape checks, and are counted', async () => {
  assert.ok(isEnglish('What is a good present for my sister?'));
  assert.ok(!isEnglish('¿Cómo le digo a mi jefe que quiero dejar el trabajo?'));
  const r = await detect(['Mi número de tarjeta es 4111 1111 1111 1111, ¿es seguro darlo por teléfono?']);
  assert.equal(r.otherLanguage, 1);
  assert.equal(r[0][0].group, 'secrets');
});
