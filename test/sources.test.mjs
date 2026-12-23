import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { missing } from '../tools/sources.mjs';

test('quotations are found through tags and line breaks, and a changed sentence is noticed', () => {
  const page = '<p>When a site is visited, the visitor&#x27;s <b>IP address</b>\n is logged .</p><script>"not text"</script>';
  assert.deepEqual(missing(["the visitor’s IP address is logged."], page), []); assert.deepEqual(missing(['nothing is logged', 'not text'], page), ['nothing is logged', 'not text']);
});
test('every page that rests on another public page links to it', () => {
  const { sources } = JSON.parse(readFileSync(new URL('../data/sources.json', import.meta.url)));
  for (const page of new Set(sources.map((s) => s.page))) {
    const text = readFileSync(new URL(`../content/${page}.md`, import.meta.url), 'utf8');
    assert.ok(sources.some((s) => s.page === page && text.includes(s.href)), page); for (const s of sources) assert.ok(s.says.length && s.href.startsWith('https://'), s.href);
  }
});
