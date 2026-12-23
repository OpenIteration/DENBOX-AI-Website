import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs } from '../tools/stage.mjs';
import { find } from '../assets/search.mjs';

const given = inputs(), files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }), page = files['help/index.html'];
const text = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
// The same answers the script finds in the page: a heading of the third level and what follows it.
const answers = page.split(/(?=<h[23]\b)/).filter((s) => s.startsWith('<h3')).map((s) => { const [, id, title, rest] = /^<h3 id="([^"]+)">([^]*?)<\/h3>([^]*)$/.exec(s); return { id, title: text(title), also: /data-also="([^"]*)"/.exec(rest)?.[1] ?? '', text: text(rest), html: rest }; });

// Five questions in people's own words, one for each area: setup, slow answers, permissions, downloads, recovery.
const QUESTIONS = {
  'How do I install a model for the first time?': 'set-up-a-model',
  'why is it so slow': 'answers-are-slow',
  'it says not enough free memory': 'it-says-that-a-model-needs-more-memory',
  'It cannot click buttons in other apps, is a permission missing?': 'it-cant-press-anything-in-another-app',
  'My model download failed': 'the-download-stopped',
  'the app crashed, are my chats lost?': 'the-app-closed-by-itself',
};
test('questions in people’s own words lead to an answer that says what to do', () => {
  for (const [question, id] of Object.entries(QUESTIONS)) {
    assert.equal(find(question, answers)[0], id, `${question}: ${find(question, answers)}`);
    // Something to do: steps, or the page in the app that has to be opened, or a sentence that begins with what to do.
    assert.match(answers.find((a) => a.id === id).html, /<ol>|<strong>Preferences<\/strong>|<p>Open it again/, id);
  }
});
test('the search is forgiving, honest about nothing, and changes no answer', () => {
  assert.equal(find('downlo', answers)[0]?.includes('download') || find('downlo', answers).includes('the-download-stopped'), true);
  assert.ok(find('MEMORY PRESSURE', answers)[0] === 'it-says-that-a-model-needs-more-memory'); assert.ok(find('insufficient memory qwen4', answers)[0] === 'it-says-that-a-model-needs-more-memory'); for (const q of ['0.16.0 security', '0.16.1 security']) assert.ok(find(q, answers)[0] === 'i-still-have-an-older-version', q); assert.ok(find('chats disappeared', answers)[0] === 'my-chats-are-gone'); assert.ok(find('uninstall', answers)[0] === 'how-do-i-remove-everything');
  assert.deepEqual(find('zebra', answers), []); assert.deepEqual(find('  ?! ', answers), []); assert.ok(find('download', answers).length <= 6);
});
test('everything can be read without the script', () => {
  assert.ok(answers.length >= 24); assert.doesNotMatch(page, /<details(?! class="sources")/);
  for (const a of answers) { assert.ok(a.also, `${a.id}: no other words`); assert.ok(a.text.trim().length > 40, a.id); assert.doesNotMatch(a.html.replace(/<span hidden data-also="[^"]*"><\/span>/, ''), / hidden/, a.id); }
  assert.match(page, /id="help-search"[^>]* hidden>/);
  const often = /<nav class="often"[^]*?<\/nav>/.exec(page)[0], links = [...often.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(links.sort(), Object.values(QUESTIONS).sort());
});
