import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { choose, collect, compareTags, fetchReleases, offer, readChecksums, readNotes, readRelease, readSnapshot, summary, judgeApproved, judgeButtons, judgeLinks, judgeNumbers, judgeWording, REPO, missingNumbers } from '../tools/lib/releases.mjs';
import { enter } from '../tools/enter.mjs';
import { answer, github, release, review, COMMIT, HASH, NOW, OTHER, SIZE } from './github.mjs';

const approved = [review('v0.16.0'), review('v0.17.0'), review('v1.0.0', { signed: true, notarized: true })];
const live = (list, options, ok = approved) => collect({ snapshot: null, approved: ok, live: true, fetch: github(list, options), now: NOW });
/** What must be true whenever something is wrong: no file, but the reasons and the release page. */
const refused = (r, word) => { assert.equal(r.offer.ok, false); assert.equal(r.offer.file, undefined); assert.match(r.offer.reasons.join('; '), word); };

test('a good preview is offered with name, size and checksum', async () => {
  const s = await live([release('v0.16.0')]);
  assert.equal(s.state, 'live'); assert.equal(s.stable, null);
  assert.deepEqual(s.preview.offer.file, { name: 'DENBOX-AI-v0.16.0-macOS-arm64-Developer-Preview.dmg', url: 'https://github.com/OpenIteration/DENBOX-AI/releases/download/v0.16.0/DENBOX-AI-v0.16.0-macOS-arm64-Developer-Preview.dmg', size: SIZE, sha256: HASH });
});
test('only a stable release', async () => {
  const s = await live([release('v1.0.0', { prerelease: false })]);
  assert.equal(s.preview, null); assert.equal(s.stable.offer.ok, true);
});
test('stable and preview are chosen separately', async () => {
  const s = await live([release('v0.17.0'), release('v1.0.0', { prerelease: false }), release('v1.1.0-beta.1')]);
  assert.equal(s.stable.tag_name, 'v1.0.0'); assert.equal(s.preview.tag_name, 'v1.1.0-beta.1');
  refused(s.preview, /not reviewed/);
});
test('a preview older than the stable release is not offered next to it', async () => {
  const s = await live([release('v0.17.0'), release('v1.0.0', { prerelease: false })]);
  assert.equal(s.preview, null); assert.equal(s.history.length, 2);
});
test('no releases', async () => { const s = await live([]); assert.deepEqual([s.state, s.stable, s.preview, s.history.length], ['live', null, null, 0]); });
test('drafts are dropped, also when they are the newest', async () => {
  const s = await live([release('v0.18.1', { draft: true }), release('v0.16.0')]);
  assert.equal(s.preview.tag_name, 'v0.16.0'); assert.equal(s.history.length, 1);
  const { draft, ...unclear } = release('v0.18.1'); assert.equal(readRelease(unclear, NOW), null);
});
test('order: by version, not by list, spelling or late publishing', () => {
  const sorted = ['v0.9.0', 'v0.10.0-beta.2', 'v0.10.0-beta.10', 'v0.10.0-rc.1', 'v0.10.0', 'v0.16.0', 'v1.0.0'];
  assert.deepEqual([...sorted].reverse().sort(compareTags), sorted);
  const list = [release('v0.9.0', { at: '2027-01-30T00:00:00Z' }), release('v0.16.0'), release('v0.10.0')];
  assert.equal(choose(list).preview.tag_name, 'v0.16.0');
});
test('a version with a suffix is never the stable one', () => {
  assert.equal(choose([release('v1.0.0-rc.1', { prerelease: false })]).stable, null);
});
test('unusual tags and future dates are ignored', () => {
  for (const tag of ['0.16.0', 'v0.16', 'windows-0.1.0', 'latest', 'v0.16.0/../../x', 'v01.0.0', 'v0.16.0\n']) assert.equal(readRelease(release(tag), NOW), null, tag);
  assert.equal(readRelease(release('v0.16.0', { at: '2030-01-01T00:00:00Z' }), NOW), null);
  assert.equal(readRelease(release('v0.16.0', { at: 'soon' }), NOW), null);
});
test('another repository is refused, also with the same name', async () => {
  for (const repo of ['somebody/DENBOX-AI', 'OpenIteration/denbox-ai', 'OpenIteration/DENBOX-AI-Website']) {
    assert.equal(readRelease(release('v0.16.0', { repo }), NOW), null, repo);
    const mixed = release('v0.16.0'); mixed.assets = release('v0.16.0', { repo }).assets;
    refused((await live([mixed])).preview, /no file named/);
  }
  const lookalike = release('v0.16.0');
  lookalike.assets[0].browser_download_url = lookalike.assets[0].browser_download_url.replace('github.com', 'github.com.example.org');
  refused((await live([lookalike])).preview, /no file named/);
});
test('a file of another version is refused', async () => {
  refused((await live([release('v0.16.0', { name: 'DENBOX-AI-v0.15.0-macOS-arm64-Developer-Preview.dmg' })])).preview, /no file named/);
  const old = release('v0.16.0'); old.assets[0].browser_download_url = old.assets[0].browser_download_url.replace('download/v0.16.0', 'download/v0.15.0');
  refused((await live([old])).preview, /no file named/);
});
test('missing checksum: neither digest nor file', async () => {
  refused((await live([release('v0.16.0', { digest: null, sums: null })])).preview, /no checksum/);
  refused((await live([release('v0.16.0', { digest: null })], { sums: 'nothing useful' })).preview, /no checksum/);
});
test('the checksum file alone, or the digest alone, is enough', async () => {
  assert.equal((await live([release('v0.16.0', { digest: null })])).preview.offer.ok, true);
  assert.equal((await live([release('v0.16.0', { sums: null })])).preview.offer.ok, true);
  assert.equal((await live([release('v0.16.0', { digest: null, sums: 'DENBOX-AI-v0.16.0-macOS-arm64-Developer-Preview.dmg.sha256' })])).preview.offer.ok, true);
});
test('two different checksums are refused', async () => {
  refused((await live([release('v0.16.0', { digest: `sha256:${OTHER}` })])).preview, /differs/);
});
test('a wrong size is refused', async () => {
  refused((await live([release('v0.16.0')], { served: SIZE - 1 })).preview, /offers 329999999 bytes instead/);
  refused((await live([release('v0.16.0', { size: SIZE + 5 })], { served: SIZE + 5 })).preview, /size differs from the reviewed one/);
  refused((await live([release('v0.16.0', { size: 12 })], { served: 12 })).preview, /unlikely size/);
});
test('a file that is gone, a tag without a commit, two disk images', async () => {
  refused((await live([release('v0.16.0')], { served: null })).preview, /offers no bytes/);
  refused((await live([release('v0.16.0')], { commit: null })).preview, /no known commit/);
  const two = release('v0.16.0'); two.assets.push({ ...two.assets[0], name: 'Other.dmg', browser_download_url: two.assets[0].browser_download_url.replace(/[^/]+$/, 'Other.dmg') });
  refused((await live([two])).preview, /more than one/);
});
test('review: unknown release, changed file, unsigned stable release', async () => {
  refused((await live([release('v0.16.0')], {}, [])).preview, /not reviewed/);
  refused((await live([release('v0.16.0')], {}, [review('v0.16.0', { sha256: OTHER })])).preview, /reviewed one/);
  refused((await live([release('v1.0.0', { prerelease: false })], {}, [review('v1.0.0')])).stable, /must be signed and notarized/);
});
test('all pages of the list are read', async () => {
  const many = Array.from({ length: 230 }, (_, i) => release(`v0.1.${i}`)); many.push(release('v0.16.0'));
  const fetch = github(many), data = await fetchReleases({ fetch, now: NOW });
  assert.equal(data.releases.length, 231); assert.equal(data.releases[0].tag_name, 'v0.16.0');
  assert.equal(fetch.asked.filter((a) => a.url.includes('/releases?')).length, 3);
});

