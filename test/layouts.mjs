// Every page on phones, tablets and desktops, upright and turned, with touch, and with very long names.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright> node test/layouts.mjs [folder for pictures]
// ONLY=webkit or ONLY=chromium takes one engine.
// WebKit here is the engine of the test tool. It is not Safari on an iPhone.
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { QUIET } from './engines.mjs';
import { readSite } from '../tools/lib/address.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { serve } from '../tools/preview.mjs';
import { inputs, root } from '../tools/stage.mjs';
import { BEHIND, SPLIT, TEXT, WEAK } from './seen.mjs';

const { chromium, webkit } = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url)('playwright');
const site = readSite(), pictures = process.argv[2], address = (s) => `http://127.0.0.1:${s.address().port}${site.base}`; if (pictures) mkdirSync(pictures, { recursive: true });
let passed = 0, failed = 0; const is = (ok, what, more = '') => { if (ok) passed++; else { failed++; console.log(`  FAIL ${what} ${more}`); } };
const pages = [...site.pages.map((p) => [p.id, p.path]), ['missing', 'help/no/such/page/']], touch = { hasTouch: true, isMobile: true };
const SIZES = { 'small phone': [320, 568, touch], phone: [390, 844, touch], 'phone turned': [844, 390, touch], tablet: [820, 1180, touch], 'tablet turned': [1180, 820, touch], 'narrow window': [500, 700, {}], desktop: [1440, 900, {}] };

// The same website with names as long as they can become, also without any place to break a line.
const given = inputs(), LONG = 'Qwen3-Coder-Next-Instruct-Abliterated-Distilled-Long-Context-1M-A3B-235B-Thinking-2507-GPTQ', SOLID = 'Donaudampfschifffahrtsgesellschaftskapitaensmuetzenabzeichenhersteller', long = { ...structuredClone({ ...given, mediaContent: null }), mediaContent: given.mediaContent };
long.models.models.forEach((m, i) => { m.name = i % 2 ? LONG : SOLID; m.publisher = `${SOLID}-community`; m.quantization.label = `${m.quantization.label} ${SOLID}`; m.denbox.text = `${SOLID} ${m.denbox.text}`; });
for (const c of Object.values(long.claims.claims)) c.text = `${SOLID}: ${c.text}`; for (const r of long.snapshot.releases) { r.name = `${r.name} ${SOLID}`; r.notes.changes += `\n\n- \`${LONG}/${LONG}\` ${SOLID}`; } for (const c of long.development.changes) c.text = `${SOLID} ${c.text}`;
const folder = mkdtempSync(path.join(tmpdir(), 'site-')); for (const [f, text] of Object.entries(buildSite({ ...long, releases: await collect({ snapshot: long.snapshot, approved: long.approved }) }))) { const to = path.join(folder, site.base, f); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, text); }
const full = inputs({ media: path.join(root, 'test/media') }), more = mkdtempSync(path.join(tmpdir(), 'site-')); for (const [f, text] of Object.entries(buildSite({ ...full, releases: await collect({ snapshot: full.snapshot, approved: full.approved }) }))) { const to = path.join(more, site.base, f); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, text); }
const filled = await serve(more), real = await serve('build/site'), other = await serve(folder), base = address(real);

/** In the page: everything a finger has to hit. A link inside a sentence is as high as its line; that is allowed. */
const TARGETS = () => [...document.querySelectorAll('a[href], button, input, select, summary')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.matches('.skip') && !(e.matches('a') && [...e.parentElement.childNodes].some((n) => n !== e && n.nodeType === 3 && n.data.trim().length > 1))).map((e) => {
  const r = (e.matches('[type=radio]') ? e.closest('label') : e).getBoundingClientRect(); return { what: `${e.tagName.toLowerCase()} "${(e.textContent.trim() || e.name || '').slice(0, 30)}"`, h: r.height, w: r.width };
}).filter((t) => t.h < 43.5 || t.w < 24).map((t) => `${t.what} ${Math.round(t.w)}x${Math.round(t.h)}`);
/** In the page: how much of the mascot stands behind the buttons, in dots that differ clearly from the ground of the picture. */
const COVERED = async () => {
  const img = document.querySelector('.scene-awake canvas:not(.alive)') ?? document.querySelector('.scene-awake img'); await img.decode?.(); const c = document.createElement('canvas'), b = img.getBoundingClientRect(), k = Math.max(b.width / (img.naturalWidth ?? img.width), b.height / (img.naturalHeight ?? img.height)), [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100); c.width = Math.round(b.width); c.height = Math.round(b.height);
  const pen = c.getContext('2d', { willReadFrequently: true }), w = (img.naturalWidth ?? img.width) * k, h = (img.naturalHeight ?? img.height) * k; pen.drawImage(img, (b.width - w) * px, (b.height - h) * py, w, h);
  let hit = 0; for (const e of document.querySelectorAll('.scene-awake > button:not([hidden]), .scene-awake .play button:not([hidden])')) { const r = e.getBoundingClientRect(), x = Math.max(0, r.x - b.x), y = Math.max(0, r.y - b.y), wide = Math.min(c.width - x, r.width), high = Math.min(c.height - y, r.height); if (wide < 1 || high < 1) continue; const d = pen.getImageData(x, y, wide, high).data; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 70) hit++; }
  return hit;
};

