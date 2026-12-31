import test from 'node:test';
import assert from 'node:assert/strict';
import { collect, judgeNumbers } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { day } from '../tools/lib/text.mjs';
import { judgeSite } from '../tools/check.mjs';
import { judgeDevelopment } from '../tools/development.mjs';
import { inputs } from '../tools/stage.mjs';
import { github, release, review, NOW } from './github.mjs';

const given = inputs(), saved = await collect({ snapshot: given.snapshot, approved: given.approved });
const build = (more = {}) => buildSite({ ...given, releases: saved, ...more });
const NEW = 'Reads your handwriting in version 0.17.0', change = { stage: 'source', commit: 'abcdef1', file: 'docs/CHANGELOG.md', says: 'x', text: NEW };
const with_ = (...more) => ({ ...given.development, changes: [...given.development.changes, ...more] });
// The one version that is offered. Its number changes with every release, the rules below do not.
const NEWEST = given.approved[0].tag, SHOWN = NEWEST.slice(1).replaceAll('.', '\\.');
const NOTES = 'versions/index.html', part = (html) => { const a = html.indexOf('<h2 id="under-development">'), b = html.indexOf('<h2 id="later">'); assert.ok(a > 0 && b > a); return [html.slice(0, a), html.slice(a, b), html.slice(b)]; };

