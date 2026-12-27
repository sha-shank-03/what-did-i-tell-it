// Runs beside the page so it stays responsive. Gets text in, gives findings back.
import * as ort from '../node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs';
import { makeEmbedder } from '../src/embed.js';
import { makeDetector } from '../src/detect.js';
import { toFindings } from '../src/findings.js';

let detect, sure;
self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'start') {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmBinary = m.wasm;
      sure = m.weights.sure;
      detect = makeDetector(await makeEmbedder(ort, new Uint8Array(m.model), m.vocab), m.weights);
      self.postMessage({ type: 'ready' });
    } else {
      const raw = await detect(m.texts);
      self.postMessage({ type: 'done', job: m.job, findings: raw.map((r, i) => toFindings(m.texts[i], r, sure)), otherLanguage: raw.otherLanguage });
    }
  } catch (e) { self.postMessage({ type: 'failed', job: m.job, message: String(e?.message || e) }); }
};
