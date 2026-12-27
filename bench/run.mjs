// Scores the detector and the keyword way on labelled messages.
//   node bench/run.mjs <model folder> <onnxruntime-web module> <weights.json> <messages.jsonl> [threshold ...]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEmbedder } from '../src/embed.js';
import { makeDetector } from '../src/detect.js';
import { split } from '../src/split.js';
import { findPatterns } from '../src/patterns.js';
import { keywordCheck } from './keywords.js';
import { score, show } from './score.js';

const [modelDir, ortPath, weightsPath, file, ...ths] = process.argv.slice(2);
const rows = fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l));
const texts = rows.map(r => r.text);
console.log(`${path.basename(file)}: ${rows.length} messages\n`);
console.log(show('patterns only (numbers, addresses, passwords)', score(rows, texts.map(findPatterns))), '\n');
console.log(show('patterns + keyword list (the usual way)', score(rows, texts.map(t => keywordCheck(t, split(t))))), '\n');
const ort = await import(pathToFileURL(path.resolve(ortPath)));
ort.env.wasm.numThreads = 1;
const embed = await makeEmbedder(ort, fs.readFileSync(path.join(modelDir, 'all-MiniLM-L6-v2-q8.onnx')), fs.readFileSync(path.join(modelDir, 'vocab.txt'), 'utf8'));
const weights = JSON.parse(fs.readFileSync(weightsPath, 'utf8'));
for (const t of ths.length ? ths.map(Number) : [weights.threshold]) {
  const s = score(rows, await makeDetector(embed, weights, { threshold: t })(texts));
  console.log(show(`this project, threshold ${t}`, s), '\n');
  if (process.env.IDS) console.log('  missed', s.missed.join(' '), '\n  alarms', s.alarms.join(' '), '\n');
}
