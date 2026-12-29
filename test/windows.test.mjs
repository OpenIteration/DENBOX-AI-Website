// The files for Windows: what is offered, what stops an offer, and which words have to stand beside it. Nothing here touches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAKEN, WINDOWS_TOO_MUCH, WINDOWS_WARNINGS, judgeSite } from '../tools/check.mjs';
import { judgeEvidence } from '../tools/claims.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { day, grouped, megabytes } from '../tools/lib/text.mjs';
import { WINDOWS_REPO, collectWindows, judgeWindows, offerWindows, readWindows, savedWindows, windowsNames } from '../tools/lib/windows.mjs';
import { inputs } from '../tools/stage.mjs';
import { answer } from './github.mjs';

const given = inputs(), mac = await collect({ snapshot: given.snapshot, approved: given.approved }), [review] = given.windows.approved, PAGE = 'downloads/index.html', AT = `https://github.com/${WINDOWS_REPO}/releases`;
const build = (more = {}) => buildSite({ ...given, releases: mac, ...more }), files = build(), html = files[PAGE];
const judge = (f, more = {}) => judgeSite({ files: f, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media, ...more }).join('\n');
const box = (page) => page.slice(page.indexOf('<section class="box" aria-labelledby="dl-windows">')).split('</section>')[0];
const copy = (change = () => {}) => { const c = structuredClone(given.windows.snapshot); change(c.releases.find((r) => r.tag_name === review.tag), c); return c; };
// The number of the version changes with every release, the rules below do not.
const TAG = review.tag, V = TAG.slice(1), SETUP = `DENBOX-AI-${V}-Windows-x64-Setup.exe`, ZIP = `DENBOX-AI-${V}-Windows-x64.zip`, SHOWN = V.replaceAll('.', '\\.'), dated = given.windows.snapshot.releases.find((r) => r.tag_name === TAG).published_at;
const asset = (r, end) => r.assets.find((a) => a.name.endsWith(end));

