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
test('who looks for the warning about a damaged app finds when not to open it', () => {
  const app = 'macos-wont-open-the-app-what-should-i-do', file = 'it-says-a-file-is-wrong';
  for (const q of ['damaged', 'app is damaged', 'damaged app', 'DENBOX AI damaged', 'will damage your computer', 'virus', 'malware', 'can’t open']) assert.equal(find(q, answers)[0], app, `${q}: ${find(q, answers)}`);
  assert.match(answers.find((a) => a.id === app).text, /damaged, contains malware or will damage your computer\. Then don’t open it/);
  for (const q of ['damaged file', 'model file damaged']) assert.equal(find(q, answers)[0], file, `${q}: ${find(q, answers)}`);
  assert.equal(find('trash', answers)[0], 'how-do-i-remove-everything');
  // Who asks about a computer for another reason is not sent to the warning.
  for (const [q, id] of [['computer use', 'it-cant-press-anything-in-another-app'], ['new computer', 'set-up-a-model'], ['computer gets hot', 'answers-are-slow']]) assert.equal(find(q, answers)[0], id, `${q}: ${find(q, answers)}`);
});
test('Help and the news name what version 0.18.1 corrected, and what an update leaves as it was', () => {
  const list = /You have 0\.17\.1 or any version before it\?[^]*?<ol>([^]*?)<\/ol>/.exec(page)[1], parts = given.notices.news['v0.18.1'], of = (title) => parts.find((p) => p.title === title).changes.map((c) => c.text).join('\n'), news = parts.flatMap((p) => p.changes).map((c) => c.text).join('\n');
  // As many points as the news takes from SECURITY.md of the app. tools/claims.mjs says when one of them is missing in the news.
  assert.equal(list.split('<li>').length - 1, parts.flatMap((p) => p.changes).filter((c) => /^Did you/.test(c.text) && c.evidence.some((e) => e.file === 'SECURITY.md')).length);
  for (const what of [/Read file or transcribe/, /trust a folder on the Code page/, /write about online research in a legal case/, /name from its papers that also stands in a mail or web address/, /attach a legal-case or Knowledge document to an ordinary chat, and later delete that message/, /Delete permanently.{0,6}or.{0,6}Empty Trash.*can still hold such chats\. The update doesn’t delete these copies/, /connect a tool that sends or changes something, and a call to it got no answer\?.*look at the service itself before you repeat it/]) { assert.match(text(list).replace(/\s+/g, ' '), what); assert.match(news, what); }
  for (const where of [text(list), of('What was corrected')]) assert.match(where, /What was sent can’t be called back/);
  for (const where of [answers.find((a) => a.id === 'how-do-i-update-the-app').text, of('What to know before you update')]) for (const s of ['are not read again', 'adding the same file again changes nothing', 'remove them and add them again', 'Saved case analyses are not made again']) assert.ok(where.includes(s), s);
});
test('Help knows both new features, and whoever updates reads about the cloud model and the backup', () => {
  for (const [q, id] of [['invitation', 'make-an-invitation-a-budget-and-slides-from-my-files'], ['budget from my files', 'make-an-invitation-a-budget-and-slides-from-my-files'], ['3d scene', 'open-and-change-a-3d-scene'], ['desk lamp 3d', 'open-and-change-a-3d-scene']]) assert.equal(find(q, answers)[0], id, `${q}: ${find(q, answers)}`);
  const update = answers.find((a) => a.id === 'how-do-i-update-the-app').text, news = given.notices.news['v0.19.0'].find((p) => p.title === 'What to know before you update').changes.map((c) => c.text).join('\n');
  for (const where of [update, news]) { assert.match(where, /cloud model\? Choose it again once/); assert.match(where, /older version[^]*?projects[^]*?out of the backups it makes/); assert.match(where, /[Mm]ake your backup with (?:the new|this) version first/); }
  assert.match(answers.find((a) => a.id === 'i-still-have-an-older-version').text, /You have 0\.18\.1\?/);
  assert.ok(files['privacy/index.html'].includes('A 3D scene keeps its earlier states and the files you added to it'));
});
test('everything can be read without the script', () => {
  assert.ok(answers.length >= 24); // Folded are the sources and the questions about each older version, and a folded part opens without a script.
  assert.deepEqual([...page.matchAll(/<details(?! class="(?:sources|toc-small)")[^>]*><summary>([^<]*)/g)].map((m) => m[1]), ['Questions to go through, for each version']);
  for (const a of answers) { assert.ok(a.also, `${a.id}: no other words`); assert.ok(a.text.trim().length > 40, a.id); assert.doesNotMatch(a.html.replace(/<span hidden data-also="[^"]*"><\/span>/, ''), / hidden/, a.id); }
  assert.match(page, /id="help-search"[^>]* hidden>/);
  const often = /<nav class="often"[^]*?<\/nav>/.exec(page)[0], links = [...often.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(links.sort(), Object.values(QUESTIONS).sort());
});
