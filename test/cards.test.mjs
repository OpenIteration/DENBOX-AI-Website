import test from 'node:test';
import assert from 'node:assert/strict';
import { memory, modelCards, sizeOf, STATES } from '../tools/lib/cards.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), { models } = given.models, model = (id) => models.find((m) => m.id === id);
const files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }), html = files['models/index.html'];
const cards = html.split('<article ').slice(1).map((s) => s.slice(0, s.indexOf('</article>')));
const judge = (f) => judgeSite({ files: f, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }).join('\n');

test('every model has a card with its state, its page and a guide', () => {
  assert.equal(cards.length, models.length);
  models.forEach((m, i) => {
    assert.ok(cards[i].includes(`>${STATES[m.denbox.state]}</span>`), m.id); assert.ok(cards[i].includes(`href="${m.source.url}"`), m.id);
    assert.match(cards[i], m.denbox.state === 'not-supported' ? /help\/#the-model-is-not-offered-or-says-it-cant-be-used/ : m.denbox.first ? /start\/#just-write/ : /help\/#set-up-a-model/);
  });
});
test('“How to set it up” leads to steps that end with that model', () => {
  // A first message downloads one of these two and no other. Which one depends on the Mac, so each card also gives the name to search for.
  assert.deepEqual(models.filter((m) => m.denbox.first).map((m) => m.id), ['qwen3-1.7b-4bit', 'qwen3-vl-4b-4bit']);
  models.forEach((m, i) => {
    const runs = m.denbox.state !== 'not-supported';
    assert.equal(cards[i].includes('start/#just-write'), Boolean(m.denbox.first), m.id);
    assert.equal(cards[i].includes(`<dt>Search for</dt><dd><code>${m.source.repo.split('/')[1]}</code></dd>`), runs, m.id);
  });
  assert.match(files['start/index.html'], /id="just-write"(?:(?!<h2)[^])*?Do you want the other one\? <a href="[^"]*help\/#set-up-a-model"/);
  assert.match(files['help/index.html'], /id="set-up-a-model"[^]*?set the list of formats beside the field to <strong>GGUF<\/strong> first/);
});
test('“tested” stands only where the data says so', () => {
  models.forEach((m, i) => {
    assert.equal(cards[i].includes('>Tested</span>'), m.denbox.state === 'tested', m.id);
    for (const [k, name] of [['text', 'Text'], ['pictures', 'Pictures'], ['tools', 'Tools']]) assert.equal(cards[i].includes(`${name}: tested`), m.capabilities[k] === 'tested', `${m.id} ${k}`);
  });
});
test('what is unknown is shown as not known', () => {
  models.forEach((m, i) => assert.ok(cards[i].includes(`Tools: ${['qwen3-vl-4b-4bit', 'qwen3-0.6b-gguf-q8'].includes(m.id) ? 'tested' : 'not known'}`), m.id));
  assert.match(memory(model('gemma-3-4b-it-4bit')), /^Not known, because the publisher leaves out details\. The app then plans with about 25 GB/);
  assert.match(memory(model('qwen3-8b-gguf-q4')), /^About 8 GB in the app’s estimate\. That needs a Mac with 16 GB or more/); assert.match(memory(model('deepseek-v2-lite-4bit')), /^Not known/); assert.match(memory({ ...model('qwen3-8b-4bit'), downloadBytes: 'unknown' }), /^Not known/);
  const blank = { ...model('gpt-oss-20b-mxfp4'), license: 'unknown', downloadBytes: 'unknown', weightBytes: 'unknown', quantization: { label: 'unknown', bits: 'unknown', mixed: 'unknown' } };
  const one = modelCards({ ...given.models, models: [blank] }, (t) => t, 'v7.8.9');
  assert.match(one, /<dt>License<\/dt><dd>Not known/); assert.match(one, /<dt>Download<\/dt><dd>Not known/); assert.match(one, /data-size="unknown"/); assert.match(one, /<option value="unknown">Not known/);
  assert.doesNotMatch(one, /NaN|undefined|null|0\.0 GB/);
});
test('memory and size', () => {
  assert.equal(memory(model('qwen3-1.7b-4bit')), 'About 3.6 GB in the app’s estimate.');
  assert.equal(memory(model('llama-3.3-70b-4bit')), 'About 44.2 GB in the app’s estimate. That needs a Mac with 64 GB or more.');
  assert.deepEqual(['qwen3-1.7b-4bit', 'qwen3-8b-4bit', 'llama-3.3-70b-4bit'].map((id) => sizeOf(model(id))), ['small', 'medium', 'large']);
});
test('hostile text in the catalog stays text', () => {
  const bad = '"><script>alert(1)</script>', one = modelCards({ ...given.models, models: [{ ...model('qwen3-8b-4bit'), name: bad, license: bad, publisher: bad, original: `${bad}/x`, denbox: { ...model('qwen3-8b-4bit').denbox, text: bad } }] }, (t) => t, 'v7.8.9');
  assert.doesNotMatch(one, /<script|data-words="[^"]*"[^>]*alert/);
});
test('scripts only where they are named, and only what they need', () => {
  const his = given.site.mascot.shown ? { 'index.html': ['world.mjs'], 'robot/index.html': [...given.media.alive ? ['alive.mjs'] : [], 'unfold.mjs'], 'tour/index.html': ['figure.mjs'] } : {}, own = { ...his, ...Object.fromEntries(['tour/index.html', 'scene/index.html'].map((n) => [n, [...his[n] ?? [], 'lamp.mjs'].sort()])), 'models/index.html': ['models.js'], 'fit/index.html': ['calculator.mjs'], 'help/index.html': ['help.mjs'], 'moonrise/index.html': ['moonrise.mjs'] };
  for (const [name, text] of Object.entries(files).filter(([n]) => n.endsWith('.html'))) { assert.deepEqual([...text.matchAll(/<script(?:[^>]*src="[^"]*\/([^"]+)")?/g)].map((m) => m[1]).sort(), own[name] ?? [], name); assert.equal(text.includes("script-src 'self'"), name in own, name); }
  const swap = (page, a, b) => { assert.ok(files[page].includes(a), a); return judge({ ...files, [page]: files[page].replace(a, b) }); };
  assert.equal(judge(files), '');
  assert.match(swap('models/index.html', '</main>', '<script>1</script></main>'), /script, form/);
  assert.match(swap('models/index.html', '</main>', '<script src="/DENBOX-AI-Website/assets/models.js" defer></script></main>'), /script, form/);
  assert.match(swap('models/index.html', ' id="model-filter"', ' id="model-filter"><form action="/x"></form><p'), /script, form/);
  assert.match(swap('models/index.html', "script-src 'self'", "script-src 'self' 'unsafe-inline'"), /security policy/);
  assert.match(swap('downloads/index.html', '</main>', '<input name="x"></main>'), /script, form/);
  assert.match(swap('help/index.html', "default-src 'none'", "default-src 'self'"), /security policy/);
  for (const code of ['fetch("/x")', 'document.cookie', 'localStorage.x = 1', 'new WebSocket(x)', 'location = "x"', 'navigator.sendBeacon(x)', 'e.innerHTML = x', 'import("x")', 'new Image().src = "https://example.org"']) assert.match(judge({ ...files, 'assets/models.js': `${files['assets/models.js']}\n${code}` }), /may send, store or load/, code);
});
test('his motion as a row of pictures: hidden until the script runs, its pictures never load by themselves', { skip: !given.site.mascot.shown && 'without the mascot' }, () => {
  const home = files['robot/index.html'], sheets = Object.keys(files).filter((n) => n.includes('mascot-unfold-'));
  assert.match(home, /<button type="button" [^>]*id="unfold"[^>]* hidden>Watch Denbo unfold<\/button>/); assert.equal(sheets.length, 4);
  const swap = (page, a, b) => { assert.ok(files[page].includes(a), a); return judge({ ...files, [page]: files[page].replace(a, b) }); };
  assert.match(swap('robot/index.html', '</main>', '<img src="/DENBOX-AI-Website/assets/mascot-unfold-dark-large.webp" alt="x"></main>'), /at once/);
  assert.match(swap('assets/models.js', 'function show(event) {', 'function show(event) { new Image().src = "x";'), /only the motion/);
  assert.doesNotMatch(files['assets/unfold.mjs'], /scroll|Audio|setInterval|wheel/);
});
test('the world on the home page: its parts may do less than any other script, and nothing slips in', { skip: !given.site.mascot.shown && 'without the mascot' }, () => {
  const put = (name, code) => judge({ ...files, [name]: `${files[name]}\n${code}` }), HOME = 'assets/world.mjs';
  for (const code of ['fetch("/x")', 'localStorage.getItem(KEEP)', "localStorage.setItem('other', 'x')", 'localStorage.x = 1', "import('./world/start.mjs')", "import('./other.mjs')", 'location = "x"', 'e.innerHTML = x', 'KEEP']) assert.match(put(HOME, code), /assets\/world\.mjs: (?:may send|keeps something else)/, code);
  for (const code of ['new Image()', "document.createElement('img')", "document.createElement('script')"]) assert.match(put(HOME, code), /assets\/world\.mjs: only the motion/, code);
  for (const code of ['fetch("/x")', "await fetch(address, { credentials: 'omit', redirect: 'error' })", 'localStorage.x = 1', 'navigator.sendBeacon(x)', 'navigator.userAgent', 'location.href = "x"', 'window.location = x', 'window.open("x")', 'e.innerHTML = x', "import('./x.mjs')", "import { x } from './nothing.mjs';", "import { x } from '../fit.mjs';", "import x from 'https://example.org/x.mjs';", 'new Worker(x)', "'https://example.org'", "eval('x')"]) assert.match(put('assets/world/grains.mjs', code), /assets\/world\/grains\.mjs: may send/, code);
  for (const code of ['new Image()', "document.createElement('canvas')", 'x.src = y']) assert.match(put('assets/world/rings.mjs', code), /assets\/world\/rings\.mjs: only the motion/, code);
  assert.match(judge({ ...files, 'assets/world/more.mjs': 'export const a = 1;' }), /world\/more\.mjs: not on the list[^]*world\/more\.mjs: a script that no page names/);
  const { 'assets/world/start.mjs': gone, ...rest } = files; assert.ok(gone); assert.match(judge(rest), /world\/start\.mjs: missing/);
});