const saved = () => ({ schema: 1, repository: 'OpenIteration/DENBOX-AI', verifiedAt: '2027-01-15T08:00:00Z',
  releases: [{ ...release('v0.16.0'), commit: COMMIT, servedSize: SIZE, checksums: { 'DENBOX-AI-v0.16.0-macOS-arm64-Developer-Preview.dmg': HASH }, notes: { changes: '', limits: '' } }] });
const failures = {
  'no network': () => { throw new TypeError('fetch failed'); },
  'no answer in time': () => { throw new DOMException('late', 'TimeoutError'); },
  'rate limit': () => answer(403, '{"message":"API rate limit exceeded"}'),
  'too many requests': () => answer(429, ''),
  'server error': () => answer(502, '<html>'),
  'half an answer': () => answer(200, '[{"tag_name":"v0.1'),
  'not a list': () => answer(200, '{"message":"hello"}'),
  'moved repository': () => answer(301, null, { location: 'https://api.github.com/repositories/1/releases' }),
  'redirect to another host': () => answer(302, null, { location: 'https://example.org/releases' }),
  'redirect without encryption': () => answer(302, null, { location: 'http://api.github.com/x' }),
  'huge answer': () => answer(200, new Uint8Array(3_000_000)),
  'huge answer by its own account': () => answer(200, '[]', { 'content-length': '99999999' }),
};
for (const [name, fail] of Object.entries(failures)) test(`fallback to the saved copy: ${name}`, async () => {
  const log = [];
  const s = await collect({ snapshot: saved(), approved, live: true, now: NOW, log: (l) => log.push(l), fetch: github([], { override: (u) => (u.includes('/releases?') || u.includes('repositories') ? fail() : undefined) }) });
  assert.equal(s.state, 'saved'); assert.equal(s.verifiedAt, '2027-01-15T08:00:00.000Z'); assert.equal(s.preview.offer.ok, true); assert.equal(log.length, 1);
});
test('an outage in the middle also leads to the saved copy, never to half a result', async () => {
  for (const part of ['/commits/', 'SHA256SUMS', 'macOS-arm64']) {
    const s = await collect({ snapshot: saved(), approved, live: true, now: NOW, fetch: github([release('v0.17.0')], { override: (u) => (u.includes(part) ? answer(503, '') : undefined) }) });
    assert.equal(s.state, 'saved', part); assert.equal(s.preview.tag_name, 'v0.16.0');
  }
});
test('a repository that is no longer public offers nothing, even with a saved copy', async () => {
  const s = await collect({ snapshot: saved(), approved, live: true, now: NOW, fetch: github([], { override: () => answer(404, '{}') }) });
  assert.equal(s.state, 'live'); assert.equal(s.preview, null);
});
test('a withdrawn release disappears, even with a saved copy', async () => {
  const s = await collect({ snapshot: saved(), approved, live: true, now: NOW, fetch: github([]) });
  assert.equal(s.preview, null);
});
test('an unusable saved copy offers nothing', async () => {
  for (const bad of [null, {}, { ...saved(), schema: 2 }, { ...saved(), repository: 'somebody/DENBOX-AI' }, { ...saved(), verifiedAt: 'yesterday' }, { ...saved(), verifiedAt: '2031-01-01' }]) {
    const s = await collect({ snapshot: bad, approved, now: NOW }); assert.deepEqual([s.state, s.stable, s.preview], ['none', null, null]);
  }
});
test('a saved copy is checked like an answer from GitHub', () => {
  const edited = saved(); edited.releases[0].assets[0].browser_download_url = 'https://example.org/DENBOX.dmg';
  assert.equal(summary(readSnapshot(edited, NOW), approved, 'saved').preview.offer.ok, false);
  const drafted = saved(); drafted.releases[0].draft = true;
  assert.equal(summary(readSnapshot(drafted, NOW), approved, 'saved').preview, null);
});
test('the token goes to api.github.com only', async () => {
  const fetch = github([release('v0.16.0')]); await fetchReleases({ fetch, token: 'not-a-real-token', now: NOW });
  const api = fetch.asked.filter((a) => a.url.startsWith('https://api.github.com/')), rest = fetch.asked.filter((a) => !a.url.startsWith('https://api.github.com/'));
  assert.ok(api.length >= 2 && api.every((a) => a.headers.authorization)); assert.ok(rest.length >= 2 && rest.every((a) => !a.headers.authorization && !JSON.stringify(a).includes('not-a-real-token')));
});
test('checksum files', () => {
  assert.deepEqual(readChecksums(`${HASH}  a.dmg\r\n${OTHER.toUpperCase()} *b.zip\nshort  c\n${HASH}  ../d\n`), { 'a.dmg': HASH, 'b.zip': OTHER });
  assert.deepEqual(readChecksums(`${HASH}  a.dmg\n${OTHER}  a.dmg\n`), {});
});
test('only two parts of the notes are used, and foreign links become words', () => {
  const n = readNotes('Intro <script>\r\n\r\n## What is new in 9\r\n- One [log](https://github.com/OpenIteration/DENBOX-AI/blob/main/a.md)\r\n- Two [bad](https://example.org/x)\r\n\r\n## Other\r\nno\r\n\r\n## Known limitations\r\n- Three\u202e\u200b');
  assert.deepEqual(n, { changes: '- One [log](https://github.com/OpenIteration/DENBOX-AI/blob/main/a.md)\n- Two bad', limits: '- Three' });
  assert.equal(readNotes('## Known faults\n- Four\n\nAbout DENBOX AI: https://github.com/OpenIteration/DENBOX-AI\nLicence: the code is under the MIT License.\n').limits, '- Four');
  assert.ok(readNotes('## What is new\n' + 'x'.repeat(1e6)).changes.length <= 4000);
});
test('the copy in Git offers the reviewed version, exactly as reviewed', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
  const s = summary(readSnapshot(read('releases.json')), read('approved-releases.json').releases, 'saved');
  const [newest] = read('approved-releases.json').releases;
  assert.equal(s.stable, null); assert.equal(s.preview.tag_name, newest.tag); assert.deepEqual(s.preview.offer.reasons, []);
  assert.equal(s.preview.offer.file.sha256, newest.sha256); assert.equal(s.preview.offer.file.size, newest.size); assert.equal(s.preview.offer.review.signed, false);
});

