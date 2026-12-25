// Made-up hostile text and addresses. Nothing here is real, and nothing is asked over the network.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { judgeSite } from '../tools/check.mjs';
import { outside } from '../tools/lib/address.mjs';
import { judgeMarkup } from '../tools/lib/markup.mjs';
import { markdown } from '../tools/lib/markdown.mjs';
import { collect, officialLink } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs, root, stage } from '../tools/stage.mjs';
import { ADDRESSES, WORDS, poison } from './hostile.mjs';

const given = inputs(), made = inputs({ media: path.join(root, 'test/media') }), { site } = given, rules = { base: site.base, hosts: site.linkHosts, origin: site.origin };
const build = async (more = {}) => { const all = { ...given, ...more }; return buildSite({ ...all, releases: await collect({ snapshot: all.snapshot, approved: all.approved }) }); };
const pages = (files) => Object.entries(files).filter(([f]) => f.endsWith('.html')), look = (files) => pages(files).flatMap(([f, html]) => judgeMarkup(html, rules).map((b) => `${f}: ${b}`));

test('hostile text in any field of our data either stops the build or stays text', async () => {
  let tried = 0, shown = 0;
  for (const [set, name] of [...['snapshot', 'claims', 'models', 'example', 'experiments', 'development', 'project'].map((n) => [given, n]), [made, 'media']]) for (const words of WORDS) for (const [where, changed] of poison(set[name], words)) {
    let files; tried++;
    try { files = await build({ ...set, [name]: changed }); } catch (e) { assert.doesNotMatch(e.message, /finished page/, `${name}${where}`); continue; }
    if (pages(files).some(([, html]) => html.includes('evil'))) shown++;
    assert.deepEqual(look(files), [], `${name}${where}`);
  }
  assert.ok(tried > 800 && shown > 100, `${tried} tried, ${shown} shown`);
});
test('broken and foreign addresses never become a link', async () => {
  for (const a of ADDRESSES) {
    assert.equal(outside(a, site.linkHosts), null, a); assert.equal(officialLink(a), null, a); assert.doesNotMatch(markdown(`[x](${a})`, { link: officialLink }).html, /<a\b/, a);
    // With a blank or nothing in the brackets it is no link in our Markdown and stays text.
    if (!/^$|[()\s]/.test(a)) await assert.rejects(build({ sources: { ...given.sources, help: `${given.sources.help}\n\n[x](${a})\n` } }), undefined, a);
    assert.notDeepEqual(judgeMarkup(`<a href="${a.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}">`, rules), [], a);
  }
  for (const a of ['https://github.com/OpenIteration/DENBOX-AI/releases', 'https://github.com']) assert.equal(outside(a, site.linkHosts), a);
});
test('the strict reader refuses whatever this website does not use, also when it is written oddly', async () => {
  const files = await build(), html = files['help/index.html']; assert.deepEqual(look(files), []);
  for (const odd of ['<ScRiPt>1</ScRiPt>', '<img src=x>', "<img src='/x'>", '<p onclick="x">', '<p\nonclick="x">', '<p/onclick="x">', '<p style="x">', '<svg/onload=1>', '<object>', '<math>', '<base href="/">', '<template>', '<!-- x -->', '<![CDATA[', '<?x', '</x>', '<p class="a" class="b">', '< p>', '<',
    '<meta http-equiv="refresh" content="0;url=https://evil.example/">', '<link rel="dns-prefetch" href="https://evil.example">', '<link rel="preconnect" href="/DENBOX-AI-Website/">', '<a href="/DENBOX-AI-Website/" ping="https://evil.example/">', '<a href="/DENBOX-AI-Website/" target="x">', '<a href="/DENBOX-AI-Website/../x/">', '<a href="/DENBOX-AI-Website//evil.example">', '<img src="https://evil.example/t.gif" alt="">', '<img src="/DENBOX-AI-Website/assets/icon.svg?you=1" alt="">', '<img srcset="/DENBOX-AI-Website/a.webp 1x, //evil.example/t.gif 2x" alt="">', '<p>\u202etxt</p>', '<p>\u0000</p>'])
    assert.notDeepEqual(judgeMarkup(html.replace('</main>', () => `${odd}</main>`), rules), [], odd);
});
test('keys, paths and the settings of the computer that builds never reach the website', async () => {
  const files = await build(), judge = (f, more) => judgeSite({ files: { ...files, [f]: Buffer.isBuffer(files[f]) ? Buffer.concat([files[f], Buffer.from(more)]) : files[f] + more }, site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }).join('\n');
  const long = 'A1b2C3d4E5f6G7h8I9j0'.repeat(2), keys = [`ghp_${long}`, `github_pat_${long}`, `hf_${long}`, `sk-${long}`, `AIza${long}`, `glpat-${long}`, `npm_${long}`, `eyJ${long}.eyJ${long}.${long}`, '-----BEGIN PRIVATE KEY-----'];
  for (const k of keys) for (const f of ['build.json', 'assets/site.css', 'assets/share.png']) assert.match(judge(f, `\n${k}`), /looks like a key/, `${k.slice(0, 8)} in ${f}`);
  assert.match(judge('assets/share.png', '/Users/somebody/x'), /path from somebody/);
  const out = mkdtempSync(path.join(tmpdir(), 'site-')), quiet = { out, log() {} };
  try {
    await assert.rejects(stage({ ...quiet, token: 'openiteration.github.io' }), (e) => /contains the value of the token/.test(e.message) && !e.message.includes('openiteration')); assert.deepEqual(readdirSync(out), []);
    process.env.MADE_UP_SECRET = 'openiteration.github.io'; await assert.rejects(stage(quiet), /value of MADE_UP_SECRET/); delete process.env.MADE_UP_SECRET; await stage(quiet);
  } finally { delete process.env.MADE_UP_SECRET; rmSync(out, { recursive: true }); }
});