for (const [engine, type, launch] of [['chromium', chromium, { channel: 'chrome', args: QUIET }], ['webkit', webkit, {}]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
  const browser = await type.launch(launch);
  // Where the text and the mascot first stand side by side, the window is narrowest for both. 1024 is also a 1280 window at 125%.
  if (site.mascot.shown) for (const [width, height] of [[1024, 600], [1024, 768], [1040, 800], [1152, 700], [1440, 900]]) for (const colorScheme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' }), page = await context.newPage(); await page.goto(`${base}robot/`);
    const behind = await page.evaluate(BEHIND); is(!behind, `${engine} ${width}x${height} ${colorScheme}: no part of the mascot stands behind the text`, `${behind} dots`);
    if (pictures) await page.screenshot({ path: path.join(pictures, `${engine}-side-by-side-${width}x${height}-${colorScheme}.png`) });
    await context.close();
  }
  for (const [size, [width, height, more]] of Object.entries(SIZES)) {
    const context = await browser.newContext({ viewport: { width, height }, ...more }), page = await context.newPage(); await page.addInitScript(WEAK);
    for (const [kind, from] of [['', base], ['long names, ', address(other)]]) for (const [name, url] of pages) {
      const at = `${engine} ${size}, ${kind}${name}`; await page.goto(from + url); await page.waitForTimeout(40); if (pictures && engine === 'webkit' && (!kind || ['models', 'versions', 'fit', 'home', 'downloads'].includes(name))) await page.screenshot({ path: path.join(pictures, `${size.replaceAll(' ', '-')}-${kind ? 'long-' : ''}${name}.png`), fullPage: true });
      const wrong = await page.evaluate(TEXT); is(!wrong.length, `${at}: all text is there and stays in its place`, wrong.join(' | '));
      if (!kind) { const split = await page.evaluate(SPLIT); is(!split.length, `${at}: no word is split`, split.join()); }
      if (!kind) {
        const room = await page.evaluate(() => [...document.querySelectorAll('select')].filter((e) => e.checkVisibility()).map((e) => parseFloat(getComputedStyle(e).paddingRight))); is(room.every((r) => r >= 32), `${at}: a long name in a list ends before the arrow`, room.join());
        const list = await page.evaluate(() => { const l = [...document.querySelectorAll('.toc li')]; return { rows: new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size, all: l.length }; }); is(width >= 640 || list.rows <= Math.ceil(list.all / 2), `${at}: the list of sections stands in two columns`, `${list.rows} lines for ${list.all}`);
        const starts = await page.evaluate(() => [...document.querySelectorAll('.guide p')].map((e) => Math.round(e.getBoundingClientRect().top))); is(width < 768 || new Set(starts).size <= 1, `${at}: texts side by side begin at the same height`, starts.join());
      }
      if (name === 'help') { const gaps = await page.evaluate(() => { const links = [...document.querySelectorAll('.often li a')].map((e) => e.getBoundingClientRect()); return links.slice(1).map((r, i) => Math.round(r.top - links[i].bottom)); }); is(gaps.length > 2 && gaps.every((g) => g >= 8), `${at}: a gap between the questions people ask often`, gaps.join()); }
      if (more.hasTouch && !kind) { const small = await page.evaluate(TARGETS); is(!small.length, `${at}: everything to press is 44 px high`, small.slice(0, 6).join(' | ')); }
    }
    // The mascot unfolded and folded, with one button and, where a sound is filled in, with two
    if (site.mascot.shown) for (const [kind, from] of [['one button', base], ['two buttons', address(filled)]]) {
      await page.goto(`${from}robot/`); await page.locator('.scene-awake').scrollIntoViewIfNeeded(); await page.waitForTimeout(250); const still = await page.evaluate(COVERED); await page.locator('#unfold').scrollIntoViewIfNeeded(); await page.locator('#unfold').press('Enter'); await page.waitForSelector('.scene canvas:not(.alive)'); await page.waitForTimeout(620); await page.locator('#unfold').press('Enter'); const folded = await page.evaluate(COVERED);
      is(await page.innerText('#unfold') === 'Continue' && !still && !folded, `${engine} ${size}: ${kind} cover${kind === 'one button' ? 's' : ''} nothing of the mascot`, `${still} dots unfolded, ${folded} folded`); if (pictures) await page.screenshot({ path: path.join(pictures, `${engine}-${size.replaceAll(' ', '-')}-${kind.replace(' ', '-')}.png`) });
      is(await page.evaluate(() => { const b = [...document.querySelectorAll('.scene-awake > button:not([hidden]), .scene-awake .play button:not([hidden])')].map((e) => e.getBoundingClientRect()), p = document.querySelector('.scene-awake').getBoundingClientRect(); return b.every((x) => x.left >= 0 && x.right <= innerWidth && x.bottom <= p.bottom); }), `${engine} ${size}: ${kind} inside the picture’s part of the page`);
      is(await page.evaluate(() => { const i = document.querySelector('.scene-awake img').getBoundingClientRect(); return Math.max(i.bottom, document.querySelector('#unfold').getBoundingClientRect().bottom) - i.top <= innerHeight; }), `${engine} ${size}: the mascot and his button fit on the screen together`);
    }
    { // What people come for, with a finger or a mouse
      const press = (s) => more.hasTouch ? page.locator(s).first().tap() : page.locator(s).first().click(), at = `${engine} ${size}`;
      await page.goto(base); if (width < 640) { await press('.menu-button'); is(await page.isVisible('#main-menu') && await page.evaluate(() => { const r = document.querySelector('#main-menu').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), `${at}: the menu opens and fits`); await press('.menu-button'); }
      if (site.mascot.shown) { await page.goto(`${base}robot/`); await press('#unfold'); await page.waitForSelector('.scene canvas:not(.alive)'); is(await page.innerText('#unfold') === 'Pause', `${at}: the mascot unfolds`); await page.waitForSelector('.scene canvas:not(.alive)', { state: 'detached' }); await page.goto(base); }
      await press('main .button-quiet[href$="/compatibility/"]'); await page.waitForURL('**/compatibility/'); is(page.url() === `${base}compatibility/`, `${at}: to the page about Macs`, page.url()); await press('main a[href$="/fit/"]'); await page.waitForURL('**/fit/'); is(page.url() === `${base}fit/`, `${at}: to the calculator`, page.url());
      await page.locator('[name=memory]').fill('36'); await page.selectOption('[name=model]', 'llama-3.3-70b-4bit'); is(await page.innerText('.verdict') === 'Doesn’t fit', `${at}: a model that is too large`); await press('#change button'); is(await page.innerText('.verdict') === 'Fits', `${at}: the suggestion helps`); await press('.tune summary'); await press('.choices label:has([value="8"])'); is(await page.isChecked('[name=bits][value="8"]'), `${at}: another compression`);
      await page.goto(`${base}models/`); await page.selectOption('[name=format]', 'GGUF'); is(await page.locator('.model:visible').count() < await page.locator('.model').count(), `${at}: the list is filtered`); await press('#model-filter .result button'); is(await page.locator('.model:visible').count() === await page.locator('.model').count(), `${at}: and complete again`);
      await page.goto(`${base}help/`); await page.locator('#help-search input').fill('slow'); await press('#help-search li a'); await page.waitForTimeout(100); is(await page.evaluate(() => { const r = document.querySelector(':target')?.getBoundingClientRect(); return r && r.top >= 0 && r.top < innerHeight; }), `${at}: an answer in Help`);
      await page.goto(`${base}downloads/`); const get = page.locator('.box-main .button').first(); await get.scrollIntoViewIfNeeded(); const b = await get.boundingBox(); is(b.x >= 0 && b.x + b.width <= width && /^https:\/\/github\.com\/OpenIteration\/DENBOX-AI\/releases\/download\//.test(await get.getAttribute('href')), `${at}: the download button is whole and leads to the file`);
    }
    await context.close();
  }
  await browser.close();
}
for (const s of [real, other, filled]) { s.close(); s.closeAllConnections(); } for (const f of [folder, more]) rmSync(f, { recursive: true }); console.log(failed ? `${failed} failed, ${passed} passed` : `all ${passed} checks passed`); process.exit(failed ? 1 : 0);
