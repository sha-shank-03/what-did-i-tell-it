// BERT WordPiece tokenizer (uncased), small enough to read in one sitting.
// Matches the vocabulary that ships with all-MiniLM-L6-v2.

export function makeTokenizer(vocabText) {
  const vocab = new Map();
  vocabText.split('\n').forEach((w, i) => { if (w !== '') vocab.set(w.replace(/\r$/, ''), i); });
  const UNK = vocab.get('[UNK]'), CLS = vocab.get('[CLS]'), SEP = vocab.get('[SEP]');

  const isPunct = c => /[\p{P}\p{S}]/u.test(c);
  const isCjk = c => /[\u3400-\u9fff\uf900-\ufaff]/.test(c);

  function words(text) {
    const clean = text.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase()
      .replace(/[\u0000\ufffd]/g, '').replace(/[\p{Cc}\p{Cf}]/gu, c => (/\s/.test(c) ? ' ' : ''));
    const out = [];
    let cur = '';
    for (const ch of clean) {
      if (/\s/.test(ch)) { if (cur) out.push(cur); cur = ''; }
      else if (isPunct(ch) || isCjk(ch)) { if (cur) out.push(cur); out.push(ch); cur = ''; }
      else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }

  function pieces(word) {
    const chars = [...word];
    if (chars.length > 100) return [UNK];
    const out = [];
    let start = 0;
    while (start < chars.length) {
      let end = chars.length, id = -1;
      while (start < end) {
        const sub = (start > 0 ? '##' : '') + chars.slice(start, end).join('');
        if (vocab.has(sub)) { id = vocab.get(sub); break; }
        end--;
      }
      if (id < 0) return [UNK];
      out.push(id);
      start = end;
    }
    return out;
  }

  return function encode(text, maxLen = 128) {
    const ids = [CLS];
    for (const w of words(text)) {
      for (const p of pieces(w)) { ids.push(p); if (ids.length >= maxLen - 1) break; }
      if (ids.length >= maxLen - 1) break;
    }
    ids.push(SEP);
    return ids;
  };
}
