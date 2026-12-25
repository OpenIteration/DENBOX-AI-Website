import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { gaps, SERVERS } from '../tools/privacy.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), releases = await collect({ snapshot: given.snapshot, approved: given.approved }), files = buildSite({ ...given, releases });
const text = (n) => readFileSync(new URL(`../content/${n}.md`, import.meta.url), 'utf8'), app = text('privacy'), web = text('web');

test('a server that is new in the app or missing on the page is noticed', () => {
  const code = Object.keys(SERVERS).map((h) => `get('https://${h}/x')`).join('\n');
  assert.deepEqual(gaps(code, app), []);
  assert.deepEqual(gaps(`${code} https://stats.example.com/v1`, app), ['the code names stats.example.com, the page does not']);
  assert.deepEqual(gaps(code, app.replaceAll('eCFR', '')), ['the page does not say "eCFR" (www.ecfr.gov)']);
});
test('the website lists exactly the websites its links lead to, and loads nothing from them', () => {
  const always = [...web.matchAll(/^\| ([a-z.]+\.[a-z]+) \|/gm)].map((m) => m[1]);
  for (const [made, said] of [[files, always]]) {
    const pages = Object.entries(made).filter(([n]) => n.endsWith('.html')), hosts = new Set();
    for (const [name, html] of pages) {
      for (const [, h] of html.matchAll(/<a [^>]*href="https?:\/\/([^/"]+)/g)) hosts.add(h);
      assert.doesNotMatch(html, /<(script|img|source|iframe|video|audio)[^>]*(src|srcset)="(https?:)?\/\//, name);
      assert.ok(html.includes('<meta name="referrer" content="no-referrer">'), name);
    }
    assert.deepEqual([...said].sort(), [...hosts].sort());
  }
});
test('what a cloud model gets stands on the page, what it does not get too, and older versions are named', () => {
  for (const s of ['The app asks before each answer', 'Nothing is sent before you press **Send to the cloud**', 'up to eight earlier messages of the same chat, with the text of their files and their answers, also those of the model on your Mac', 'those of the app itself', 'the text of files you attached', 'Read the text before you agree', 'The rest stays on your Mac', 'pictures, sound and video', 'legal cases', 'answers from Knowledge', 'reports of the agent', 'use a new chat for a cloud model', 'Did you use a cloud model with version 0.16.0?']) assert.ok(app.includes(s), s);
  for (const s of ['Notes you saved are part of it', '**Memory**', 'a temporary chat uses no notes', 'A new chat starts without any']) assert.ok(app.includes(s), s);
  const { cloud, legal, knowledge } = given.claims.claims;
  assert.match(cloud.limit, /earlier messages of the chat, notes you saved and the text of files you attach/); assert.match(cloud.limit, /Pictures, sound and video are not sent/); assert.match(cloud.text, /shows you the exact text it would send, and you decide/); assert.match(legal.limit, /a chat that you move out of its case too/); assert.match(knowledge.limit, /don’t get its answers later/);
  for (const c of [cloud, legal, knowledge]) assert.doesNotMatch(c.limit, /0\.16\.0/);
});
test('the table names every time the server of a code project is asked', () => {
  const rows = app.split('\n').filter((l) => l.startsWith('|') && l.includes('The server of that project'));
  assert.equal(rows.length, 2); assert.match(rows[0], /Pull or Push/); assert.match(rows[1], /Open a commit or switch branch in a partial clone.*missing files/);
  assert.match(given.claims.claims.network.limit, /partial clone.*opening a commit or switching branch can also request the missing files/);
});
