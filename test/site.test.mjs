import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { grouped, megabytes } from '../tools/lib/text.mjs';
import { markdown } from '../tools/lib/markdown.mjs';
import { officialLink, collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite, readFolder } from '../tools/check.mjs';
import { judgeClaims, judgeSecurity } from '../tools/claims.mjs';
import { inputs, stage } from '../tools/stage.mjs';
import { serve } from '../tools/preview.mjs';
import { github, release, review, HASH, NOW } from './github.mjs';

const given = inputs();
const build = async (options = {}) => {
  const releases = options.releases ?? await collect({ snapshot: given.snapshot, approved: given.approved });
  return buildSite({ ...given, ...options, releases });
};
const judge = (files, more = {}) => judgeSite({ files, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media, ...more });
const made = async (list, approved, options) => ({ releases: await collect({ snapshot: null, approved, live: true, now: NOW, fetch: github(list, options) }) });

test('the news names every point that the security notes of the app name for that version', () => {
  const notes = '# Security\n\n## Corrected in 0.2.0\n\nPlease update.\n\n- **Files.** Affected: you read\n  a file.\n- **Pages.** Affected: you opened a page.\n\n## Corrected in 0.1.0\n\n- **Old.** Affected: all.\n', about = (says, file = 'SECURITY.md') => ({ text: 'x', evidence: [{ file, says }] });
  assert.deepEqual(judgeSecurity('v0.2.0', notes, [about('you read a file.'), about('you opened a page.')]), []);
  assert.deepEqual(judgeSecurity('v0.2.0', notes, [about('you read a file.'), about('you opened a page.', 'docs/OTHER.md')]), ['news of v0.2.0: nothing about "Pages." in SECURITY.md']);
  assert.equal(judgeSecurity('v0.1.0', notes, []).length, 1);
  assert.deepEqual([judgeSecurity('v0.3.0', notes, []), judgeSecurity('v0.3.0', null, [])], [[], []]);
});
test('Markdown: what we use', () => {
  const { html, headings } = markdown('# A `b` *c*\n\nOne **two**\nthree [four](x)\n\n- a\n  more\n- b\n\n1. x\n\n| H | I |\n| --- | --- |\n| 1 | 2 |\n\n```\n<b>\n```', { ids: new Set(), link: () => '/y' });
  assert.match(html, /<h1 id="a-b-c">A <code>b<\/code> <em>c<\/em><\/h1>/); assert.equal(headings.length, 1);
  assert.match(html, /<p>One <strong>two<\/strong> three <a href="\/y">four<\/a><\/p>/);
  assert.match(html, /<ul><li>a more<\/li><li>b<\/li><\/ul>/); assert.match(html, /<ol><li>x<\/li><\/ol>/);
  assert.match(html, /<th scope="row">1<\/th><td>2<\/td>/); assert.match(html, /<code>&lt;b&gt;<\/code>/);
});
const HOSTILE = [
  '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '[x](JaVaScRiPt:alert(1))', '[x](data:text/html,<script>1</script>)',
  '[x](https://example.org/)', '[x](//example.org)', '![x](https://example.org/t.gif)', '[x](https://github.com/OpenIteration/DENBOX-AI/../../evil/x)', '[x](https://github.com/OpenIteration/DENBOX-AI-fake/x)',
  '[x](https://github.com/OpenIteration/DENBOX-AI/a"onmouseover="alert(1))', '`</code><script>`', '| <script> | b |\n| --- | --- |\n| <svg onload=1> | c |', '# <iframe src=x>', '> <object>',
  '::download preview', ':::note\n<b>\n:::', '\u0001' + '0\u0002', '[<b>x</b>](y)', '<a href="https://example.org">x</a>', '&lt;script&gt;',
].join('\n\n');
test('Markdown from elsewhere stays text', () => {
  const { html } = markdown(HOSTILE, { link: officialLink, top: 4 });
  assert.doesNotMatch(html, /<(?!\/?(?:p|h[1-6]|ul|ol|li|strong|em|code|pre|blockquote|table|thead|tbody|tr|th|td|div|br)\b)/);
  assert.doesNotMatch(html, /<[^>]*\shref=|class="box|class="note/); assert.doesNotMatch(html, /<[^>]*\son[a-z]+=/);
});
test('hostile release notes and names cannot change a page', async () => {
  const body = `## What is new\n${HOSTILE}\n\n## Known limitations\n${HOSTILE}`;
  const rel = release('v0.98.0', { body }); rel.name = '</title><script>alert(1)</script>';
  const files = await build(await made([rel], [review('v0.98.0')]));
  for (const p of ['downloads/index.html', 'versions/index.html']) assert.doesNotMatch(files[p], /<script|<img src=x|<iframe|<svg|example\.org"/);
  assert.match(files['versions/index.html'], /&lt;script&gt;/);
  assert.deepEqual(judge(files, { approved: [review('v0.98.0')] }).filter((b) => !/slogan/.test(b)), []);
});

test('the real site passes the inspection', async () => assert.deepEqual(judge(await build()), []));
test('the menu needs no script and marks the current page', async () => {
  const files = await build(), shown = given.site.pages.filter((p) => !p.hidden);
  for (const p of shown) {
    const html = files[`${p.path}index.html`], menu = /<button type="button" class="menu-button" popovertarget="main-menu">Menu<\/button><nav aria-label="Main" id="main-menu" popover>(.*?)<\/nav>/.exec(html)[1];
    assert.equal((menu.match(/<a /g)).length, shown.length); assert.deepEqual([...menu.matchAll(/aria-current="page">([^<]*)/g)].map((m) => m[1]), [p.menu]);
  }
});
test('another base path works everywhere', async () => {
  for (const base of ['/', '/a/b/']) { const files = await build({ base }); assert.deepEqual(judge(files, { base }), []); assert.doesNotMatch(files['index.html'], /href="\/DENBOX-AI-Website\//); }
  await assert.rejects(build({ base: 'x' })); await assert.rejects(build({ base: '/x' })); await assert.rejects(build({ base: '/"><script>/' }));
});
test('the download page: warning, name, size and checksum before the button', async () => {
  const html = (await build())['downloads/index.html'];
  const at = (s) => { const i = html.indexOf(s); assert.ok(i > 0, s); return i; };
  const { tag, size, sha256 } = given.approved[0], button = at(`Download the preview for Mac (${megabytes(size)})`);
  for (const s of ['No Apple Developer ID signature, not notarized', '<dt>Channel</dt><dd>Developer preview</dd>', 'Apple silicon (M1 or later). It doesn’t run on Macs with an Intel processor', 'macOS 14 or later', 'not notarized by Apple', `Version ${tag.slice(1)}`, `${grouped(size)} bytes`, sha256]) assert.ok(at(s) < button, s);
  assert.match(html, /There is no stable version yet\./);   // The box for the Mac has nothing of Windows, and the one for Windows nothing of the Mac. test/windows.test.mjs looks at Windows. The steps name the size and the list with the same checksum.
  const box = (id) => html.slice(html.indexOf(`aria-labelledby="${id}"`)).split('</section>')[0]; assert.doesNotMatch(box('dl-preview'), /Windows|\.exe|\.zip/); assert.doesNotMatch(box('dl-windows'), new RegExp(`\\.dmg|${sha256}|DENBOX-AI/releases`));
  const twin = (name) => html.slice(html.indexOf(`<p class="twin-name">${name}</p>`)).split('</div>')[0].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.match(twin('Mac'), new RegExp(`Version ${tag.slice(1).replaceAll('.', '\\.')} .*Developer preview.*Apple silicon \\(M1 or later\\), macOS 14 or later.*Not signed or notarized by Apple.*${megabytes(size)}.*Get the Mac app`)); const [pc] = given.windows.approved; assert.match(twin('Windows'), new RegExp(`Version ${pc.tag.slice(1).replaceAll('.', '\\.')} .*does much less.*Intel or AMD, 64 bit.*Not signed.*${megabytes(pc.files.setup.size)}, as a ZIP ${megabytes(pc.files.zip.size)}.*Get the preview for Windows`)); assert.match(html, /There is no stable version yet/);
  assert.ok(html.includes(`The size must be ${grouped(size)} bytes`)); assert.ok(html.includes(`<code>SHA256SUMS.txt</code> on <a href="https://github.com/OpenIteration/DENBOX-AI/releases/tag/${tag}">`));
  assert.match(html, /last checked against GitHub on \d+ \w+ 20\d\d/);
});
test('no match, no download button: every page keeps the way to the official page', async () => {
  const cases = [
    await made([release('v0.98.0', { digest: null, sums: null })], [review('v0.98.0')]),
    await made([release('v0.98.0')], [review('v0.98.0')], { served: 5 }),
    await made([release('v0.98.0')], []),
    { releases: await collect({ snapshot: null, approved: given.approved }) },
    await made([], given.approved),
  ];
  for (const c of cases) {
    // Without Windows there is no file at all. With it, only its own two.
    assert.deepEqual([...new Set(Object.values(await build(c)).join().match(/https:[^"]*\/releases\/download\/[^"]*/g))].map((a) => a.replace(/^.*OpenIteration\/([^/]*)\/.*\.(\w+)$/, '$1 $2')), ['DENBOX-AI-for-Windows exe', 'DENBOX-AI-for-Windows zip']);
    const files = await build({ ...c, windows: undefined }), html = files['downloads/index.html'];
    assert.doesNotMatch(Object.values(files).join(), /releases\/download\/|class="button" href="https:/);
    assert.match(html, /https:\/\/github\.com\/OpenIteration\/DENBOX-AI\/releases/); assert.match(html, /<p class="twin-name">Mac<\/p><p>(?:<strong>[^<]*<\/strong>(?:, no verified file)?)<\/p><p class="alone"><a /, 'the card names no chip, size or signature');
    assert.deepEqual(judge(files), []);
  }
});
test('a signed and notarized stable release has no warning', async () => {
  const ok = [review('v1.0.0', { signed: true, notarized: true })];
  const files = await build(await made([release('v1.0.0', { prerelease: false })], ok)), html = files['downloads/index.html'];
  const box = html.slice(html.indexOf('<h2 id="dl-stable"'), html.indexOf('<h2 id="dl-preview"'));
  assert.match(box, new RegExp(HASH)); assert.doesNotMatch(box, /class="warning"/); assert.match(box, /Download DENBOX AI for Mac/); assert.match(box, /Signed with an Apple Developer ID, notarized by Apple/);
});

test('the inspection finds what must not be published', async () => {
  const good = await build();
  const broken = (change, word) => { const f = { ...good }; change(f); assert.match(judge(f).join('\n'), word); };
  const edit = (page, a, b) => (f) => { assert.ok(f[page].includes(a), a); f[page] = f[page].replace(a, b); };
  const end = '</main>';
  broken((f) => { f['notes.md'] = 'x'; }, /not on the list/);
  broken((f) => { delete f['help/index.html']; }, /missing|leads nowhere/);
  broken(edit('index.html', 'href="/DENBOX-AI-Website/tour/"', 'href="/DENBOX-AI-Website/Tour/"'), /leads nowhere/);
  broken(edit('index.html', '#find-a-passage-in-your-documents', '#nothing'), /no such place/);
  if (given.site.mascot.shown) { broken(edit('robot/index.html', 'assets/mascot-awake-light-800.webp', 'assets/mascot-awake-light-801.webp'), /picture is missing/);
  broken(edit('robot/index.html', 'data-frames="/DENBOX-AI-Website/assets/mascot-unfold-"', 'data-frames="/DENBOX-AI-Website/assets/mascott-unfold-"'), /data-frames.*mascott-unfold-light-small/);
  broken((f) => { delete f['assets/mascot-unfold-dark-large.webp']; }, /data-frames.*mascot-unfold-dark-large/); }
  broken(edit('help/index.html', end, '<script src="https://example.org/t.js"></script></main>'), /script/);
  broken(edit('help/index.html', end, '<img src="https://example.org/t.gif" alt="" width="1" height="1"></main>'), /loads/);
  broken(edit('help/index.html', end, '<a href="https://example.org/">x</a></main>'), /link to example.org/);
  broken(edit('help/index.html', end, '<p>/Users/somebody/x</p></main>'), /somebody’s computer/);
  broken(edit('help/index.html', end, '<p>a.person@example.org</p></main>'), /e-mail/);
  broken(edit('build.json', '{', `{"t":"ghp_${'a'.repeat(36)}",`), /key/);
  broken(edit('help/index.html', end, '<h1>Two</h1></main>'), /2 <h1>/);
  broken(edit('help/index.html', end, '<p>Run xattr -d first</p></main>'), /switching off protection/);
  broken(edit('help/index.html', end, '<p>10,000 downloads</p></main>'), /count/);
  broken(edit('index.html', given.claims.claims['plan-signed'].text, `</p></li></ul><p>${given.claims.claims['plan-signed'].text}`), /not labelled/);
  broken(edit('downloads/index.html', `/releases/download/${given.approved[0].tag}/`, '/releases/download/v0.15.0/'), /not reviewed/);
  broken((f) => { f['downloads/index.html'] = f['downloads/index.html'].replaceAll('not notarized by Apple', 'fine'); }, /no warning/);
  broken((f) => { f['help/index.html'] = f['privacy/index.html']; }, /title also used/);
});
test('content mistakes stop the build', async () => {
  const page = (body, head = 'title: T\ndescription: D') => build({ sources: { ...given.sources, help: `---\n${head}\n---\n${body}` } });
  await assert.rejects(page('::claims nothing'), /unknown statement/); await assert.rejects(page('[x](page:nowhere)'), /unknown page/);
  await assert.rejects(page('[x](https://example.org/)'), /not allowed/); await assert.rejects(page('[x](http://github.com/)'), /not allowed/);
  await assert.rejects(page('::strange'), /unknown block/); await assert.rejects(page(':::note\nx'), /never closed/); await assert.rejects(page('x', 'title: T'), /description/);
});
test('statements need evidence that says so', () => {
  const one = (c) => judgeClaims({ source: { tag: 'v1' }, states: { available: '', preview: '', planned: '' }, claims: { x: c } }, (f) => (f === 'a.md' ? 'It  runs\non a Mac' : null), undefined, (word) => (word === 'mac' ? ['b.js'] : []));
  assert.deepEqual(one({ state: 'available', text: 't', evidence: [{ file: 'a.md', says: 'runs on a Mac' }] }), []);
  assert.match(one({ state: 'available', text: 't', evidence: [{ file: 'a.md', says: 'runs on Windows' }] })[0], /does not say/);
  assert.match(one({ state: 'planned', text: 't', evidence: [{ lacks: 'mac' }] })[0], /b\.js mentions "mac", look again/);
  assert.match(one({ state: 'planned', text: 't', evidence: [{ file: 'a.md', lacks: 'linux' }] })[0], /names no file/);
  assert.deepEqual(one({ state: 'planned', text: 't', evidence: [{ lacks: 'linux' }] }), []);
  assert.match(one({ state: 'available', text: 't', evidence: [{ file: 'b.md' }] })[0], /is not in/);
  assert.match(one({ state: 'done', text: 't', evidence: [] }).join(), /unknown state.*no evidence/);
  assert.match(one({ state: 'preview', text: 't', evidence: [{ file: 'a.md' }] })[0], /name its limit/);
});

test('staging writes the site, and refuses to empty a foreign folder', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'site-'));
  try {
    const { folder } = await stage({ out, log: () => {} });
    writeFileSync(path.join(folder, 'old.html'), 'x');
    await stage({ out, log: () => {} });
    // What is staged comes from the files of the project.
    const real = inputs(); assert.deepEqual(judgeSite({ files: readFolder(folder), site: real.site, claims: real.claims, approved: real.approved, windows: real.windows, media: real.media }), []);
    mkdirSync(path.join(out, 'mine')); writeFileSync(path.join(out, 'mine/keep.txt'), 'x');
    await assert.rejects(stage({ out, base: '/mine/', log: () => {} }), /other files/);
    const server = await serve(out), at = `http://127.0.0.1:${server.address().port}`;
    const get = (p) => fetch(at + p, { redirect: 'manual' });
    assert.equal((await get('/DENBOX-AI-Website/help/')).status, 200); assert.equal((await get('/DENBOX-AI-Website/help')).status, 301);
    const lost = await get('/DENBOX-AI-Website/a/b/c'); assert.equal(lost.status, 404); assert.match(await lost.text(), /This page doesn’t exist/);
    assert.equal((await get('/DENBOX-AI-Website/%2e%2e/%2e%2e/%2e%2e/etc/hosts')).status, 404); assert.equal((await get('/%zz')).status, 400);
    server.close(); server.closeAllConnections();
  } finally { rmSync(out, { recursive: true, force: true }); }
});
test('an address of our own documents in the notes becomes a link with a short name', async () => {
  const at = 'https://github.com/OpenIteration/DENBOX-AI/blob/v0.98.0/docs/KNOWN_ISSUES.md', files = await build(await made([release('v0.98.0', { body: `## Known faults\n- Everything else: ${at}\n- Elsewhere: https://example.org/docs/KNOWN_ISSUES.md` })], [review('v0.98.0')]));
  assert.ok(files['versions/index.html'].includes(`Everything else: <a href="${at}">known issues</a>`)); assert.doesNotMatch(files['versions/index.html'], /href="https:\/\/example/);
});
