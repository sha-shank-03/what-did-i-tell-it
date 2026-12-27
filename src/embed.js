// Turns text into 384 numbers with all-MiniLM-L6-v2, on the user's own machine.
// `ort` is onnxruntime-web; the caller loads it, so this file works in a browser
// page, a worker and Node.

import { makeTokenizer } from './tokenizer.js';

export const DIM = 384;

export async function makeEmbedder(ort, modelBytes, vocabText) {
  const session = await ort.InferenceSession.create(modelBytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const encode = makeTokenizer(vocabText);

  async function one(ids) {
    const n = ids.length, t = d => new ort.Tensor('int64', d, [1, n]), feeds = {};
    for (const name of session.inputNames) {
      feeds[name] = t(name.includes('type') ? new BigInt64Array(n) : BigInt64Array.from(ids, x => (name.includes('mask') ? 1n : BigInt(x))));
    }
    const h = (await session.run(feeds))[session.outputNames[0]].data, v = new Float32Array(DIM);
    for (let j = 0; j < n; j++) for (let d = 0; d < DIM; d++) v[d] += h[j * DIM + d];
    let norm = 0;
    for (let d = 0; d < DIM; d++) norm += v[d] * v[d];
    norm = Math.sqrt(norm) || 1;
    for (let d = 0; d < DIM; d++) v[d] /= norm;
    return v;
  }

  // One text at a time. Batches are a little faster, but this small model then gives
  // slightly different numbers depending on which texts share a batch, and the same
  // file should always give the same answer.
  return async function embed(texts, { onProgress } = {}) {
    const out = [];
    for (const t of texts) {
      out.push(await one(encode(t, 128)));
      if (onProgress && out.length % 20 === 0) onProgress(out.length, texts.length);
    }
    return out;
  };
}
