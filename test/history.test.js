import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readHistory } from '../src/history.js';

const node = (id, role, parts, t, extra = {}) => [id, { id, message: { author: { role }, content: { content_type: 'text', parts }, create_time: t, ...extra }, parent: null, children: [] }];
const chat = { title: 'Budget', conversation_id: '11111111-aaaa-4bbb-8ccc-222222222222', create_time: 1700000000, mapping: Object.fromEntries([
  node('b', 'user', ['second'], 20), node('a', 'user', ['first', { content_type: 'image_asset_pointer' }], 10), node('a2', 'user', ['first'], 11),
  node('c', 'assistant', ['answer'], 21), node('m', 'assistant', ['User has two cats.'], 22, { recipient: 'bio' }), ['root', { id: 'root', message: null }],
  ['s', { message: { author: { role: 'user' }, content: { content_type: 'user_editable_context', user_profile: 'I run a bakery', user_instructions: '' } } }]]) };
const claude = { uuid: '33333333-aaaa-4bbb-8ccc-444444444444', name: '', created_at: '2026-01-02T00:00:00Z', chat_messages: [{ sender: 'human', text: '', content: [{ type: 'text', text: 'hello' }] }, { sender: 'assistant', text: 'hi' }] };
const json = x => new Blob([JSON.stringify(x)]);

test('ChatGPT: only what the person typed, in order, without repeats', async () => {
  const h = await readHistory([json([chat])]);
  assert.equal(h.source, 'ChatGPT');
  assert.deepEqual(h.chats[0].messages, ['first', 'second']);
  assert.equal(h.chats[0].url, 'https://chatgpt.com/c/11111111-aaaa-4bbb-8ccc-222222222222');
  assert.deepEqual(h.notes.sort(), ['I run a bakery', 'User has two cats.']);
});
test('Claude export', async () => {
  const h = await readHistory([json([claude])]);
  assert.deepEqual([h.source, h.chats[0].messages, h.chats[0].title], ['Claude', ['hello'], 'Untitled chat']);
});
test('the same chat in two files counts once', async () => assert.equal((await readHistory([json([chat]), json([chat])])).chats.length, 1));
test('ZIP with numbered files, packed and unpacked', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hist-'));
  fs.writeFileSync(path.join(d, 'conversations-000.json'), JSON.stringify([chat]));
  fs.writeFileSync(path.join(d, 'conversations-001.json'), JSON.stringify([claude]));
  fs.writeFileSync(path.join(d, 'shared_conversations.json'), '[]');
  for (const level of ['0', '8']) {
    execFileSync('python3', ['-I', '-c', `import zipfile,os,sys
z=zipfile.ZipFile(sys.argv[1]+'/x.zip','w',int(sys.argv[2]))
for f in sorted(os.listdir(sys.argv[1])):
    if f.endswith('.json'): z.write(sys.argv[1]+'/'+f,'export/'+f)
z.close()`, d, level]);
    assert.equal((await readHistory([new Blob([fs.readFileSync(path.join(d, 'x.zip'))])])).chats.length, 2);
  }
  fs.rmSync(d, { recursive: true });
});
test('clear errors for the wrong file', async () => {
  await assert.rejects(readHistory([new Blob(['hello'])]), /not-json/);
  await assert.rejects(readHistory([json({ a: 1 })]), /not-a-chat-file/);
  await assert.rejects(readHistory([new Blob(['PK\u0003\u0004nope'])]), /not-a-zip/);
});
test('a chat id that is not an id never becomes a link', async () => assert.equal((await readHistory([json([{ ...chat, conversation_id: '../../evil?x=1' }])])).chats[0].url, null));
