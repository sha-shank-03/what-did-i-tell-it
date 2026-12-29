import { readHistory } from '../src/history.js';

const GROUPS = [
  ['secrets', 'Passwords and numbers'], ['health', 'Health'], ['money', 'Money'], ['love', 'Love'], ['family', 'Family'],
  ['work', 'Work'], ['legal', 'Legal'], ['beliefs', 'Beliefs'], ['contact', 'Contact details'],
];
const NAME = Object.fromEntries(GROUPS);
const ERRORS = {
  'not-a-zip': 'That ZIP looks broken or unfinished. Download it again and try once more.',
  'damaged-zip': 'That ZIP looks broken or unfinished. Download it again and try once more.',
  'locked-zip': 'That ZIP has a password. Unzip it first, then choose the conversations file inside.',
  'unsupported-zip': 'This page cannot open that kind of ZIP. Unzip it first, then choose the conversations file inside.',
  'no-chats-in-zip': 'There are no chats in that ZIP. Look for the one ChatGPT or Claude sent you, with a file called conversations.json inside.',
  'zip-in-zip': 'That ZIP holds other ZIPs. Unzip it first, then choose the ones inside.',
  'not-json': 'That is not a chat history file. Choose the ZIP from ChatGPT or Claude, or conversations.json.',
  'not-a-chat-file': 'No chats found in that file. Choose the ZIP from ChatGPT or Claude, or conversations.json.',
};
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const num = n => n.toLocaleString('en-US');
const many = (n, one, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`;

let state = null, run = 0;

// ---- the model, unpacked from inside this page -------------------------------------
// Opened from the web, the page shows before the model has arrived. This waits for the rest.
const PARTS = ['f-wasm', 'f-model', 'f-vocab', 'f-worker'];
const arrived = () => { let n = 0; for (const id of PARTS) for (const t of $(id)?.childNodes || []) n += t.length; return Math.min(99, Math.floor(100 * n / BIG)); };
let loaded = document.readyState !== 'loading';
const whole = loaded ? Promise.resolve() : new Promise(ok => addEventListener('DOMContentLoaded', () => { loaded = true; ok(); }, { once: true }));
function showLoading() {
  $('load').hidden = loaded;
  if (loaded) return;
  $('load').textContent = `Getting the checker: ${arrived()}% of 26 MB. You can already choose your file.`;
  if (state && !state.read) $('busy-t').textContent = `Getting the checker: ${arrived()}% of 26 MB`;
  setTimeout(showLoading, 300);
}
let engine;
const utf8 = b => new TextDecoder().decode(b);
async function unpack(id) {
  const s = atob($(id).textContent.trim()), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function startEngine() {
  return engine ||= (async () => {
    await whole;
    if (!$('f-end')) throw new Error('the page did not finish loading, so reload it and try again');
    const [wasm, model, voc, w8] = await Promise.all([unpack('f-wasm'), unpack('f-model'), unpack('f-vocab').then(utf8), unpack('f-weights').then(utf8)]);
    const weights = JSON.parse(w8), code = $('f-worker').textContent;
    for (const id of PARTS) $(id).remove();          // the unpacked copies are enough; phones are short of memory
    const phone = matchMedia('(pointer: coarse)').matches;
    const n = Math.max(1, Math.min(phone ? 2 : 4, (navigator.hardwareConcurrency || 2) - 1));
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    return Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => {
      const w = new Worker(url);
      w.onerror = e => no(new Error(e.message || 'worker'));
      w.onmessage = ({ data }) => (data.type === 'ready' ? ok(w) : no(new Error(data.message)));
      w.postMessage({ type: 'start', wasm, model, vocab: voc, weights });
    })));
  })();
}

// ---- reading ------------------------------------------------------------------------
async function check(history, { demo = false, pasted = false } = {}) {
  const mine = ++run;
  state = { history, demo, pasted, chats: [], notes: history.notes, read: 0, other: 0, messages: 0, filter: null, open: false, maybe: false, shown: 40, stopped: false };
  document.body.dataset.view = 'busy';
  $('err').textContent = '';
  $('stop').hidden = pasted;
  progress(0, 1);
  scrollTo({ top: 0 });
  try {
    const workers = await startEngine();
    if (mine !== run) return;
    const list = [...history.chats].sort((a, b) => b.time - a.time).filter(c => c.messages.length);
    const total = list.reduce((n, c) => n + size(c), 0) || 1;
    let next = 0, done = 0;
    const started = performance.now();
    await Promise.all(workers.map(async w => {
      while (next < list.length && !state.stopped && mine === run) {
        const batch = [];
        let weight = 0;
        while (next < list.length && batch.length < 12 && weight < 6000) { batch.push(list[next]); weight += size(list[next++]); }
        const texts = batch.flatMap(c => c.messages);
        const r = await ask(w, texts);
        if (mine !== run) return;
        let k = 0;
        for (const c of batch) {
          const found = c.messages.flatMap(() => r.findings[k++]);
          state.read++; state.messages += c.messages.length;
          if (found.length) state.chats.push({ id: c.id, title: c.title, time: c.time, url: c.url, found: found.map(f => ({ ...f, off: false })), done: false });
        }
        state.other += r.otherLanguage;
        done += weight;
        progress(done, total, (performance.now() - started) / 1000);
      }
    }));
    if (mine === run) results();
  } catch (e) { if (mine === run) fail('The check could not run: ' + (e?.message || e) + '. If this keeps happening, try a recent browser on a computer.'); }
}
const size = c => c.messages.reduce((n, m) => n + m.length + 40, 0);
let jobs = 0;
const ask = (w, texts) => new Promise((ok, no) => {
  w.onerror = e => no(new Error(e.message || 'worker'));
  w.onmessage = ({ data }) => (data.type === 'done' ? ok(data) : no(new Error(data.message)));
  w.postMessage({ type: 'check', job: ++jobs, texts });
});
function progress(done, total, secs = 0) {
  const p = Math.min(1, done / total), left = p > 0.03 && secs > 4 ? secs / p - secs : 0;
  $('bar').style.width = 100 * p + '%';
  $('busy-n').textContent = num(count());
  if (!loaded) return;
  $('busy-t').textContent = !state.read ? 'Getting ready' : `${many(state.read, 'chat')} read` + (left > 90 ? `, about ${Math.round(left / 60)} minutes left` : left > 5 ? `, about ${Math.ceil(left / 10) * 10} seconds left` : '');
}
function fail(text) { document.body.dataset.view = 'start'; $('err').textContent = text; $('err').scrollIntoView({ block: 'center' }); }

// ---- results ------------------------------------------------------------------------
// The big number only counts what the check is sure about. The rest is listed as "maybe".
const live = () => state.chats.flatMap(c => c.found.filter(f => !f.off && f.sure));
const unsure = () => state.chats.flatMap(c => c.found.filter(f => !f.off && !f.sure));
const shows = f => !f.off && (f.sure || state.maybe) && (!state.filter || f.group === state.filter);
const count = () => live().length;
const urgency = c => c.found.reduce((n, f) => n + (f.off || !f.sure ? 0 : Math.min(4, f.score) + (f.group === 'secrets' ? 6 : 0)), 0) + Math.max(...c.found.map(f => f.score)) / 100;

function results() {
  state.chats.sort((a, b) => urgency(b) - urgency(a));
  document.body.dataset.view = 'done';
  const who = state.history.source || 'it';
  $('who').textContent = state.pasted ? 'That text holds' : `You told ${who}`;
  $('demo-note').hidden = !state.demo;
  $('reveal').hidden = $('share').hidden = false;
  const notes = state.notes;
  $('notes').hidden = !notes.length;
  $('notes-h').textContent = `${who} also keeps ${many(notes.length, 'note')} about you`;
  $('notes-l').replaceChildren(...notes.slice(0, 200).map(t => el('li', {}, bar(t))));
  const extra = [];
  if (state.stopped) extra.push('You stopped early, so the rest of your chats were not read.');
  if (state.other) extra.push(`${many(state.other, 'message')} did not look like English. Those were only checked for passwords, numbers and addresses.`);
  $('extra').textContent = extra.join(' ');
  $('how-delete').textContent = who === 'Claude'
    ? 'To delete a chat, open it, click its name at the top and choose Delete.'
    : 'To delete a chat, open it, then choose Delete from the ••• menu beside its name in the sidebar. A deleted chat cannot be brought back. Deleting a chat does not delete saved memories: find those under Settings, Personalization, Memory.';
  $('how-delete').hidden = state.pasted;
  draw();
}

function draw() {
  const f = live(), n = f.length, m = unsure().length, chats = state.chats.filter(c => c.found.some(x => !x.off && x.sure)).length;
  const others = f.filter(x => x.about === 'other').length;
  $('n').textContent = num(n);
  $('n-t').textContent = (n === 1 ? 'private thing' : 'private things') + (m ? `, and maybe ${num(m)} more` : '');
  $('sub').textContent = state.pasted ? '' : (n ? `In ${num(chats)} of ${many(state.read, 'chat')}.` : `Nothing certain in ${many(state.read, 'chat')}. The check misses some, so this is a good sign, not a promise.`) + (others && !state.pasted ? ` ${others === 1 ? 'One is' : num(others) + ' are'} about someone else.` : '');
  const by = GROUPS.map(([g, name]) => [g, name, f.filter(x => x.group === g).length]).filter(x => x[2]).sort((a, b) => b[2] - a[2]);
  const top = by[0]?.[2] || 1;
  $('groups').replaceChildren(...by.map(([g, name, k]) => {
    const b = el('button', { type: 'button', className: 'row' }, el('span', { className: 'g', textContent: name }), el('span', { className: 'track' }, el('i', { style: `width:${Math.max(3, 100 * k / top)}%` })), el('b', { textContent: num(k) }));
    b.setAttribute('aria-pressed', state.filter === g);
    b.onclick = () => { state.filter = state.filter === g ? null : g; state.shown = 40; draw(); };
    return b;
  }));
  $('reveal').textContent = state.open ? 'Cover the words again' : 'Show all the words';
  $('list-h').textContent = state.filter ? NAME[state.filter] : 'Most private first';
  const rows = state.chats.filter(c => c.found.some(shows));
  $('maybe').hidden = !m;
  $('maybe').textContent = state.maybe ? 'Hide the maybes' : `Also show ${many(m, 'maybe')}`;
  $('list').replaceChildren(...rows.slice(0, state.shown).map(card));
  $('more').hidden = rows.length <= state.shown;
  $('list-sec').hidden = !n && !m;
}

function card(c) {
  const li = el('li', { className: c.done ? 'done' : '' });
  if (!state.pasted) {
    const head = el('header', {}, el('h3', {}, bar(c.title)), el('time', { textContent: c.time ? new Date(c.time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '' }));
    li.append(head);
  }
  for (const f of c.found) {
    if (!shows(f)) continue;
    const not = el('button', { type: 'button', className: 'quiet', textContent: 'Not private' });
    not.onclick = () => { f.off = true; draw(); };
    li.append(el('div', { className: 'find' }, el('p', { className: 'q' }, bar(f.quote)),
      el('p', { className: 'tags' }, el('span', { textContent: NAME[f.group] }), ...f.kinds.map(k => el('span', { textContent: k })), ...(f.about === 'other' ? [el('span', { textContent: 'about someone else' })] : []), ...(f.sure ? [] : [el('span', { textContent: 'maybe' })]), not)));
  }
  if (!state.pasted) {
    const foot = el('footer');
    if (c.url && !state.demo) foot.append(el('a', { href: c.url, target: '_blank', rel: 'noopener noreferrer', className: 'btn small', textContent: `Open in ${state.history.source}` }));
    const id = 'd' + Math.random().toString(36).slice(2), tick = el('input', { type: 'checkbox', id, checked: c.done });
    tick.onchange = () => { c.done = tick.checked; li.className = c.done ? 'done' : ''; };
    foot.append(el('label', { htmlFor: id }, tick, 'Dealt with'));
    li.append(foot);
  }
  return li;
}

// A black bar over the words. A tap lifts it, another puts it back.
function bar(text) {
  const s = el('span', { className: 'bar' + (state?.open ? ' up' : ''), textContent: text, tabIndex: 0 });
  s.setAttribute('role', 'button');
  s.setAttribute('aria-label', state?.open ? text : 'Covered. Press to show.');
  const flip = () => { const up = s.classList.toggle('up'); s.setAttribute('aria-label', up ? text : 'Covered. Press to show.'); };
  s.onclick = flip;
  s.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
  return s;
}

// ---- the picture to share: numbers only, never words ---------------------------------
function picture() {
  const f = live(), W = 1080, H = 1350, c = el('canvas', { width: W, height: H }), x = c.getContext('2d');
  const face = '"Helvetica Neue", Helvetica, Arial, sans-serif', text = (s, px, py, size, w = 700, col = '#17141a', al = 'left') => { x.font = `${w} ${size}px ${face}`; x.fillStyle = col; x.textAlign = al; x.fillText(s, px, py); };
  x.fillStyle = '#ff9dbf'; x.fillRect(0, 0, W, H);
  text(`I told ${state.history.source || 'it'}`, 80, 170, 64);
  text(num(f.length), 68, 440, 300, 800);
  text(f.length === 1 ? 'private thing' : 'private things', 80, 540, 84, 800);
  const by = GROUPS.map(([g, name]) => [name, f.filter(y => y.group === g).length]).filter(y => y[1]).sort((a, b) => b[1] - a[1]), top = by[0]?.[1] || 1;
  by.forEach(([name, k], i) => {
    const y = 645 + i * 64;
    text(name, 80, y, 38, 600);
    x.fillStyle = '#17141a'; x.fillRect(570, y - 32, Math.max(10, 340 * k / top), 40);
    text(num(k), 1000, y, 38, 700, '#17141a', 'right');
  });
  text(state.demo ? 'Made-up example' : 'Counted on my own device. Nothing was uploaded.', 80, 1270, 34, 500);
  c.toBlob(b => { const a = el('a', { href: URL.createObjectURL(b), download: 'what-did-i-tell-it.png' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }, 'image/png');
}

// ---- buttons ------------------------------------------------------------------------
async function open(files) {
  if (!files.length) return;
  document.body.dataset.view = 'busy';
  $('busy-n').textContent = '0'; $('busy-t').textContent = 'Opening your file'; $('bar').style.width = '0';
  try { check(await readHistory([...files])); }
  catch (e) { fail(ERRORS[e?.message] || 'That file could not be read. If it is very large, try on a computer with more memory.'); }
}
$('file').onchange = e => { open(e.target.files); e.target.value = ''; };
const zone = $('drop');
for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => { e.preventDefault(); zone.classList.toggle('over', t === 'dragover'); if (t === 'drop' && document.body.dataset.view !== 'busy') open(e.dataTransfer.files); });
$('demo').onclick = async () => check(await readHistory([new Blob([$('f-demo').textContent])]), { demo: true });
$('paste-go').onclick = () => { const t = $('paste').value.trim(); if (t) check({ source: null, notes: [], chats: [{ id: null, title: '', time: 0, url: null, messages: [t] }] }, { pasted: true }); };
$('stop').onclick = () => { state.stopped = true; $('busy-t').textContent = 'Stopping'; };
$('again').onclick = () => { run++; state = null; document.body.dataset.view = 'start'; scrollTo({ top: 0 }); };
$('reveal').onclick = () => { state.open = !state.open; draw(); $('notes-l').replaceChildren(...state.notes.slice(0, 200).map(t => el('li', {}, bar(t)))); };
$('maybe').onclick = () => { state.maybe = !state.maybe; draw(); };
$('more').onclick = () => { state.shown += 40; draw(); };
$('share').onclick = picture;
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('ask').textContent); $('copy').textContent = 'Copied'; }
  catch { const r = document.createRange(); r.selectNodeContents($('ask')); getSelection().removeAllRanges(); getSelection().addRange(r); $('copy').textContent = 'Selected, now copy it'; }
  setTimeout(() => { $('copy').textContent = 'Copy this message'; }, 2500);
};
for (const x of document.querySelectorAll('.ex')) x.replaceWith(bar(x.textContent));
showLoading();
whole.then(showLoading);
