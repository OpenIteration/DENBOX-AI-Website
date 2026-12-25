import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { judgeSite } from '../tools/check.mjs';
import { crawl } from '../tools/crawl.mjs';
import { readSite, split } from '../tools/lib/address.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { serve } from '../tools/preview.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), releases = await collect({ snapshot: given.snapshot, approved: given.approved }), at = (address) => ({ ...given.site, address, ...split(address) });
const build = (site = given.site, more = {}) => buildSite({ ...given, releases, site, base: site.base, ...more });
const judge = (files, site = given.site) => judgeSite({ files, site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }).join('\n');
/** Puts the files into a folder, serves them like GitHub Pages and walks through them. */
async function walk(files, site = given.site) {
  const folder = mkdtempSync(path.join(tmpdir(), 'site-')); let server;
  try {
    for (const [f, text] of Object.entries(files)) { const to = path.join(folder, site.base, f); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, text); }
    server = await serve(folder, { base: site.base }); return await crawl(`http://127.0.0.1:${server.address().port}${site.base}`, site);
  } finally { server?.close(); server?.closeAllConnections(); rmSync(folder, { recursive: true }); }
}

test('the address is one setting, and capital letters count', () => {
  assert.deepEqual(split('https://openiteration.github.io/DENBOX-AI-Website/'), { origin: 'https://openiteration.github.io', base: '/DENBOX-AI-Website/' });
  assert.deepEqual(split('https://denbox.example/'), { origin: 'https://denbox.example', base: '/' }); assert.equal(readSite().base, '/DENBOX-AI-Website/');
  for (const bad of ['', 'x', 'http://a.example/', 'https://a.example', 'https://a.example/x', 'https://a.example/x/?y', 'https://a.example/x/#y', 'https://u@a.example/', 'https://a.example:8443/', 'https://a.example/"><script>/', 'https://a.example/../x/', 'https://A.example/', 'javascript:alert(1)', undefined]) assert.throws(() => split(bad), /"address" must be/, String(bad));
});
test('with a domain of its own, every address changes and the site still holds together', async () => {
  const site = at('https://denbox.example/'), files = build(site); assert.equal(judge(files, site), '');
  for (const [f, text] of Object.entries(files)) if (/\.(html|xml|txt)$/.test(f)) assert.doesNotMatch(String(text), /openiteration\.github\.io\/DENBOX|"\/DENBOX-AI-Website\//, f);
  assert.match(files['robots.txt'], /^Sitemap: https:\/\/denbox\.example\/sitemap\.xml$/m); const { bad } = await walk(files, site); assert.deepEqual(bad, []);
});
test('each page has its own title, description, address and preview; closed pages have none', () => {
  const files = build(), open = given.site.pages.filter((p) => !p.hidden && p.path !== null), of = (html, k) => new RegExp(`<meta property="${k}" content="([^"]*)">`).exec(html)?.[1], seen = new Set();
  for (const p of open) {
    const html = files[`${p.path}index.html`], own = `https://openiteration.github.io/DENBOX-AI-Website/${p.path}`; assert.ok(html.includes(`<link rel="canonical" href="${own}">`)); assert.equal(of(html, 'og:url'), own);
    for (const words of [of(html, 'og:title'), of(html, 'og:description')]) { assert.ok(words && !seen.has(words), `${p.id}: ${words}`); seen.add(words); } assert.equal(of(html, 'og:image'), 'https://openiteration.github.io/DENBOX-AI-Website/assets/share.png');
  }
  for (const f of ['404.html', 'style/index.html']) { assert.doesNotMatch(files[f], /canonical|og:|twitter:/); assert.match(files[f], /noindex/); }
  assert.doesNotMatch(files['sitemap.xml'], /style|404/);
});
test('the inspection notices wrong preview data', () => {
  const files = build(), swap = (f, a, b) => { assert.ok(files[f].includes(a), a); return judge({ ...files, [f]: files[f].replace(a, b) }); };
  assert.match(swap('tour/index.html', 'rel="canonical" href="https://openiteration.github.io/DENBOX-AI-Website/tour/"', 'rel="canonical" href="https://openiteration.github.io/denbox-ai-website/tour/"'), /own address/);
  assert.match(swap('tour/index.html', '/assets/share.png">', '/assets/icon.svg">'), /og:image/); assert.match(swap('help/index.html', '<meta name="referrer"', '<meta name="robots" content="noindex"><meta name="referrer"'), /open or closed/);
  assert.match(judge({ ...files, 'assets/share.png': Buffer.concat([files['assets/share.png'], Buffer.from('tEXtSoftware')]) }), /notes about its origin/);
});
test('without a preview picture the links still work, only without a picture', () => { const { share, ...rest } = given.site, site = { ...rest, assets: rest.assets.filter((a) => a !== share.file) }, files = build(site); assert.equal(judge(files, site), ''); assert.doesNotMatch(files['index.html'], /og:image/); assert.match(files['index.html'], /content="summary"/); });
test('the walk through the staged site finds what is wrong', async () => {
  const files = build(), wrong = async (f, a, b) => { assert.ok(files[f].includes(a), a); return (await walk({ ...files, [f]: files[f].replace(a, b) })).bad.join('\n'); };
  const good = await walk(files); assert.deepEqual(good.bad, []); assert.equal(good.pages, given.site.pages.filter((p) => !p.hidden && p.path !== null).length);
  assert.match(await wrong('help/index.html', 'href="/DENBOX-AI-Website/tour/"', 'href="/DENBOX-AI-Website/Tour/"'), /Tour\/: 404/);
  assert.match(await wrong('help/index.html', '</main>', '<a href="/DENBOX-AI-Website/tour/#nowhere">x</a></main>'), /no such place/);
  assert.match(await wrong('tour/index.html', /<title>[^<]*<\/title>/.exec(files['tour/index.html'])[0], /<title>[^<]*<\/title>/.exec(files['help/index.html'])[0]), /same title/);
  assert.match(await wrong('404.html', 'href="/DENBOX-AI-Website/downloads/"', 'href="downloads/"'), /leads nowhere/); assert.match(await wrong('sitemap.xml', '/tour/</loc>', '/Tour/</loc>'), /do not agree/);
});
