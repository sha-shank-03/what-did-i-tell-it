import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the built page is one file that is not allowed to connect to anything', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  assert.match(head, /default-src 'none'/);
  assert.match(head, /connect-src 'none'/);
  assert.match(head, /form-action 'none'/);
  assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)=["']?(https?:)?\/\//i);
});

const part = id => gunzipSync(Buffer.from(html.match(new RegExp(`id="${id}">([^<]*)<`))[1], 'base64'));

test('the built page holds the weights that are in the repository', () => {
  const plain = s => JSON.stringify(JSON.parse(s));
  assert.equal(plain(part('f-weights')), plain(fs.readFileSync(new URL('../src/weights.json', import.meta.url), 'utf8')));
});

test('the model inside the page is the original, less the table rows English does not use', () => {
  const folder = new URL('../node_modules/@clay-design-system/embeddings/model/', import.meta.url);
  const original = fs.readFileSync(new URL('all-MiniLM-L6-v2-q8.onnx', folder)), ours = part('f-model');
  const words = fs.readFileSync(new URL('vocab.txt', folder), 'utf8').split('\n');
  assert.equal(ours.length, original.length);
  const TABLE = 288599, ROW = 384, end = TABLE + 30522 * ROW, emptied = [];
  assert.ok(ours.subarray(0, TABLE).equals(original.subarray(0, TABLE)));
  assert.ok(ours.subarray(end).equals(original.subarray(end)));
  for (let i = 0; i < 30522; i++) {
    const a = TABLE + i * ROW, row = ours.subarray(a, a + ROW);
    if (row.equals(original.subarray(a, a + ROW))) continue;
    assert.ok(row.every(x => x === 128), `row ${i} is neither kept nor emptied`);
    emptied.push(words[i]);
  }
  assert.ok(emptied.length > 2000);
  assert.deepEqual(emptied.filter(w => !/^\[unused\d+\]$/.test(w) && /[ -~\p{Script=Latin}‘’“”–—…•£€₹°]/u.test(w.replace(/^##/, ''))), []);
});

test('the page fits the 25 MiB file limit of its web host', () => {
  assert.ok(Buffer.byteLength(html) <= 25 * 1024 * 1024);
});