test('the published numbers: address, size and checksum of both files', () => {
  // The review was written down by hand, the saved copy comes from GitHub. Both say the same of both files.
  const saved = given.windows.snapshot.releases.find((r) => r.tag_name === TAG), of = (name, kind) => { const a = saved.assets.find((x) => x.name === name); assert.equal(a.digest, `sha256:${review.files[kind].sha256}`); return { name, url: `${AT}/download/${TAG}/${name}`, size: a.size, sha256: review.files[kind].sha256 }; };
  assert.match(TAG, /^v\d+\.\d+\.\d+$/); assert.equal(given.claims.windows.tag, TAG);
  assert.deepEqual(savedWindows(given.windows).release.offer.files, { setup: of(SETUP, 'setup'), zip: of(ZIP, 'zip') });
  assert.deepEqual(judgeWindows(given), []);
});
test('the box: every warning, the terms and the release page before the two files, and each file says that it is for Windows', () => {
  const b = box(html), first = b.indexOf('/releases/download/'); assert.ok(first > 0);
  for (const s of [...WINDOWS_WARNINGS, `${grouped(review.files.setup.size)} bytes`, `${grouped(review.files.zip.size)} bytes`, review.files.setup.sha256, review.files.zip.sha256, `${WINDOWS_REPO}/blob/${TAG}/installer/TERMS.txt"`, `${AT}/tag/${TAG}"`, day(dated), 'It doesn’t run on a Mac.', 'Not Windows 11 in S mode']) { const i = b.indexOf(s); assert.ok(i > 0 && i < first, s); }
  assert.deepEqual([...b.matchAll(/<a (?:class="button button-quiet button-ink" )?href="([^"]*\/releases\/download\/[^"]*)">([^<]*)</g)].map((m) => [m[1].slice(AT.length), m[2]]), [[`/download/${TAG}/${SETUP}`, `Download the installer for Windows (${megabytes(review.files.setup.size)})`], [`/download/${TAG}/${ZIP}`, `Download the ZIP for Windows (${megabytes(review.files.zip.size)})`]]);
  // The files stand on this page only, after the ones for the Mac, and the steps for each system name its own file.
  for (const [f, text] of Object.entries(files)) if (f !== PAGE) assert.doesNotMatch(String(text), /for-Windows\/releases\/download\//, f);
  assert.ok(html.indexOf('.dmg"') < html.indexOf('<section class="box" aria-labelledby="dl-windows">'));
  const part = (id) => new RegExp(`<h2 id="${id}">[^]*?(?=<h2|<details)`).exec(html)[0], own = part('check-the-file-on-windows'), other = part('check-the-file-on-a-mac');
  for (const k of ['setup', 'zip']) { const { name } = savedWindows(given.windows).release.offer.files[k]; assert.ok(own.includes(`Get-FileHash &quot;$HOME\\Downloads\\${name}&quot;`), name); assert.ok(own.includes(review.files[k].sha256)); }
  assert.doesNotMatch(own, /shasum|\.dmg/); assert.doesNotMatch(other, /Get-FileHash|\.exe|\.zip/); assert.match(part('why-windows-warns'), /Leave Smart App Control on\./);
});
test('any doubt about the release: no file, but the way to the release page', () => {
  const doubts = {
    'other checksum': [(r) => { asset(r, '.exe').digest = `sha256:${'0'.repeat(64)}`; }, /checksum differs/], 'other size': [(r) => { asset(r, '.zip').size += 1; }, /size differs/],
    'other size at the server': [(r) => { r.served[windowsNames(r.tag_name).zip] = 5; }, /server offers 5 bytes/], 'list and digest differ': [(r) => { r.checksums[windowsNames(r.tag_name).setup] = '1'.repeat(64); }, /published checksum differs/],
    'no checksum': [(r) => { asset(r, '.exe').digest = null; r.checksums = {}; }, /no checksum/], 'one file missing': [(r) => { r.assets = r.assets.filter((a) => !a.name.endsWith('.zip')); }, /\.zip: missing/],
    'other commit': [(r) => { r.commit = 'c'.repeat(40); }, /commit differs/], 'no commit': [(r) => { delete r.commit; }, /no known commit/], 'no preview any more': [(r) => { r.prerelease = false; }, /no longer marked as a preview/],
    'a program nobody knows': [(r) => { r.assets.push({ ...asset(r, '.exe'), name: 'Other.exe', browser_download_url: `${AT}/download/${TAG}/Other.exe` }); }, /does not know/],
    'address elsewhere': [(r) => { asset(r, '.exe').browser_download_url = `https://github.com/somebody/DENBOX-AI-for-Windows/releases/download/${TAG}/${SETUP}`; }, /Setup\.exe: missing/],
  };
  for (const [name, [change, word]] of Object.entries(doubts)) {
    const windows = { ...given.windows, snapshot: copy(change) }, f = build({ windows }), b = box(f[PAGE]);
    assert.match(savedWindows(windows).release.offer.reasons.join('; '), word, name); assert.match(judgeWindows({ ...given, windows }).join(), word, name);
    assert.doesNotMatch(Object.values(f).join(), /for-Windows\/releases\/download\//, name); assert.ok(b.includes(`${AT}/tag/${TAG}"`), name); assert.match(f[PAGE], new RegExp(`Windows</p><p><strong>Version ${SHOWN}</strong>, no verified file</p><p class="alone"><a `), name); assert.equal(judge(f), '', name);
  }
  // Nobody reviewed it, it is gone, or there is no usable copy.
  const newer = copy((r, c) => c.releases.unshift({ ...structuredClone(r), tag_name: 'v0.99.0', html_url: `${AT}/tag/v0.99.0`, assets: [] }));
  for (const [windows, word] of [[{ ...given.windows, approved: [] }, /no download button here/], [{ ...given.windows, snapshot: newer }, /Version 0\.99\.0 was published/], [{ ...given.windows, snapshot: copy((r, c) => { c.releases = []; }) }, /no preview for Windows at the moment/], [{ ...given.windows, snapshot: null }, /can’t show verified release data/], [undefined, /can’t show verified release data/]]) {
    const f = build({ windows }); assert.match(box(f[PAGE]), word); assert.doesNotMatch(Object.values(f).join(), /for-Windows\/releases\/download\//); assert.ok(f[PAGE].includes(AT)); assert.equal(judge(f), '');
  }
  assert.equal(offerWindows(savedWindows(given.windows).release, [{ ...review, signed: true }]).ok, false, 'a signed version needs other words first');
});
test('Mac and Windows never take the place of each other', () => {
  assert.equal(readWindows(given.snapshot), null); assert.equal(readWindows({ ...given.snapshot, repository: WINDOWS_REPO }).releases.length, 0, 'addresses of the Mac are refused');
  assert.equal(savedWindows({ ...given.windows, approved: given.approved }).release.offer.ok, false);
  const wrong = (change, word) => assert.match(judgeWindows({ ...given, claims: { ...given.claims, windows: { ...given.claims.windows, ...change } } }).join(), word);
  wrong({ tag: 'v0.99.0' }, new RegExp(`not about v${SHOWN}`)); wrong({ commit: 'c'.repeat(40) }, new RegExp(`not about v${SHOWN}`)); assert.match(judgeWindows({ ...given, windows: { ...given.windows, approved: [] } }).join(), /no release/);
  for (const k of ['commit', 'reviewed']) assert.match(judgeWindows({ ...given, windows: { ...given.windows, approved: [{ ...review, [k]: '' }] } }).join(), new RegExp(`${k} is empty`));
  assert.match(judgeWindows({ ...given, windows: { ...given.windows, approved: [{ ...review, files: { setup: review.files.setup } }] } }).join(), /zip is empty/);
});
test('the inspection finds every warning that is missing, every wrong file and every word too much', () => {
  assert.equal(judge(files), '');
  const with_ = (change) => { const f = { ...files, [PAGE]: change(html) }; assert.notEqual(f[PAGE], html); return judge(f); };
  // Taken out of the box, a warning is missed, also when the page says it again further down.
  for (const w of WINDOWS_WARNINGS) assert.ok(with_((s) => s.replace(box(s), (b) => b.replaceAll(w, 'x'))).includes(`it does not say "${w}"`), w);
  assert.match(with_((s) => s.replace(box(s), (b) => b.replaceAll('/installer/TERMS.txt', '/LICENSE'))), /no link to the terms/); assert.match(with_((s) => s.replace(box(s), (b) => b.replaceAll(`${AT}/tag/${TAG}`, AT))), /no link to the release page/);
  assert.match(with_((s) => s.replaceAll(review.files.zip.sha256, 'x')), /without its size and checksum/); assert.match(with_((s) => s.replaceAll(`${grouped(review.files.setup.size)} bytes`, 'x')), /without its size and checksum/);
  for (const [a, b] of [[`download/${TAG}/${ZIP}`, `download/v0.99.0/${ZIP}`], ['Windows-x64-Setup.exe">', 'Windows-arm64-Setup.exe">']]) assert.match(with_((s) => s.replace(a, b)), /for Windows that is not reviewed/);
  assert.match(judge(files, { windows: { approved: [] } }), /for Windows that is not reviewed/); assert.match(with_((s) => s.replace('Download the installer for Windows', 'Download DENBOX AI')), /whose link does not say so/); assert.match(with_((s) => s.replace('Download the preview for Mac', 'Download the preview')), /for the Mac whose link does not say so/);
  assert.match(judge({ ...files, 'tour/index.html': files['tour/index.html'].replaceAll('downloads/#dl-windows', 'downloads/') }), /tour\/index\.html: speaks of the Windows version without a link/);
  for (const s of ['There is a stable version for Windows.', 'The Windows app is signed.', 'The Windows version is safe.', 'It was tested on real PCs.', 'It works on Windows 10.', 'It runs on ARM.', 'It does everything of the Mac app.', 'It has the same features as the Mac app.', 'There is no Windows version to download.']) { assert.match(s, WINDOWS_TOO_MUCH, s); assert.match(with_((h) => h.replace('</main>', `<p>${s}</p></main>`)), /says too much about Windows/, s); }
  for (const s of ['Turn off Smart App Control first.', 'Switch Smart App Control off.', 'Turning off SmartScreen helps.', 'Disable Windows Defender.', 'You can leave S mode.', 'Switch off your antivirus.', 'Run Unblock-File.']) { assert.match(s, WEAKEN, s); assert.match(with_((h) => h.replace('</main>', `<p>${s}</p></main>`)), /advice about switching off protection/, s); }
});
test('a statement about Windows is looked up in the Windows app, never in the one for the Mac', () => {
  const asked = [], read = (f, app) => { asked.push([f, app]); return app === 'windows' ? 'says a' : 'says b'; }, look = (...e) => judgeEvidence('x', e, 'v1', read);
  assert.deepEqual(look({ in: 'windows', file: 'a.md', says: 'says a' }, { file: 'a.md', says: 'says b' }), []); assert.deepEqual(asked, [['a.md', 'windows'], ['a.md', undefined]]);
  assert.match(look({ in: 'windows', file: 'a.md', says: 'says b' })[0], /does not say/); assert.match(look({ in: 'elsewhere', file: 'a.md' })[0], /is a file and its words/); assert.match(look({ in: 'windows', lacks: 'x' })[0], /is a file and its words/);
  const about = Object.entries(given.claims.claims).filter(([id]) => id.startsWith('windows-')); assert.ok(about.length >= 7);
  for (const [id, c] of about) { assert.equal(c.state, 'preview', id); assert.ok(c.limit, id); assert.ok(c.evidence.length && c.evidence.every((e) => e.in === 'windows' && e.says), id); }
});

const github = (change = () => undefined) => { const raw = copy().releases, asked = [], [rel] = raw; const fetch = async (url, options = {}) => {
  asked.push({ url, headers: options.headers }); const other = change(url); if (other) return other; const { pathname, hostname } = new URL(url);
  if (hostname === 'api.github.com') return pathname === `/repos/${WINDOWS_REPO}/releases` ? answer(200, JSON.stringify(raw)) : pathname === `/repos/${WINDOWS_REPO}/commits/${TAG}` ? answer(200, JSON.stringify({ sha: rel.commit })) : answer(404, '{}');
  const a = rel.assets.find((x) => x.browser_download_url === url); if (!a) throw new TypeError('fetch failed');
  return options.method === 'HEAD' ? answer(200, null, { 'content-length': String(a.size) }) : answer(200, Object.values(windowsNames(rel.tag_name)).map((n) => `${asset(rel, n).digest.slice(7)}  ${n}\n`).join(''));
}; return Object.assign(fetch, { asked }); };
test('the live answer: offered, never loaded, the token for the interface only, and the saved copy when GitHub is out of reach', async () => {
  const fetch = github(), live = await collectWindows({ ...given.windows, live: true, fetch, token: 'not-a-real-token' }); assert.equal(live.state, 'live'); assert.deepEqual(live.release.offer.reasons, []);
  for (const a of fetch.asked) assert.equal(JSON.stringify(a.headers ?? {}).includes('not-a-real-token'), a.url.startsWith('https://api.github.com/'), a.url);
  for (const part of ['/releases?', '/commits/', 'SHA256SUMS', 'Setup.exe', '.zip']) { const log = [], s = await collectWindows({ ...given.windows, live: true, fetch: github((u) => (u.includes(part) ? answer(503, '') : undefined)), log: (l) => log.push(l) }); assert.equal(s.state, 'saved', part); assert.equal(s.release.offer.ok, true, part); assert.equal(log.length, 1, part); }
  const gone = await collectWindows({ ...given.windows, live: true, fetch: github((u) => (u.includes('/releases?') ? answer(200, '[]') : undefined)) }); assert.equal(gone.state, 'live'); assert.equal(gone.release, null);
});