test('a reviewed release that no longer matches the saved copy stops the build, instead of losing its button quietly', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url))), list = read('approved-releases.json').releases, copy = () => structuredClone(read('releases.json')), dmg = (c) => c.releases[0].assets.find((a) => a.name.endsWith('.dmg')), [{ tag }] = list, about = (words) => new RegExp(`${tag.replaceAll('.', '\\.')}${words}`);
  assert.deepEqual(judgeApproved(copy(), list), []);
  const wrong = (change, word) => { const c = copy(); change(c); const bad = judgeApproved(c, list); assert.ok(bad.length && bad.every((b) => b.startsWith('data/releases.json: ')), String(word)); assert.match(bad.join('\n'), word); };
  wrong((c) => { dmg(c).digest = `sha256:${'0'.repeat(64)}`; }, about('.*checksum differs'));
  wrong((c) => { dmg(c).size += 1; }, about('.*size differs'));
  wrong((c) => { dmg(c).name = 'DENBOX-AI.dmg'; }, about('.*no file named'));
  wrong((c) => { c.releases[0].servedSize = 5; }, about('.*server offers 5'));
  wrong((c) => { delete c.releases[0].commit; }, about('.*no known commit'));
  wrong((c) => { c.releases = c.releases.filter((r) => r.tag_name !== tag); }, about(' is reviewed but not in the saved copy'));
  wrong((c) => { c.repository = 'somebody/else'; }, /cannot be used/);
  const older = copy(); older.releases.unshift(structuredClone({ ...older.releases[0], tag_name: 'v0.99.0', html_url: older.releases[0].html_url.replace(tag, 'v0.99.0'), assets: [] }));
  assert.deepEqual(judgeApproved(older, list), [], 'a new release that nobody has reviewed yet has no button, and that is right');
  dmg({ releases: [older.releases[1]] }).digest = `sha256:${'0'.repeat(64)}`; assert.match(judgeApproved(older, list).join(), about('.*checksum differs'), 'also if it is not the newest any more');
});
test('texts about the version before are never published with a newer one', () => {
  const claims = { source: { tag: 'v0.17.0' } }, notices = { replaced: { 'v0.16.10': {}, 'v0.16.9': {} } }, rewrite = { sentences: [{ file: 'content/tour.md', says: 'an old habit' }] };
  const bad = (files) => judgeWording({ files: { 'content/tour.md': 'New.', ...files }, rewrite, claims, notices }); assert.deepEqual(bad({}), []);
  assert.match(bad({ 'content/tour.md': 'It has an old habit.' }).join(), /still describes an older version than v0\.17\.0: "an old habit"/); assert.match(judgeWording({ files: {}, rewrite, claims, notices }).join(), /there is no content\/tour\.md/);
  for (const s of ['In 0.16.10 it knows only English.', 'Since version 0.16.10.', '(0.16.10)']) assert.match(bad({ 'content/home.md': `Fine.\n${s}` }).join(), /still speaks of 0\.16\.10/, s);
  for (const s of ['In 0.16.9 this was corrected.', 'In 0.16.101 it is.', 'In 0.17.0 it is.', '10.16.10.2']) assert.deepEqual(bad({ 'content/home.md': s }), [], s);
  // Only the part of the Help page for people with an older version may name it.
  assert.deepEqual(bad({ 'content/help.md': '### I still have an older version\n\nYou have 0.16.10? Update.\n\n### How do I make a backup?\n\nx' }), []); assert.equal(bad({ 'content/help.md': '### I still have an older version\n\nx\n\n### Other\n\nIn 0.16.10 it is.' }).length, 1);
});
test('a version whose numbers are still missing is never published', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url))), full = { ...review('v0.16.4'), reviewed: '2027-01-11' }, claims = { source: { tag: 'v0.16.4', commit: COMMIT } }, notices = { news: { 'v0.16.4': [{ changes: [{ text: 'x', evidence: [{ file: 'a.md', says: 'x' }] }] }] }, fix: { by: 'v0.16.4' } };
  const bad = (change = {}, more = {}) => judgeNumbers({ approved: [{ ...full, ...change }], claims, notices, ...more }).join('\n');
  assert.equal(bad(), ''); assert.deepEqual(missingNumbers([full]), []);
  for (const k of ['commit', 'sha256', 'size', 'reviewed']) for (const v of ['', undefined, 0, null]) assert.match(bad({ [k]: v }), new RegExp(`v0\\.16\\.4: ${k} is empty or wrong`));
  assert.match(bad({ commit: '0'.repeat(40) }), /commit is empty/); assert.match(bad({ tag: 'v0.16.3' }), /describes v0\.16\.4, but v0\.16\.3 is offered/); assert.match(bad({ commit: 'd'.repeat(40) }), /not the commit of the offered version/);
  assert.match(bad({}, { notices: { ...notices, news: { 'v0.16.4': [{ changes: [{ text: 'x', evidence: [{ file: 'a.md', says: '' }] }] }] } } }), /no source yet/); assert.match(bad({}, { notices: { ...notices, fix: { by: 'v0.16.3' } } }), /belongs to/); assert.match(judgeNumbers({ approved: [], claims, notices }).join(), /no release/);
  assert.match(bad({}, { engine: { commit: 'd'.repeat(40) } }), /scene\.json: the 3D engine was not copied/); assert.equal(bad({}, { engine: { commit: COMMIT } }), '');
  // tools/enter.mjs writes the commit to three files, and to nothing else in them.
  const text = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), files = Object.fromEntries(['data/claims.json', 'data/models.json', '.github/workflows/checks.yml'].map((n) => [n, text(n)])), next = '1234567890'.repeat(4), after = enter(files, next);
  for (const [n, t] of Object.entries(files)) { const at = after[n].indexOf(next); assert.ok(at > 0 && after[n].split(next).length === 2, n); assert.equal(after[n].slice(0, at) + t.slice(at, at + 40) + after[n].slice(at + 40), t, n); }
  assert.throws(() => enter({ ...files, 'data/models.json': '{}' }, next), /models\.json/);
});
test('a release without its download button stops the publication, for the Mac and for Windows', async () => {
  const on = (list, given_ = approved, options) => live(list, options, given_), none = { release: null }, windows = (ok) => ({ release: { tag_name: 'v0.2.0', offer: ok ? { ok: true, reasons: [] } : { ok: false, reasons: ['not reviewed for this website yet'] } } });
  assert.deepEqual(judgeButtons(await on([release('v0.16.0')])), []);
  // Nobody has entered the newest one yet, or its file changed. An older reviewed one does not help: it is not offered either.
  assert.match(judgeButtons({ ...await on([release('v0.18.1'), release('v0.16.0')]), windows: none }).join('\n'), /^Mac: v0\.18\.1 is published, but there would be no download button: .*not reviewed/);
  assert.match(judgeButtons(await on([release('v0.16.0', { digest: `sha256:${OTHER}` })])).join(), /^Mac: v0\.16\.0 .*differs/);
  // One of the two buttons for the Mac is enough. Windows is judged by itself.
  assert.deepEqual(judgeButtons({ ...await on([release('v1.0.0', { prerelease: false }), release('v1.1.0-beta.1')]), windows: windows(true) }), []);
  const other = judgeButtons({ ...await on([release('v0.16.0')]), windows: windows(false) }); assert.equal(other.length, 1); assert.match(other[0], /^Windows: v0\.2\.0 is published, but there would be no download button/);
  // The texts are about a version that is still a draft on GitHub.
  assert.match(judgeButtons(await on([release('v0.16.0')]), 'v0.17.0').join(), /the texts describe v0\.17\.0, but it is not among the published releases/); assert.deepEqual(judgeButtons(await on([release('v0.16.0')]), 'v0.16.0'), []);
});
test('a link to an older version is found on every page but the Versions page', () => {
  const claims = { source: { repository: REPO, tag: 'v0.17.0' }, windows: { repository: `${REPO}-for-Windows`, tag: 'v0.2.0' } }, at = `https://github.com/${REPO}`;
  const judge = (text, id = 'help', replaced = {}) => judgeLinks({ sources: { [id]: text }, claims, notices: { replaced } });
  for (const old of [`${at}/blob/v0.16.0/docs/INSTALL.md`, `${at}/tree/v0.16.0`, `${at}/releases/tag/v0.16.0`, `${at}/releases/download/v0.16.0/x.dmg`, `${at}-for-Windows/blob/v0.1.0/SECURITY.md`, `${at}-for-Windows/releases/tag/v0.1.0`, `${at}-for-Windows/blob/v0.17.0/README.md`]) {
    assert.equal(judge(`See [this](${old}).`).length, 1, old); assert.deepEqual(judge(`See [this](${old}).`, 'versions'), [], old);
  }
  for (const good of [`${at}/blob/v0.17.0/docs/INSTALL.md`, `${at}/blob/v{mac}/docs/INSTALL.md`, `${at}/blob/main/LICENSE`, `${at}/releases`, `${at}-for-Windows/blob/v0.2.0/SECURITY.md`, `${at}-for-Windows/releases/tag/v{windows}`]) assert.deepEqual(judge(`See [this](${good}).`), [], good);
  assert.match(judge('', 'home', { 'v0.15.0': { why: [{ text: 'x', url: `${at}/blob/v0.16.0/docs/A.md` }] } }).join(), /data\/notices\.json, replaced: leads to v0\.16\.0, but the website describes v0\.17\.0/);
});
