// Finds what the person typed in a ChatGPT or Claude export.
// Returns { source, chats: [{ id, title, time, url, messages: [text] }], notes: [text], skipped }
//   notes = what ChatGPT wrote down about them (saved memories seen in the chats)
//           and their own custom instructions.

import { listZip, readZipText } from './zip.js';

const CHAT_FILE = /(^|\/)conversations(-\d+)?\.json$/i;

export async function readHistory(files) {
  const texts = [];
  for (const f of files) {
    const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4b) {
      const inside = await listZip(f);
      const wanted = inside.filter(x => CHAT_FILE.test(x.name)).sort((a, b) => a.name.localeCompare(b.name));
      const zips = inside.filter(x => /\.zip$/i.test(x.name));
      if (!wanted.length) throw new Error(zips.length ? 'zip-in-zip' : 'no-chats-in-zip');
      for (const w of wanted) texts.push(await readZipText(f, w));
    } else texts.push(await f.text());
  }
  const all = { source: null, chats: [], notes: [], skipped: 0 };
  const seen = new Set(), notes = new Set();
  for (const t of texts) {
    let data;
    try { data = JSON.parse(t); } catch { throw new Error('not-json'); }
    const list = Array.isArray(data) ? data : Array.isArray(data?.conversations) ? data.conversations : null;
    if (!list) throw new Error('not-a-chat-file');
    for (const c of list) {
      const r = c?.mapping ? fromChatGPT(c, notes) : Array.isArray(c?.chat_messages) ? fromClaude(c) : null;
      if (!r) { all.skipped++; continue; }
      all.source ||= r.source;
      if (r.id && seen.has(r.id)) continue;
      if (r.id) seen.add(r.id);
      all.chats.push(r);
    }
  }
  if (!all.chats.length) throw new Error('not-a-chat-file');
  all.notes = [...notes];
  return all;
}

function fromChatGPT(c, notes) {
  const messages = new Map();
  for (const node of Object.values(c.mapping)) {
    const m = node?.message, role = m?.author?.role, k = m?.content;
    if (!k) continue;
    if (k.content_type === 'user_editable_context') { for (const x of [k.user_profile, k.user_instructions]) if (typeof x === 'string' && x.trim()) notes.add(x.trim()); continue; }
    if (role === 'assistant' && m.recipient === 'bio') { const t = textOf(k); if (t) notes.add(t); continue; }
    if (role !== 'user') continue;
    const t = textOf(k);
    if (t && !messages.has(t)) messages.set(t, m.create_time || 0);          // edited versions stay, exact repeats go
  }
  const id = c.conversation_id || c.id || null;
  const ordered = [...messages].sort((a, b) => a[1] - b[1]).map(x => x[0]);
  return { source: 'ChatGPT', id, title: str(c.title) || 'Untitled chat', time: (c.create_time || 0) * 1000, url: safeId(id) ? `https://chatgpt.com/c/${id}` : null, messages: ordered };
}

function fromClaude(c) {
  const messages = new Set();
  for (const m of c.chat_messages) {
    if (m?.sender !== 'human') continue;
    const t = str(m.text) || (Array.isArray(m.content) ? m.content.filter(x => x?.type === 'text').map(x => str(x.text)).join('\n').trim() : '');
    if (t) messages.add(t);
  }
  return { source: 'Claude', id: c.uuid || null, title: str(c.name) || 'Untitled chat', time: Date.parse(c.created_at) || 0, url: safeId(c.uuid) ? `https://claude.ai/chat/${c.uuid}` : null, messages: [...messages] };
}

function textOf(k) {
  if (Array.isArray(k.parts)) return k.parts.map(p => (typeof p === 'string' ? p : str(p?.text))).filter(Boolean).join('\n').trim();
  return str(k.text);
}
const str = x => (typeof x === 'string' ? x.trim() : '');
const safeId = x => typeof x === 'string' && /^[A-Za-z0-9-]{8,80}$/.test(x);
