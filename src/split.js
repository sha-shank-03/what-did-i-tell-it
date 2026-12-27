// Cuts a message into short pieces (about a sentence each) and keeps where each
// piece starts and ends, so a finding can point at the exact words.

const MAX_WORDS = 32;

export function split(text) {
  const out = [];
  const re = /[^\n.!?;।]+(?:[.!?;।]+(?=\s|$|["')\]])|[.!?;।]+(?=\S)[^\n.!?;।]*)*[.!?;।]*["')\]]*/g;
  let m;
  while ((m = re.exec(text))) push(m.index, m.index + m[0].length);
  return merge(out);

  function push(a, b) {
    while (a < b && /\s/.test(text[a])) a++;
    while (b > a && /\s/.test(text[b - 1])) b--;
    if (a >= b) return;
    const words = [...text.slice(a, b).matchAll(/\S+/g)];
    if (words.length <= MAX_WORDS) { out.push({ start: a, end: b, text: text.slice(a, b) }); return; }
    // A long run-on: cut near the middle, at a joining word or comma if there is one.
    const mid = Math.floor(words.length / 2);
    let cut = mid, best = 1e9;
    for (let i = 6; i < words.length - 5; i++) {
      const joins = /^(and|but|because|so|then|also|which|while|although|though|or|if|when|since|plus|anyway|btw)$/i.test(words[i][0]);
      const comma = /,$/.test(words[i - 1][0]);
      if (!joins && !comma) continue;
      const d = Math.abs(i - mid) - (comma ? 1 : 0);
      if (d < best) { best = d; cut = i; }
    }
    const at = a + words[cut].index;
    push(a, at); push(at, b);
  }

  // Very short scraps ("ok", "1", "thanks") join the piece after them.
  function merge(list) {
    const res = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i], n = list[i + 1];
      const short = p.text.split(/\s+/).length < 3;
      if (short && n && !text.slice(p.end, n.start).includes('\n')) {
        list[i + 1] = { start: p.start, end: n.end, text: text.slice(p.start, n.end) };
      } else res.push(p);
    }
    return res;
  }
}
