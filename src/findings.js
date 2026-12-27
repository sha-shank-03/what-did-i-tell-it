// Turns raw matches in one message into the lines shown on the page: neighbouring
// lines about the same thing become one, and secrets are masked before they are shown.

import { split } from './split.js';
import { mask } from './patterns.js';

export function toFindings(text, raw, sureAt = 2) {
  const pieces = split(text), out = [];
  const pieceOf = h => { const a = pieces.findIndex(p => h.start < p.end && p.start < h.end); return a < 0 ? 0 : a; };
  const shapes = raw.filter(h => h.found === 'shape');
  for (const h of shapes) {
    const i = pieceOf(h), same = out.find(f => f.first === i && f.group === h.group);
    if (same) { if (!same.kinds.includes(h.kind)) same.kinds.push(h.kind); same.score = Math.max(same.score, h.score); }
    else out.push({ group: h.group, about: h.about || 'me', kinds: [h.kind], score: h.score, first: i, last: i });
  }
  for (const h of raw.filter(x => x.found === 'meaning').sort((a, b) => a.start - b.start)) {
    const i = pieceOf(h);
    if (['contact', 'secrets'].includes(h.group) && out.some(f => f.first === i)) continue;     // the shape already says it
    const prev = out.find(f => !f.kinds.length && f.group === h.group && f.last === i - 1);
    if (prev) { prev.last = i; prev.score = Math.max(prev.score, h.score); }
    else out.push({ group: h.group, about: h.about, kinds: [], score: h.score, first: i, last: i });
  }
  return out.sort((a, b) => a.first - b.first).map(({ first, last, ...f }) => ({ ...f, sure: f.kinds.length > 0 || f.score >= sureAt, quote: show(pieces[first]?.start ?? 0, pieces[last]?.end ?? text.length) }));

  function show(a, b) {
    let s = '', at = a;
    for (const h of shapes.filter(x => x.group === 'secrets' && x.start < b && a < x.end).sort((x, y) => x.start - y.start)) {
      s += text.slice(at, Math.max(at, h.start)) + mask(h.value); at = Math.max(at, h.end);
    }
    s = (s + text.slice(at, b)).trim();
    return s.length > 320 ? s.slice(0, 317) + '...' : s;
  }
}
