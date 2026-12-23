import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { gaps, SERVERS } from '../tools/privacy.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) });
const text = (n) => readFileSync(new URL(`../content/${n}.md`, import.meta.url), 'utf8'), app = text('privacy'), web = text('web');

test('a server that is new in the app or missing on the page is noticed', () => {
  const code = Object.keys(SERVERS).map((h) => `get('https://${h}/x')`).join('\n');
  assert.deepEqual(gaps(code, app), []);
  assert.deepEqual(gaps(`${code} https://stats.example.com/v1`, app), ['the code names stats.example.com, the page does not']);
  assert.deepEqual(gaps(code, app.replaceAll('eCFR', '')), ['the page does not say "eCFR" (www.ecfr.gov)']);
});
test('the website lists exactly the websites its links lead to, and loads nothing from them', () => {
  const pages = Object.entries(files).filter(([n]) => n.endsWith('.html')), hosts = new Set();
  for (const [name, html] of pages) {
    for (const [, h] of html.matchAll(/<a [^>]*href="https?:\/\/([^/"]+)/g)) hosts.add(h);
    assert.doesNotMatch(html, /<(script|img|source|iframe|video|audio)[^>]*(src|srcset)="(https?:)?\/\//, name);
    assert.ok(html.includes('<meta name="referrer" content="no-referrer">'), name);
  }
  assert.deepEqual([...web.matchAll(/^\| ([a-z.]+\.[a-z]+) \|/gm)].map((m) => m[1]).sort(), [...hosts].sort());
});
test('what a cloud model gets stands on the page, what it does not get too, and older versions are named', () => {
  for (const s of ['that you asked a cloud model, with its answers', 'The rest stays on your Mac', 'files and pictures', 'legal cases', 'answers from Knowledge', 'reports of the agent', 'use a new chat for a cloud model', 'Did you use a cloud model with version 0.16.0?']) assert.ok(app.includes(s), s);
  for (const s of ['Notes you saved are sent too', '**Memory**', 'a temporary chat uses no notes', 'A new chat starts without any']) assert.ok(app.includes(s), s);
  const { cloud, legal, knowledge } = given.claims.claims;
  assert.match(cloud.limit, /the notes you saved go along/); assert.match(cloud.limit, /Files are not sent/); assert.match(legal.limit, /doesn’t get the earlier text/); assert.match(knowledge.limit, /don’t get its answers later/);
  for (const c of [cloud, legal, knowledge]) assert.doesNotMatch(c.limit, /0\.16\.0/);
});
