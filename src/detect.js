// Finds private things in messages: shape checks (patterns.js) plus a small trained
// model that reads for meaning. Nothing here uses the network.

import { split } from './split.js';
import { findPatterns } from './patterns.js';
import { wordSlots } from './words.js';
import { isEnglish } from './language.js';

const SKIP = -3.5;
const ALWAYS = new Set(['access key', 'private key']);

export function makeDetector(embed, weights, { threshold = weights.threshold } = {}) {
  const heads = [weights.private, ...weights.group, weights.other], H = heads.length;
  const { scale } = weights.words, table = new Int8Array(Uint8Array.from(atob(weights.words.data), c => c.charCodeAt(0)).buffer);

  function wordScores(piece, message, shapes) {
    const on = wordSlots(piece, message, shapes), out = new Float32Array(H), root = 1 / Math.sqrt(on.length || 1);
    for (const s of on) for (let i = 0; i < H; i++) out[i] += table[s * H + i];
    return heads.map((h, i) => out[i] * scale[i] * root + h.wb);
  }
  function vectorScore(h, a, b) {
    let s = h.vb;
    const D = a.length;
    for (let i = 0; i < D; i++) s += h.v[i] * a[i] + h.v[i + D] * b[i];
    return s;
  }

  // messages: [text]. Returns, for each, [{ group, about, start, end, score, kind }].
  return async function detect(messages, opts = {}) {
    const pieces = [], texts = [], at = new Map();
    const want = t => { if (!at.has(t)) { at.set(t, texts.length); texts.push(t); } return at.get(t); };
    const hits = messages.map(findPatterns), out = messages.map(() => []);
    out.otherLanguage = 0;
    messages.forEach((text, mi) => {
      if (!isEnglish(text)) {
        out.otherLanguage++;
        out[mi] = hits[mi].map(h => ({ ...h, about: 'me', score: 2, found: 'shape' }));
        return;
      }
      for (const p of split(text)) {
        const here = hits[mi].filter(h => h.start < p.end && p.start < h.end);
        const w = wordScores(p.text, text, here.map(h => h.kind));
        // The words alone already rule out most lines ("sort this list in Python"),
        // so the slow part only reads the rest.
        if (!here.length && w[0] < SKIP) continue;
        pieces.push({ ...p, mi, here, w, a: want(p.text), b: want(text) });
      }
    });
    const vec = await embed(texts, opts);
    for (const p of pieces) {
      const { here, w } = p, a = vec[p.a], b = vec[p.b];
      const s = (vectorScore(weights.private, a, b) + w[0]) / 2;
      const about = w[H - 1] > 0 ? 'other' : 'me';
      // A number or address in plainly harmless text (sample code, a template) is let go.
      for (const h of here) if (!h.done && (s > weights.veto || ALWAYS.has(h.kind))) { h.done = true; out[p.mi].push({ ...h, about, score: Math.max(s, 0) + 2, found: 'shape' }); }
      if (s <= threshold) continue;
      let best = 0, bs = -Infinity;
      weights.group.forEach((g, i) => { const x = vectorScore(g, a, b) + w[i + 1]; if (x > bs) { bs = x; best = i; } });
      out[p.mi].push({ kind: 'meaning', group: weights.groups[best], about, start: p.start, end: p.end, value: p.text, score: s, found: 'meaning' });
    }
    return out;
  };
}
