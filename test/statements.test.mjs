// Statements that an independent check found wrong once. Each is taken from the data, or tied to the published version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appNeed } from '../assets/fit.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite, modelSizes } from '../tools/lib/site.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), releases = await collect({ snapshot: given.snapshot, approved: given.approved }), build = (more = {}) => buildSite({ ...given, releases, ...more });
const files = build(), pages = Object.entries(files).filter(([n]) => n.endsWith('.html')), words = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const SIZED = ['downloads/index.html', 'compatibility/index.html', 'start/index.html'];
// The words as they are read: an inline tag leaves no gap, so "press <strong>Stop</strong>." stays "press Stop.".
const plain = (html) => html.replace(/<\/?(?:strong|em|code|a|b)\b[^>]*>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
/** One part of a page: from the heading with this id to the next heading. */
const part = (page, id) => plain(new RegExp(`id="${id}"[^]*?(?=<h[23]|$)`).exec(files[page])[0]);

test('how much a model takes comes from the list of models, on every page that says it', () => {
  const runs = given.models.models.filter((m) => m.denbox.state !== 'not-supported'), said = modelSizes(given.models.models), [, least, most] = /^(\d+) to (\d+) GB$/.exec(said).map(Number);
  for (const m of runs) assert.ok(m.downloadBytes / 1e9 <= most + 0.5 && m.downloadBytes / 1e9 >= least - 0.5, `${m.id} is outside ${said}`);
  for (const p of SIZED) { assert.ok(words(files[p]).includes(said), `${p}: ${said}`); assert.doesNotMatch(files[p], /1 to 25 GB/, p); }
  const models = structuredClone(given.models); models.models.find((m) => m.id === 'llama-3.3-70b-4bit').downloadBytes = 61e9;
  const later = build({ models }); for (const p of SIZED) assert.match(words(later[p]), /1 to 61 GB/, p);
  assert.throws(() => modelSizes([]), /no model with a known size/);
});
test('lists of changes are linked as they are in the published version, never as they are in unfinished work', () => {
  const tag = given.claims.source.tag, app = `https://github.com/${given.claims.source.repository}`;
  assert.ok(files['versions/index.html'].includes(`href="${app}/blob/${tag}/docs/CHANGELOG.md"`));
  for (const [f, html] of pages) for (const [, at, file] of html.matchAll(/\/DENBOX-AI\/blob\/([^/"]+)\/([^"#]+)/g)) if (/change/i.test(file)) assert.equal(at, tag, `${f}: ${file}`);
  for (const c of given.development.changes) for (const [f, html] of pages) assert.ok(!html.includes(c.commit), `${f} leads to ${c.commit}`);
});
test('Windows: an early preview, never without its limits, no word about plans', () => {
  for (const [f, html] of pages) assert.doesNotMatch(words(html), /Windows[^.]{0,60}(?:in development|planned|soon|\byet\b)|(?:in development|planned)[^.]{0,30}Windows/i, f);
  for (const [f, html] of pages) assert.doesNotMatch(words(html), /no (?:Windows )?version (?:to download|for Windows)|no Windows version|doesn’t run on[^.]*Windows/i, f);
  for (const p of ['index.html', 'downloads/index.html', 'compatibility/index.html', 'versions/index.html', 'help/index.html']) { const text = words(files[p]); assert.match(text, /early preview for Windows|For Windows 11 there is an early preview/i, p); assert.match(text, /not signed/i, p); assert.match(text, /no real PC/, p); assert.match(text, /does much less/, p); }
});
test('a statement about this version cites no notes of another version', () => {
  const notes = (e) => `docs/RELEASE-${(e.in === 'windows' ? given.claims.windows : given.claims.source).tag.slice(1)}.md`;
  for (const [id, c] of Object.entries(given.claims.claims)) for (const e of c.evidence) if (/RELEASE-\d/.test(e.file ?? '')) assert.equal(e.file, notes(e), id);
});
test('Help says for every older version what to look at after the update', () => {
  const html = files['help/index.html'], part = (id) => words(new RegExp(`id="${id}"[^]*?(?=<h[23]|$)`).exec(html)[0]), old = part('i-still-have-an-older-version');
  const group = (from, to) => { const a = old.indexOf(from), b = old.indexOf(to); assert.ok(a >= 0 && b > a, from); return old.slice(a, b); };
  assert.match(group('You have any version before', 'You have 0.16.0 to 0.16.4?'), /If another connection had a password at that time, please change that password/);
  const four = group('You have 0.16.0 to 0.16.4?', 'You have 0.16.0 to 0.16.3?'); for (const w of [/Remove connections you don’t know/, /look through its settings/, /look through what was changed/, /look through what was sent, ordered, changed or deleted/]) assert.match(four, w);
  const three = group('You have 0.16.0 to 0.16.3?', 'You have 0.16.0 or 0.16.1?'); for (const w of [/connections, plugins, scheduled tasks and the folders on the\s+Code\s+page/, /new token or password at your Git server/, /look through what was ordered, confirmed or changed/]) assert.match(three, w);
  assert.match(old.slice(old.indexOf('You have 0.16.0 or 0.16.1?')), /the questions above and these too/);
  assert.match(html, /id="how-do-i-update-the-app"[^]*?will probably block the new copy again[^]*?href="[^"]*downloads\/#install-on-a-mac"[^]*?<h[23]/); assert.match(files['downloads/index.html'], /id="install-on-a-mac"/);
  assert.match(part('my-chats-are-gone'), /A Time Machine backup made in that time can keep it/);
  for (const p of ['help/index.html', 'tour/index.html']) assert.match(words(files[p]), /On French, Belgian, Turkish Q and Dvorak keyboards/, p);
});
test('the long stop shortcut is promised for tasks in Mac apps only, and a task on the web has its own way', () => {
  const stop = part('help/index.html', 'how-do-i-stop-it-at-once');
  assert.match(stop, /In a task in Mac apps, Control-Option-Command-period also works from any app\./);
  assert.match(stop, /In a task on the web, press Stop Agent in the browser window, or Command-period while that window is in front\./);
  for (const [f, html] of pages) assert.doesNotMatch(plain(html), /(?:in the chat|Press Stop), or Control-Option-Command-period from any app/, f);
});
test('wherever it says what a backup leaves out, plugins are named, and restoring does not bring them to another Mac', () => {
  const out = /Models, passwords, tokens, plugins and the private folders of connections are not in (?:it|the backup)\./;
  assert.match(part('help/index.html', 'how-do-i-make-a-backup'), out);
  assert.match(part('help/index.html', 'how-do-i-restore-it'), /On another Mac, plugins stay blocked until you add them again\./);
  assert.match(given.claims.claims.backup.limit, out);
  for (const [f, html] of pages) assert.doesNotMatch(plain(html), /Models, passwords and tokens are not in/, f);
});
test('a model that needs the publisher’s approval is not offered as something an account would open', () => {
  assert.match(part('help/index.html', 'do-i-need-an-account'), /The app can’t download a model whose publisher has to approve you first, even with an account\./);
  assert.match(part('help/index.html', 'the-model-is-not-offered-or-says-it-cant-be-used'), /approve you first on Hugging Face\. The app can’t download such a model, also not with a token\./);
  for (const [f, html] of pages) assert.doesNotMatch(plain(html), /for models whose publisher asks for one/, f);
});
test('a visitor on a phone or tablet is told that the app does not run there', () => {
  for (const p of ['index.html', 'downloads/index.html', 'compatibility/index.html']) assert.match(plain(files[p]), /(?:Not|doesn’t run) on iPhone, iPad or Android/, p);
  assert.match(part('help/index.html', 'can-my-mac-run-it'), /It doesn’t run on iPhone, iPad or Android\. For Windows there is an app of its own\./);
});
test('every page about disk space says what each model download has to leave free, and the example sizes fit the list of models', () => {
  for (const p of SIZED) assert.match(plain(files[p]), /6 GB free/, p);
  const needs = (id) => Math.round(given.models.models.find((m) => m.id === id).downloadBytes / 1e9 + 6);
  assert.match(plain(files['start/index.html']), new RegExp(`Every model download, by itself or by a button, has to leave 6 GB free\\. For Qwen3 1\\.7B that is about ${needs('qwen3-1.7b-4bit')} GB of free space, for Qwen3-VL 4B about ${needs('qwen3-vl-4b-4bit')} GB\\.`));
});
test('a task that DENBOX does alone is given its own memory figures, taken from the list of models', () => {
  // 20480: the length of conversation the app plans a task with (SHORT in its agentworker.py, cited by the statement "alone"). No picture.
  const needs = (id) => { const m = given.models.models.find((x) => x.id === id); return Math.round(appNeed({ ...m, capabilities: { ...m.capabilities, pictures: 'no' } }, 20480)); };
  const said = `about ${needs('qwen3-1.7b-4bit')} GB( free)? with Qwen3 1\\.7B, ${needs('qwen3-vl-4b-4bit')} GB with Qwen3-VL 4B and ${needs('qwen3-8b-4bit')} GB with Qwen3 8B\\.`;
  for (const p of ['help/index.html', 'fit/index.html', 'tour/index.html']) assert.match(plain(files[p]), new RegExp(said), p);
});
test('whoever used a version before 0.18.1 is told what to look at, and which chat to start anew', () => {
  const old = part('help/index.html', 'i-still-have-an-older-version'), group = old.slice(old.indexOf('You have 0.17.1 or any version before it?'), old.indexOf('You have any version before 0.17.1?'));
  for (const w of [/Read file or transcribe\? That chat is not marked, also after the update\./, /Start a new chat before you ask a cloud model or another program about such things\./, /get a fresh copy of the project\./, /Look whether it is on for your cases\./]) assert.match(group, w);
  // The Versions page shows the entry for 0.18.1 once that release is there, so its sentence is read from the data.
  const said = /before (?:version 0\.18\.1|this version)\? That chat is not marked\. Start a new chat before you ask a cloud model or another program about such things\./;
  assert.match(plain(files['privacy/index.html']), said);
  assert.ok(given.notices.news['v0.18.1'].flatMap((p) => p.changes).some((c) => said.test(c.text)));
});
