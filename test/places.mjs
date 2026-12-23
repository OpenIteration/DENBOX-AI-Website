// Tries the places for a film and pictures in Google Chrome and WebKit, with the made-up files in test/media.
//   WEB_TOOLS=<folder with playwright and axe-core> node test/places.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { root, stage } from '../tools/stage.mjs';

const req = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url);
const { chromium, webkit } = req('playwright'), axe = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8'), pictures = process.argv[2];
if (pictures) mkdirSync(pictures, { recursive: true });
const out = path.join(root, 'build/fixture'); await stage({ out, media: path.join(root, 'test/media'), log: () => {} });
const { base: under } = readSite(), server = await serve(out), base = `http://127.0.0.1:${server.address().port}${under}`;
// WebKit draws the icons of its own player from blob addresses that it makes itself. They are not requests.
const ours = (u) => u.startsWith(base) || u.startsWith(`blob:${new URL(base).origin}/`);
let passed = 0; const failed = [];
const is = (ok, name, extra = '') => { if (ok) passed++; else { failed.push(name); console.log(`  FAIL ${name} ${extra}`); } };
const DESK = { viewport: { width: 1440, height: 900 } }, PHONE = { viewport: { width: 375, height: 812 }, colorScheme: 'dark' };

for (const [engine, type, launch] of [['chromium', chromium, { channel: 'chrome' }], ['webkit', webkit, {}]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
  const browser = await type.launch(launch);
  const open = async (options, url = '', block) => {
    const context = await browser.newContext(options), page = await context.newPage(), errors = [], asked = [];
    page.on('request', (r) => asked.push(r.url())); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    if (block) await page.route(block, (r) => r.fulfill({ status: 404, body: '' }));
    await page.goto(base + url); return { page, context, errors, asked };
  };
  const clean = async (page, name) => { await page.evaluate(axe); const found = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((v) => `${v.id} ${v.nodes[0].target}`)); is(!found.length, `${name}: accessibility`, found.join()); };
  const film = (page) => page.evaluate(() => { const v = document.querySelector('.film video'); return v && { muted: v.muted, paused: v.paused, time: v.currentTime, words: v.textTracks[0]?.mode, cues: v.textTracks[0]?.cues?.length }; });
  const press = async (page, where) => { await page.focus(where); await page.keyboard.press('Enter'); };

  for (const [size, options] of [['desk', DESK], ['phone', PHONE]]) {
    const at = `${engine} ${size}`, { page, context, errors, asked } = await open(options); await page.waitForLoadState('networkidle');
    is(!asked.some((u) => /\.mp4$/.test(u)), `${at}: no film is loaded with the page`, asked.filter((u) => /media/.test(u)).join());
    const f = await film(page); is(f.muted && f.paused, `${at}: the film stands still and is silent`);
    is(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: nothing sticks out`);
    await clean(page, at);
    await page.evaluate(() => { document.querySelector('.film video').play(); }); await page.waitForFunction(() => document.querySelector('.film video').currentTime > 0.3);
    let now = await film(page); is(now.muted && !now.paused, `${at}: it plays without sound`); is(now.words === 'showing' && now.cues === 2, `${at}: with captions`, JSON.stringify(now));
    await press(page, '.film-sound'); await page.waitForTimeout(150); now = await film(page); is(!now.muted && await page.innerText('.film-sound') === 'Turn sound off', `${at}: the keyboard turns its sound on`);
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); now = await film(page); is(now.muted && await page.innerText('.film-sound') === 'Turn sound on', `${at}: and off again`);
    is(!errors.length && asked.every(ours), `${at}: no errors, nothing from elsewhere`, [...errors, ...asked.filter((u) => !ours(u))].join().slice(0, 300));
    if (pictures) { await page.screenshot({ path: path.join(pictures, `made-up-${engine}-${size}.png`), fullPage: true }); }
    await context.close();
  }
  { // Files that do not come
    const { page, context } = await open(DESK, '', /\.mp4$/); await page.focus('.film video'); await page.evaluate(() => { document.querySelector('.film video').play().catch(() => {}); }); await page.waitForSelector('.film-lost:not(:empty)');
    is(!(await page.locator('.film video').count()) && !(await page.locator('.film button').count()) && await page.isVisible('text=Colored bars and a moving square'), `${engine}: without the film its text stands there, and no dead controls`); await clean(page, `${engine} without the film`);
    await context.close();
    const words = await open(DESK, '', /\.vtt$/); await words.page.evaluate(() => { document.querySelector('.film video').play(); }); await words.page.waitForFunction(() => document.querySelector('.film video').currentTime > 0.3); is(await words.page.isVisible('.film summary'), `${engine}: without the captions the film plays and the text is there`); await words.context.close();
  }
  { // Without scripts
    const { page, context } = await open({ ...DESK, javaScriptEnabled: false }); is(await page.isVisible('.film video') && !(await page.isVisible('.film-sound')), `${engine}: without scripts the film has the browser's controls and there are no dead buttons`);
    await page.click('.film summary'); is(await page.isVisible('text=Colored bars and a moving square'), `${engine}: and its text opens`); await context.close();
  }
  // Another tab, and the simple view while it plays
  const tab = (page, hidden) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  { const { page, context, errors } = await open(DESK), at = `${engine} film`, now = () => page.evaluate(() => { const v = document.querySelector('.film video'); return { still: v.paused, at: v.currentTime }; }), play = async () => { await page.evaluate(() => { const v = document.querySelector('.film video'); v.loop = true; v.play(); }); await page.waitForFunction(() => document.querySelector('.film video').currentTime > 0.1); };
    is(!(await page.locator('audio, .scene button, canvas').count()), `${at}: no button without a use`); await play(); await tab(page, true); await page.waitForTimeout(100); const a = await now(); await tab(page, false); await page.waitForTimeout(300); const b = await now(); is(a.still && b.still && a.at === b.at, `${at}: it stops behind another tab and waits`, JSON.stringify([a, b]));
    await play(); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(150); is((await now()).still && !(await page.isVisible('.film video')) && await page.isVisible('.film-ask'), `${at}: the simple view begins at once`); await page.goto(`${base}tour/`); is(!(await page.locator('.chapter button, .chapter canvas').count()) && await page.locator('.chapter svg:visible').count() === 3, `${at}: the chapters of the tour have their signs`); is(!errors.length, `${at}: no errors`, errors.join()); await context.close(); }
  // The simple view: less motion or less data. Nothing large is loaded, and nothing is missing.
  for (const [name, options, prepare] of [['Reduce Motion', { reducedMotion: 'reduce' }], ['saving data', {}, () => Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => ({ saveData: true, addEventListener() {} }) })]]) for (const [size, basis] of [['desk', DESK], ['phone', PHONE]]) {
    const at = `${engine} ${size}, ${name}`, context = await browser.newContext({ ...basis, ...options }), page = await context.newPage(), asked = []; page.on('request', (r) => asked.push(r.url())); if (prepare) await page.addInitScript(prepare);
    await page.goto(base); await page.waitForLoadState('networkidle'); is(!(await page.isVisible('.film video')) && !(await page.isVisible('.film-sound')) && await page.isVisible('.sheet'), `${at}: still pictures, no player`); await clean(page, at);
    await page.click('.film summary'); is(await page.isVisible('text=Colored bars and a moving square'), `${at}: the film as text`); await page.goto(`${base}tour/`);
    for (const n of [0, 1, 2]) { await page.locator('.guide a').nth(n).click(); await page.waitForTimeout(60); const p = await page.locator('.chapter').nth(n).boundingBox(); is(p.y >= 0 && p.y + p.height <= page.viewportSize().height && await page.locator('.chapter svg').nth(n).isVisible(), `${at}: chapter ${n + 1} with its sign`, JSON.stringify(p)); }
    is(!asked.some((u) => /\.mp4$/.test(u)), `${at}: no film`, asked.join());
    await page.goto(base); await page.focus('.film-ask'); await page.keyboard.press('Enter'); is(await page.isVisible('.film video') && (await film(page)).paused && await page.evaluate(() => document.activeElement.tagName) === 'VIDEO', `${at}: whoever wants the film can still have it, and it waits`); await context.close();
  }
  for (const colorScheme of ['light', 'dark']) { const { page, context, errors } = await open({ ...DESK, colorScheme }, 'tour/'); const shot = page.locator('.shot img'); await shot.scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector('.shot img').naturalWidth > 0); is((await shot.evaluate((e) => e.currentSrc)).endsWith(`shot-${colorScheme}.webp`) && await page.locator('.shot').count() === 1, `${engine} ${colorScheme}: one picture, the other places are empty`); is(!errors.length, `${engine} ${colorScheme}: tour without errors`, errors.join()); await context.close(); }
  await browser.close();
}
server.close();
console.log(failed.length ? `${failed.length} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exitCode = failed.length ? 1 : 0;
