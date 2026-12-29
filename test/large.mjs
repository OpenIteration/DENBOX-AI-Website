// The living mascot with larger letters on narrow screens, in Google Chrome and WebKit: his picture, his words and his buttons never cover each other, and he stays large enough to be seen, also in a low window.
// The letters are made larger in two ways: by a style in the page, and in Chrome also by its own setting for the size of letters, in a profile that is thrown away.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright> node test/large.mjs [build/site] [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { lines } from '../assets/lines.mjs';
import { engines } from './engines.mjs';

const playwright = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url)('playwright');
const [folder = 'build/site', pictures] = process.argv.slice(2), site = readSite(), server = await serve(folder), base = `http://127.0.0.1:${server.address().port}${site.base}`, said = lines.filter((l) => l.where !== 'app').map((l) => l.text);
if (pictures) mkdirSync(pictures, { recursive: true });
let passed = 0, failed = 0; const is = (ok, what, more = '') => { if (ok) passed++; else { failed++; console.log(`  FAIL ${what} ${more}`); } };

/** In the page: puts each of his sentences in its place and returns whatever then covers something else. */
const COVERED = (said) => {
  const says = document.querySelector('.says'), scene = document.querySelector('.scene-awake'), buttons = [...scene.querySelectorAll('.play button:not([hidden])')], box = (e) => e.getBoundingClientRect(), bad = new Set();
  const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5, check = (a, b, what) => { if (over(box(a), box(b))) bad.add(`${what} by ${Math.round(Math.min(box(a).bottom, box(b).bottom) - Math.max(box(a).top, box(b).top))} px`); };
  if (buttons.length < 4) bad.add(`only ${buttons.length} buttons`);
  const picture = scene.querySelector('picture');
  for (const b of buttons) { check(b, picture, `${b.textContent} covers the picture`); for (const c of buttons) if (b !== c) check(b, c, `${b.textContent} covers ${c.textContent}`); if (box(b).left < 0 || box(b).right > innerWidth || box(b).bottom > box(scene).bottom) bad.add(`${b.textContent} leaves the scene`); }
  for (const s of said) { says.textContent = s; says.hidden = false; check(says, picture, 'his words cover the picture'); for (const b of buttons) check(says, b, `his words cover ${b.textContent}`); if (box(says).left < 0 || box(says).right > innerWidth) bad.add(`his words leave the window: ${s}`); }
  says.textContent = said.reduce((a, b) => (b.length > a.length ? b : a)); return [...bad];
};
async function look(page, at) {
  // How high the scene is before a script shows the buttons, and after.
  const high = () => page.evaluate(() => document.querySelector('.scene-awake').offsetHeight);
  await page.waitForFunction(() => !document.querySelector('#alive').hidden); const shown = await high();
  await page.evaluate(() => { for (const b of document.querySelectorAll('.scene-awake .play button')) b.hidden = true; }); const before = await high(); await page.evaluate(() => { for (const b of document.querySelectorAll('.scene-awake .play button')) b.hidden = false; });
  is(before === shown, `${at}: the place of the buttons is there before them`, `${before} ${shown}`);
  await page.evaluate(() => document.querySelector('.scene-awake picture').scrollIntoView({ block: 'center' }));
  await page.focus('#alive'); await page.keyboard.press('Enter'); // he waits until somebody wakes him
  await page.waitForFunction(() => { const c = document.querySelector('.scene picture canvas.alive'); return c && !c.hidden && getComputedStyle(c).opacity === '1'; }, null, { timeout: 15_000 });
  const awake = await high(); is(awake === shown, `${at}: waking him makes nothing taller`, `${shown} ${awake}`);
  // Paused, he says nothing of his own while his sentences are tried one after the other.
  await page.focus('#alive'); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.querySelector('#alive').textContent === 'Continue');
  const bad = await page.evaluate(COVERED, said); is(!bad.length, `${at}: picture, words and buttons keep apart`, bad.join(' | '));
  const wide = await page.evaluate(() => document.querySelector('.scene-awake picture').offsetWidth); is(wide >= 120, `${at}: he is large enough to be seen`, `${wide} px`);
  is(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: the page is not wider than the window`);
  if (pictures) await page.locator('.scene-awake').screenshot({ path: path.join(pictures, `${at.replace(/\W+/g, '-')}.png`) });
}
for (const [engine, type, launch] of engines(playwright)) {
  const browser = await type.launch(launch);
  for (const [width, height] of [[320, 844], [360, 844], [390, 844], [700, 844], [568, 320], [844, 390], [932, 430]]) for (const size of [16, 20, 24, 32]) {
    const context = await browser.newContext({ viewport: { width, height }, bypassCSP: true }), page = await context.newPage();
    await page.goto(`${base}robot/`); await page.addStyleTag({ content: `html{font-size:${size}px!important}` }); is(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize) === `${size}px`, `${engine} ${width} x ${height}, ${size}: the letters are as large as they should be`);
    await look(page, `${engine} ${width} x ${height}, ${size} px`); await context.close();
  }
  await browser.close();
  if (engine === 'webkit' || engine === 'firefox') continue;
  for (const [width, height] of [[360, 844], [390, 844], [700, 844], [932, 430]]) for (const size of [20, 24, 32]) {
    const profile = mkdtempSync(path.join(tmpdir(), 'large-')); mkdirSync(path.join(profile, 'Default')); writeFileSync(path.join(profile, 'Default/Preferences'), JSON.stringify({ webkit: { webprefs: { default_font_size: size } } }));
    try {
      const context = await type.launchPersistentContext(profile, { ...launch, headless: true, viewport: { width, height } }), page = await context.newPage(); await page.goto(`${base}robot/`);
      is(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize) === `${size}px`, `${engine} ${width} x ${height}, ${size}: the setting of the browser counts`); await look(page, `${engine} setting ${width} x ${height}, ${size} px`); await context.close();
    } finally { rmSync(profile, { recursive: true, force: true }); }
  }
}
server.close(); server.closeAllConnections(); console.log(failed ? `${failed} failed, ${passed} passed` : `all ${passed} checks passed`); process.exit(failed ? 1 : 0);
