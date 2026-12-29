// The mascot has one name, and it stands in one place: "mascot" in data/site.json. He is a character, never the name of a product or a download.
// The name looks like DENBOX, so every page says at the first mention who he is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readSite } from '../tools/lib/address.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs, root } from '../tools/stage.mjs';

/** A name that is not used. It stands here only as a checksum, so that this file does not have it either. */
const NOT_THIS = '992952a966f8868f05a7d9aa2db4b3d08e86a142b8eab66144f9851cb828e012', LENGTH = 5;
const known = new Map();
function leftover(bytes, unwanted = NOT_THIS) {
  for (const [run] of Buffer.from(bytes).toString('latin1').matchAll(/[a-z]{5,}/gi)) for (let i = 0; i + LENGTH <= run.length; i++) {
    const w = run.slice(i, i + LENGTH).toLowerCase(); if (!known.has(w)) known.set(w, createHash('sha256').update(w).digest('hex')); if (known.get(w) === unwanted) return true;
  }
  return false;
}
function walk(at = '') {
  return readdirSync(path.join(root, at), { withFileTypes: true }).filter((e) => !['.git', 'build', 'node_modules', '.DS_Store'].includes(e.name))
    .flatMap((e) => (e.isDirectory() ? walk(path.join(at, e.name)) : [path.join(at, e.name).split(path.sep).join('/')]));
}
const make = async (mascot, media) => { const given = inputs({ mascot, media }); return buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }); };
const drawn = walk().includes('design/mascot-awake.svg'), skip = !drawn && 'his drawings are not in this copy', NAME = JSON.parse(readFileSync(path.join(root, 'data/site.json'))).mascot.name;
const WHO = `${NAME}, the DENBOX robot`, built = drawn ? [await make(true), await make(true, path.join(root, 'test/media'))] : [];

test('no file and no page has the name that is not used', async () => {
  const mine = createHash('sha256').update('abcde').digest('hex');
  for (const s of ['xAbCdE1', 'the-abcde-fin', 'SUPERABCDEX', Buffer.from([0, 255, 97, 98, 99, 100, 101, 0])]) assert.ok(leftover(s, mine), 'the search itself'); assert.ok(!leftover('abcd e abcdf', mine));
  for (const f of walk()) assert.ok(!leftover(f) && !leftover(readFileSync(path.join(root, f))), f);
  for (const files of [await make(false), ...built]) for (const [f, b] of Object.entries(files)) assert.ok(!leftover(f) && !leftover(b), f);
});
/** The scripts of the living mascot come from the app as they are, and there they carry his name. Here only their file names and the one import do. */
const HIS = ['denbo.mjs', 'mind.mjs', 'model.mjs', 'view.mjs', 'lines.mjs', 'sounds.mjs'].map((n) => `assets/${n}`), plain = (text) => text.replace("import { createDenbo } from './denbo.mjs';", '').replace('createDenbo(', '').replace('"denbo.mjs"', '');
// The saved copy of the releases repeats what GitHub says, so his name may stand in it. The pages show our own words for a version that introduces him (data/notices.json).
test('the name stands in one place', () => {
  assert.equal(NAME, 'Denbo'); const other = /\bdenbo(?!x)/i;
  for (const f of walk().filter((x) => /^(?:content|assets|tools|data|\.github)\//.test(x) && !['data/site.json', 'data/releases.json'].includes(x) && !HIS.includes(x))) assert.doesNotMatch(plain(readFileSync(path.join(root, f), 'latin1')), other, `${f}: write {name} or site.mascot.name`);
});
test('without a name, or with a stand-in, there is no website', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'name-')), file = path.join(folder, 'site.json'), site = JSON.parse(readFileSync(path.join(root, 'data/site.json')));
  try {
    for (const name of [undefined, '', 'NAME', 'NAME-TO-COME', 'the mascot', 'denbo', 'DENBOX', 'Den<b>']) { writeFileSync(file, JSON.stringify({ ...site, mascot: { shown: true, name } })); assert.throws(() => readSite(pathToFileURL(file), true), /needs a "name"/, String(name)); }
    writeFileSync(file, JSON.stringify({ ...site, mascot: { shown: true, name: 'Pim' } })); assert.equal(readSite(pathToFileURL(file), true).mascot.name, 'Pim');
  } finally { rmSync(folder, { recursive: true }); }
});
test('each page says at the first mention who he is, and he is never a product or a download', { skip }, () => {
  for (const files of built) {
    const pages = Object.entries(files).filter(([f]) => f.endsWith('.html')), named = pages.filter(([, h]) => h.includes(NAME)).map(([f]) => f).sort();
    assert.deepEqual(named, ['index.html', 'privacy/website/index.html', 'project/index.html', 'robot/index.html', 'style/index.html', 'tour/index.html']);
    for (const [f, html] of pages.filter(([x]) => named.includes(x))) {
      const body = /<body[^]*/.exec(html)[0], words = body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
      for (const s of [body, words]) { const first = s.search(/Denbo\b/); assert.equal(s.slice(first, first + WHO.length), WHO, f); }
      for (const m of html.replace(/ (?:id|href)="[^"]*"/g, '').matchAll(/\bdenbo(?!x)\w*/gi)) assert.ok(m[0] === NAME, `${f}: ${m[0]}`);
      assert.doesNotMatch(words, /Denbo(?:’s)? (?:AI|app|for Mac|\d|download|version|preview)/i, f); assert.doesNotMatch(/<title>[^<]*/.exec(html)[0], /Denbo\b/, f);
    }
    for (const [f, b] of Object.entries(files)) if (!f.endsWith('.html') && !HIS.includes(f)) assert.doesNotMatch(plain(Buffer.from(b).toString('latin1')), /\bdenbo(?!x)/i, f);
  }
  assert.match(built[0]['robot/index.html'].replace(/<[^>]*>/g, ''), /This is Denbo, the DENBOX robot\. You can chat with him in the app too\./); assert.match(built[0]['robot/index.html'], />Watch Denbo unfold<\/button>/);
});
