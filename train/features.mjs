// Turns labelled messages into numbers for train.py. Uses the same code the page
// uses, so training and real use can't drift apart.
//   node train/features.mjs <model folder> <onnxruntime-web module> <out folder> a.jsonl b.jsonl ...
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { split } from '../src/split.js';
import { wordSlots } from '../src/words.js';
import { findPatterns } from '../src/patterns.js';
import { makeEmbedder, DIM } from '../src/embed.js';

const [modelDir, ortPath, outDir, ...files] = process.argv.slice(2);
const ort = await import(pathToFileURL(path.resolve(ortPath)));
ort.env.wasm.numThreads = 1;
const embed = await makeEmbedder(ort, fs.readFileSync(path.join(modelDir, 'all-MiniLM-L6-v2-q8.onnx')), fs.readFileSync(path.join(modelDir, 'vocab.txt'), 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

for (const f of files) {
  const rows = fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l));
  const pieces = [];
  rows.forEach((r, mi) => {
    const spans = r.private.map(p => { const a = r.text.indexOf(p.quote); return { ...p, a, b: a + p.quote.length }; });
    const hits = findPatterns(r.text);
    for (const s of split(r.text)) {
      const shapes = hits.filter(h => h.start < s.end && s.start < h.end).map(h => h.kind);
      const over = spans.filter(p => p.a < s.end && s.start < p.b)
        .map(p => ({ p, n: Math.min(p.b, s.end) - Math.max(p.a, s.start) }))
        .filter(o => o.n >= 8 || o.n >= 0.5 * (o.p.b - o.p.a)).sort((x, y) => y.n - x.n);
      pieces.push({ mi, id: r.id, kind: r.kind, text: s.text, start: s.start, end: s.end, words: wordSlots(s.text, r.text, shapes), shapes,
        groups: [...new Set(over.map(o => o.p.group))], also: [...new Set(over.flatMap(o => o.p.also || []))], about: over[0]?.p.about || null, grey: !!r.grey });
    }
  });
  const ve = await embed(pieces.map(p => p.text)), vm = await embed(rows.map(r => r.text));
  const buf = new Float32Array(pieces.length * DIM * 2);
  pieces.forEach((p, i) => { buf.set(ve[i], i * 2 * DIM); buf.set(vm[p.mi], (i * 2 + 1) * DIM); });
  const base = path.join(outDir, path.basename(f, '.jsonl'));
  fs.writeFileSync(base + '.vec', Buffer.from(buf.buffer));
  fs.writeFileSync(base + '.json', JSON.stringify({ messages: rows.length, pieces }));
  console.log(path.basename(f), rows.length, 'messages', pieces.length, 'pieces', pieces.filter(p => p.groups.length).length, 'private pieces');
}
