import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the built page is one file that is not allowed to connect to anything', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  assert.match(head, /default-src 'none'/);
  assert.match(head, /connect-src 'none'/);
  assert.match(head, /form-action 'none'/);
  assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)=["']?(https?:)?\/\//i);
});

test('the built page holds the weights that are in the repository', () => {
  const w = JSON.stringify(JSON.parse(fs.readFileSync(new URL('../src/weights.json', import.meta.url), 'utf8'))).replace(/</g, '\\u003c');
  assert.ok(html.includes(w));
});
