// Word features: single words, pairs and triples, hashed into a fixed number of
// slots. They catch small words ("I haven't told him") that sentence vectors blur.

export const SLOTS = 1 << 15;

function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) % SLOTS;
}

export function tokens(text) {
  const t = text.toLowerCase().replace(/[’`´]/g, "'");
  const out = (t.match(/[\p{L}\p{M}]+(?:'[\p{L}]+)*|\d+|[?!:{}<>=_"]/gu) || []).map(w => (/^\d+$/.test(w) ? '#' + Math.min(w.length, 5) : w));
  // Shapes: "Tiger-lily88" and "14-40-06" look like a password and a lock code whatever they spell.
  for (const w of t.split(/\s+/)) {
    const c = w.replace(/^[("'[]+|[)"'\],.;:!?]+$/g, '');
    if (/^\d{1,2}(-\d{1,2}){2,3}$/.test(c)) out.push('~dashes');
    else if (c.length >= 6 && /\p{L}/u.test(c) && /\d/.test(c) && !/[/@()=]/.test(c)) out.push('~mixed');
    else if (/^\p{L}+[-&!$%][\p{L}\d&!$%-]*\d/u.test(c)) out.push('~mixed');
  }
  return out;
}

// The piece gets words, pairs and triples; the whole message gets words and pairs
// under another name, so the model can tell "in a story about..." from the line itself.
export function wordSlots(piece, message, shapes = []) {
  const set = new Set(shapes.map(k => hash('shape ' + k)));
  const p = ['^', ...tokens(piece), '$'];
  for (let i = 0; i < p.length; i++) {
    set.add(hash('p1 ' + p[i]));
    if (i + 1 < p.length) set.add(hash('p2 ' + p[i] + ' ' + p[i + 1]));
    if (i + 2 < p.length) set.add(hash('p3 ' + p[i] + ' ' + p[i + 1] + ' ' + p[i + 2]));
  }
  const m = ['^', ...tokens(message).slice(0, 120)];
  for (let i = 0; i < m.length; i++) {
    set.add(hash('m1 ' + m[i]));
    if (i + 1 < m.length) set.add(hash('m2 ' + m[i] + ' ' + m[i + 1]));
  }
  return [...set].sort((a, b) => a - b);
}