test('a newer unreleased change appears under development only: no download, no statement, no other page changes', () => {
  const before = build(), after = build({ development: with_(change) });
  assert.deepEqual(Object.keys(after), Object.keys(before));
  assert.deepEqual(Object.keys(after).filter((f) => after[f] !== before[f]), [NOTES]);
  const [a0, a1, a2] = part(before[NOTES]), [b0, b1, b2] = part(after[NOTES]);
  assert.equal(b0, a0); assert.equal(b2, a2); assert.ok(!a1.includes(NEW));
  assert.match(b1, new RegExp(`state-planned">Planned</span><p>${NEW}</p>`));
  assert.deepEqual(judgeSite({ files: after, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }), []);
});
test('a newer published version empties the list until it was checked, and an unreviewed one offers no file', async () => {
  const made = async (approved) => build({ windows: undefined, releases: await collect({ snapshot: null, approved, live: true, now: NOW, fetch: github([release('v0.99.0')]) }) });
  for (const approved of [[], [review('v0.99.0')]]) {
    const files = await made(approved), [, middle] = part(files[NOTES]);
    assert.match(middle, /Version 0\.99\.0 has just been published/); assert.doesNotMatch(middle, /state-planned/);
    for (const c of given.development.changes) assert.ok(!files[NOTES].includes(c.text), c.text);
    assert.equal(/releases\/download\/v0\.99\.0/.test(Object.values(files).join()), approved.length > 0);
  }
});
test('no dates and no promises about what comes', () => {
  const [, middle, end] = part(build()[NOTES]), text = (middle + end).replace(/<p class="fine">[^]*?<\/p>/g, '').replace(/<[^>]*>/g, ' ');
  assert.doesNotMatch(text, /\b20\d\d\b|\b(soon|coming|next (week|month|year|version)|will be (available|released)|January|February|March|spring|summer|autumn|winter)\b/i);
  assert.match(text, /can change or be dropped/); assert.match(text, /don’t name dates/);
});
test('a change has to be public, later than the release and missing in it', () => {
  const files = { 'v0.16.0': 'old **thing**', abcdef1: 'old thing and a new `thing`' }, c = { ...change, says: 'a new thing' }, git = { read: (x) => files[x] ?? null, later: () => true, open: () => true };
  const judge = (x, more) => judgeDevelopment({ after: 'v0.16.0', changes: [{ ...c, ...x }] }, 'v0.16.0', { ...git, ...more }).join();
  assert.equal(judge({}), ''); assert.match(judge({ says: 'old thing' }), /already/); assert.match(judge({ says: 'gone' }), /does not say/); assert.match(judge({}, { later: () => false }), /come after/); assert.match(judge({}, { open: () => false }), /public/);
  assert.match(judge({ stage: 'draft' }, { later: () => false }), /is contained in/);
  assert.match(judgeDevelopment({ after: 'v0.15.0', changes: [] }, 'v0.16.0', git).join(), /belongs to/);
});
test('no version before the newest one is offered again, whatever GitHub shows and whatever their review says', async () => {
  const made = async (list, approved) => build({ windows: undefined, releases: await collect({ snapshot: null, approved, live: true, now: NOW, fetch: github(list) }) });
  assert.deepEqual(Object.keys(given.notices.replaced).sort(), ['v0.16.0', 'v0.16.1', 'v0.16.2', 'v0.16.3', 'v0.16.4', 'v0.17.0', 'v0.17.1']); assert.ok(!given.approved.some((a) => given.notices.replaced[a.tag]));
  assert.doesNotMatch(Object.values(build()).join(), /releases\/download\/v0\.(16\.[01234]|17\.[01])\//);
  for (const tag of ['v0.16.0', 'v0.16.1', 'v0.16.2', 'v0.16.3', 'v0.16.4', 'v0.17.0', 'v0.17.1']) {
    const old = release(tag);
    // The newest version taken back, or its file changed: then there is no button at all.
    for (const list of [[old], [release(NEWEST, { size: 5e8 }), old]]) assert.doesNotMatch(Object.values(await made(list, given.approved)).join(), /releases\/download\//);
    await assert.rejects(made([old], [review(tag)]), (e) => e.message.includes(`${tag} was replaced by ${NEWEST} and must not be offered`));
  }
});
test('people who still have 0.16.0 or 0.16.1 are told so, with every public notice', () => {
  const files = build(), of = (tag) => given.notices.replaced[tag].why.map((w) => w.url), all = of('v0.16.0'), both = of('v0.16.1');
  assert.equal(new Set(all).size, 5); assert.equal(new Set(both).size, 3); assert.ok(both.every((u) => all.includes(u)), '0.16.0 has every problem of 0.16.1 too');
  for (const u of all) assert.match(u, /^https:\/\/github\.com\/OpenIteration\/DENBOX-AI\/security\/advisories\/GHSA(-[0-9a-z]{4}){3}$/);
  for (const f of ['downloads/index.html', 'versions/index.html', 'help/index.html']) for (const u of all) assert.ok(files[f].includes(`href="${u}"`), `${f}: ${u}`);
  for (const f of ['downloads/index.html', 'versions/index.html', 'project/index.html']) assert.match(files[f], new RegExp(`</strong> Please replace it with ${SHOWN}\\.[^]*?help/#i-still-have-an-older-version"`));
  // One note for both versions. What they share is said once, and what only 0.16.0 has is said of 0.16.0.
  for (const f of ['downloads/index.html', 'project/index.html']) assert.equal(files[f].split('Do you still have version').length, 2, f);
  const note = /Do you still have version 0\.16\.0 or 0\.16\.1\?[^]*?<\/div>/.exec(files['downloads/index.html'])[0], [shared, own] = note.split('In 0.16.0 also, ');
  assert.match(shared, /In 0\.16\.0 and 0\.16\.1, /); for (const u of all) { assert.equal(note.split(u).length, 2, u); assert.equal(shared.includes(u), both.includes(u), u); assert.equal(own.includes(u), !both.includes(u), u); }
  assert.match(files['project/index.html'], /These versions have known security problems\./);
  const entry = (v) => files[NOTES].split('<article class="release">').find((a) => a.startsWith(`<h3 id="v${v.replaceAll('.', '-')}">${v}<`));
  for (const [v, next] of [['0.16.0', 'What was new'], ['0.16.1', 'What was corrected']]) { const e = entry(v), i = e.indexOf('Don’t use this version any more'); assert.ok(i > 0 && i < e.indexOf(next), v); for (const u of of(`v${v}`)) assert.ok(e.includes(u), `${v}: ${u}`); }
  assert.match(entry('0.16.2'), /<h4>What was corrected<\/h4><ul><li>/); assert.doesNotMatch(entry(NEWEST.slice(1)), /Don’t use this version|Please use 0/);
});
const LINE = 'Update now: 0.23.1 corrects faults of privacy in 0.23.0. It also corrects faults of earlier versions and includes the security corrections of 0.18.1.', THREE = '0.16.4 fixed three security problems: with backups, with pull and push, and with Browse tasks.';
test('one line tells everybody with an older version to update', () => {
  const files = build(), entry = (v) => files[NOTES].split('<article class="release">').find((a) => a.startsWith(`<h3 id="v${v.replaceAll('.', '-')}">${v}<`)), two = entry('0.16.2'), three = entry('0.16.3'), four = entry('0.16.4'), last = entry('0.17.0'), newest = entry('0.17.1');
  assert.equal(given.notices.fix.text, LINE);
  for (const f of ['downloads/index.html', 'project/index.html']) assert.ok(files[f].includes(`<div class="note"><p><strong>${LINE}</strong></p><p class="alone"><a href="${given.site.base}help/#how-do-i-update-the-app">How to update</a></p>`), f);
  for (const e of [two, three, four, last, newest]) assert.ok(e.includes(`Don’t use this version any more.</strong> ${LINE} `)); assert.ok(four.includes(`<li>${THREE}</li>`)); assert.ok(files['help/index.html'].includes('You have 0.17.1, 0.17.0, 0.16.4, 0.16.3 or 0.16.2?</strong> 0.23.1 corrects faults of earlier versions, and it includes the security corrections of 0.18.1. Please <a'));
  // 0.18.1 was not taken back. It is older, so its entry says to update, and nothing more. The newest version says it directly under its own heading.
  const told = `<p><strong>${LINE}</strong></p><p class="alone"><a href="${given.site.base}help/#how-do-i-update-the-app">How to update</a></p>`, older = entry('0.18.1'), now = entry(NEWEST.slice(1));
  assert.equal(given.notices.fix.by, NEWEST); assert.ok(older.includes(told)); assert.doesNotMatch(older, /Don’t use this version/);
  assert.match(now.slice(0, now.indexOf(told)), /^<h3 [^>]*>[^<]*<\/h3><p class="fine">(?:[^<]|<a |<\/a>)*<\/p>$/, 'nothing stands before it but the day');
  assert.equal(files[NOTES].split(told).length - 1, [NEWEST, 'v0.23.0', 'v0.22.0', 'v0.21.0', 'v0.20.0', 'v0.19.1', 'v0.19.0', 'v0.18.1'].length); for (const e of [two, three, four, last, newest]) assert.ok(!e.includes(told));
  // Nobody is told that an older version is safe.
  for (const [f, html] of Object.entries(files).filter(([n]) => n.endsWith('.html'))) { for (const m of html.matchAll(/0\.22\.0 corrects/g)) assert.ok(/^0\.22\.0 corrects faults (?:of earlier versions|in it)\b/.test(html.slice(m.index)), f); assert.doesNotMatch(html, /0\.22\.0 (fixes|corrects) (all|every)/, f); for (const m of html.matchAll(/0\.18\.1 corrects/g)) assert.ok(/^0\.18\.1 corrects faults of (earlier versions|0\.17\.1 and earlier)\b/.test(html.slice(m.index)), f); assert.doesNotMatch(html, /0\.18\.1 (fixes|corrects) (all|every)/, f); if (f !== NOTES) assert.ok(!html.includes(THREE), f); assert.doesNotMatch(html, /as safe as 0\.16|not about your safety: 0/, f); }
});
test('the line to update waits until the version it names is published', async () => {
  const html = build({ windows: undefined, releases: await collect({ snapshot: null, approved: [], live: true, now: NOW, fetch: github([release('v0.18.1')]) }) })[NOTES];
  assert.match(html, /<h3 id="v0-18-1">/); assert.ok(!html.includes(`<strong>${LINE}</strong></p>`));
});
test('notes repeated from GitHub have the apostrophes of this page, and code and addresses stay as they are', async () => {
  const body = "## What is new\n\n- Tried on a person's Mac, it doesn't sleep. Run `it's` and see https://github.com/OpenIteration/DENBOX-AI/blob/v0.99.0/docs/CHANGELOG.md.\n";
  const html = build({ windows: undefined, releases: await collect({ snapshot: null, approved: [], live: true, now: NOW, fetch: github([release('v0.99.0', { body })]) }) })[NOTES];
  assert.ok(html.includes('a person’s Mac, it doesn’t sleep')); assert.match(html, /<code>it(?:'|&#39;)s<\/code>/); assert.ok(html.includes('href="https://github.com/OpenIteration/DENBOX-AI/blob/v0.99.0/docs/CHANGELOG.md"'));
});
test('0.16.0 to 0.16.2: the wrong licenses are named', () => {
  const files = build(), entry = (v) => files[NOTES].split('<article class="release">').find((a) => a.startsWith(`<h3 id="v${v.replaceAll('.', '-')}">${v}<`)), two = entry('0.16.2'), three = entry('0.16.3');
  assert.match(two, /0\.16\.2 contains <a [^>]*>parts made by others whose licenses our notes named wrongly or not at all<\/a>\./);
  // What was wrong is said plainly, for all three versions, with the name of the license.
  for (const s of ['What was wrong with the licenses of 0.16.0, 0.16.1 and 0.16.2', 'under the GPL', 'LGPL-2.1. That was wrong', '16 fonts', 'D1 and Sapiens2', 'Janus, DeepSeek-VL', 'Four gaps are left', 'It has the same security corrections as 0.16.2', 'Did you pass on a copy']) assert.ok(three.includes(s), s);
  assert.match(files['downloads/index.html'], /Do you have version 0\.16\.2\?<\/strong> 0\.16\.2 contains <a /);
  // The wrong license is named nowhere as a true one.
  for (const [f, html] of Object.entries(files)) for (const m of String(html).matchAll(/LGPL/g)) assert.ok(f === NOTES && html.slice(m.index - 60, m.index).includes('Our notes named another license'), f);
});
test('after Stop, no page promises that nothing more happens', () => {
  const files = build(), begun = /click that (has already begun|is under way) can still go out/;
  for (const f of ['help/index.html', 'tour/index.html', 'notebook/index.html']) assert.match(files[f], begun, f);
  assert.doesNotMatch(Object.values(files).join(), /Nothing after (it|the current step) is done/);
});
test('the history of versions that can no longer be downloaded does not depend on GitHub, and nothing leads to their release pages', async () => {
  const made = async (list) => build({ windows: undefined, releases: list === null ? await collect({ snapshot: null, approved: given.approved }) : await collect({ snapshot: null, approved: given.approved, live: true, now: NOW, fetch: github(list) }) });
  const all = Object.keys(given.notices.replaced), old = all.filter((t) => !given.notices.replaced[t].public), part = (files) => /<h2 id="published-versions">[^]*?(?=<h2)/.exec(files[NOTES])[0], none = await made([]), nothing = await made(null);
  for (const files of [none, nothing, await made(old.map((t) => release(t)))]) {
    assert.deepEqual([...part(files).matchAll(/<h3 id="[^"]*">([\d.]+)<\/h3>/g)].map((m) => `v${m[1]}`), [...all].sort().reverse());
    for (const t of old) assert.ok(part(files).split(`>${t.slice(1)}</h3>`)[1].startsWith(`<p class="fine">Developer preview, published on ${day(given.notices.replaced[t].published)}. It can’t be downloaded any more.</p>`), t);
    for (const [f, html] of Object.entries(files).filter(([n]) => n.endsWith('.html'))) for (const t of old) assert.ok(!html.includes(`/releases/tag/${t}"`), `${f}: ${t}`);
  }
  const fresh = part(await made([release(NEWEST)])), n = NEWEST.slice(1); assert.ok(fresh.includes(`>${n}</h3>`) && fresh.includes(`/releases/tag/${NEWEST}"`)); assert.ok(fresh.indexOf(`>${n}</h3>`) < fresh.indexOf('>0.16.4</h3>'));
  assert.match(none['downloads/index.html'], /There is no preview at the moment/); assert.doesNotMatch(Object.values(none).join(), /releases\/download\//);
  const bad = (change) => judgeNumbers({ approved: given.approved, claims: given.claims, notices: { ...given.notices, ...change } }).join();
  assert.match(bad({ replaced: { ...given.notices.replaced, 'v0.16.3': { by: NEWEST, why: [] } } }), /v0\.16\.3 was replaced and needs its day/); assert.match(bad({ news: { ...given.notices.news, 'v0.16.0': undefined } }), /v0\.16\.0 was replaced and needs/); assert.doesNotMatch(bad({}), /was replaced and needs/);
});
test('a replaced version whose release page may still be public is linked while GitHub shows it, and never said to be gone without knowing', async () => {
  const made = async (list) => build({ windows: undefined, releases: await collect({ snapshot: null, approved: given.approved, ...(list ? { live: true, now: NOW, fetch: github(list) } : {}) }) }), tags = Object.entries(given.notices.replaced).filter(([, r]) => r.public).map(([t]) => t); assert.ok(tags.length);
  for (const tag of tags) {
    const entry = (files) => files[NOTES].split('<article class="release">').find((a) => a.startsWith(`<h3 id="${tag.replaceAll('.', '-')}">${tag.slice(1)}<`)), there = await made([release(NEWEST), release(tag)]), link = `/releases/tag/${tag}"`, gone = 'It can’t be downloaded any more.';
    assert.ok(entry(there).includes(link)); assert.ok(!entry(there).includes(gone)); assert.match(entry(there), /Don’t use this version any more/);
    for (const [f, html] of Object.entries(there).filter(([n]) => n.endsWith('.html') && n !== NOTES)) assert.ok(!html.includes(link), f);
    const taken = entry(await made([release(NEWEST)])), unknown = entry(await made(null)); assert.ok(taken.includes(gone) && !taken.includes(link)); assert.ok(!unknown.includes(gone) && !unknown.includes(link));
  }
});
