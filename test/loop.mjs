// The loop in the first picture of the home page, in Google Chrome and WebKit: the real files, or with --media test/media the made-up ones, which have a sound for the unfolding too.
// Its rule: nothing starts by itself. It repeats only after somebody pressed the button, "Pause" stands in the same place, never with Reduce Motion, and it ends when it is out of sight.
//   WEB_TOOLS=<folder with playwright and axe-core> node test/loop.mjs [folder for pictures] [--media <folder with media.json>]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { root, stage } from '../tools/stage.mjs';

const args = process.argv.slice(2), k = args.indexOf('--media'), media = k < 0 ? undefined : path.resolve(args.splice(k, 2)[1]), [pictures] = args, site = readSite(), list = JSON.parse(readFileSync(media ? path.join(media, 'media.json') : path.join(root, 'data/media.json'))), entry = list.loop;
if (!site.mascot.shown || !entry) { console.log('all 0 checks passed: there is no loop'); process.exit(0); }
const req = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url), { chromium, webkit } = req('playwright'), axe = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8'); if (pictures) mkdirSync(pictures, { recursive: true });
const out = path.join(root, 'build/loop'); await stage({ out, media, log: () => {} });
// WebKit draws the icons of its own player from blob addresses that it makes itself. They are not requests.
const server = await serve(out), base = `http://127.0.0.1:${server.address().port}${site.base}`, LABEL = `Watch ${site.mascot.name} hover`, FILES = new RegExp(`/(?:${['large', 'small'].flatMap((s) => [...entry[s].light, ...entry[s].dark]).map((n) => n.replaceAll('.', '\\.')).join('|')})$`);
let passed = 0; const failed = [], is = (ok, name, extra = '') => { if (ok) passed++; else { failed.push(name); console.log(`  FAIL ${name} ${extra}`); } };
const DESK = { viewport: { width: 1440, height: 900 } }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true };

for (const [engine, type, launch] of [['chromium', chromium, { channel: 'chrome' }], ['webkit', webkit, {}]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
  const browser = await type.launch(launch);
  const open = async (options, { before, route } = {}) => {
    const context = await browser.newContext(options), page = await context.newPage(), errors = [], asked = []; page.on('request', (r) => asked.push(r.url())); page.on('pageerror', (e) => errors.push(e.message));
    if (before) await page.addInitScript(before); if (route) await page.route(FILES, route); await page.goto(base); await page.waitForLoadState('networkidle'); const button = page.locator('#hover');
    const now = () => page.evaluate(() => { const v = document.querySelector('video.loop'); return { moves: !v.paused && !v.hidden, seen: v.getBoundingClientRect().width > 0, at: v.currentTime, silent: v.muted, words: document.querySelector('#hover').textContent, canvas: document.querySelectorAll('.scene canvas').length }; });
    return { context, page, errors, asked, button, now, loops: () => asked.filter((u) => FILES.test(u)), says: (w) => page.waitForFunction((x) => document.querySelector('#hover').textContent === x, w, { timeout: 5000 }),
      still: async () => { const n = await now(); return !n.moves && !n.seen && await page.isVisible('.scene-awake img'); }, rests: async () => { const a = await now(); await page.waitForTimeout(400); const b = await now(); return !a.moves && !b.moves && a.at === b.at; } };
  };
  const tab = (page, hidden) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);

  for (const [name, options] of [['desk light', { ...DESK, colorScheme: 'light' }], ['phone dark', { ...PHONE, colorScheme: 'dark' }]]) {
    const v = await open(options), { page, button } = v, at = `${engine} ${name}`, [size, theme] = name.split(' '), right = entry[size === 'desk' ? 'large' : 'small'][theme];
    await page.mouse.wheel(0, 200); await page.waitForTimeout(1200); await page.mouse.wheel(0, -200); await button.focus(); await page.waitForTimeout(300); is(!v.loops().length && await v.still() && await button.innerText() === LABEL, `${at}: nothing starts and nothing loads by itself`, v.loops().join());
    const over = await page.evaluate(() => { const b = document.querySelector('.play').getBoundingClientRect(), p = document.querySelector('.scene-awake img').getBoundingClientRect(); return { text: [...document.querySelectorAll('.scene-awake .scene-text > *')].some((e) => { const t = e.getBoundingClientRect(); return t.right > b.left && t.left < b.right && t.bottom > b.top && t.top < b.bottom; }), picture: innerWidth < 1024 && b.top < p.bottom, wide: document.documentElement.scrollWidth > innerWidth }; }); is(!over.text && !over.picture && !over.wide, `${at}: the buttons cover neither the text nor the picture`, JSON.stringify(over));
    if (pictures) await page.locator('.scene-awake').screenshot({ path: path.join(pictures, `${engine}-${name.replace(' ', '-')}-still.png`) });
    const box = await button.boundingBox(); await page.keyboard.press('Enter'); await v.says('Pause'); await page.waitForTimeout(300); const on = await v.now(), pause = await button.boundingBox();
    is(on.moves && on.silent && await page.evaluate(() => document.activeElement.id) === 'hover', `${at}: the button starts it, silent, and keeps the focus`, JSON.stringify(on)); is(['x', 'y', 'width', 'height'].every((q) => Math.abs(box[q] - pause[q]) < 1), `${at}: Pause is in the same place, as large as before`, JSON.stringify([box, pause]));
    is(v.loops().length && v.loops().every((u) => right.some((n) => u.endsWith(n))), `${at}: only a file for this size and the ${theme} page is loaded`, v.loops().join());
    const same = await page.evaluate(() => { const [a, b] = ['.scene-awake img', 'video.loop'].map((s) => document.querySelector(s).getBoundingClientRect()); return ['x', 'y', 'width', 'height'].every((q) => Math.abs(a[q] - b[q]) < 1); }); is(same, `${at}: exactly over the still picture`);
    await page.waitForTimeout(entry.seconds * 1000 + 300); is((await v.now()).moves, `${at}: it repeats`); await page.evaluate(axe); const found = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((x) => x.id)); is(!found.length, `${at}: accessibility`, found.join());
    await page.keyboard.press('Enter'); is(await button.innerText() === 'Continue' && await v.rests() && (await v.now()).seen, `${at}: Pause holds the picture`); if (pictures) await page.locator('.scene-awake').screenshot({ path: path.join(pictures, `${engine}-${name.replace(' ', '-')}-paused.png`) });
    await page.keyboard.press('Enter'); await v.says('Pause'); is((await v.now()).moves, `${at}: Continue goes on`);
    await page.locator('footer').scrollIntoViewIfNeeded(); await v.says(LABEL); is(await v.still(), `${at}: out of sight it ends`); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400); is(await v.still(), `${at}: coming back to it starts nothing`); is(!v.errors.length && v.asked.every((u) => u.startsWith(base) || u.startsWith(`blob:${new URL(base).origin}/`)), `${at}: no errors, nothing from elsewhere`, v.errors.join()); await v.context.close();
  }
  // The strip below the picture is large enough for the buttons, with and without the one for the sound.
  for (const width of [320, 360, 375, 390, 430, 480, 511, 512, 600, 768, 1024]) for (const sound of list.sound ? [true, false] : [false]) {
    const v = await open({ viewport: { width, height: 800 } }); if (!sound) await v.page.evaluate(() => { document.querySelectorAll('#unfold-sound, .scene audio').forEach((e) => e.remove()); });
    const b = await v.page.evaluate(() => { const [p, s, c] = ['.play', '.scene-awake', '.scene-awake img'].map((q) => document.querySelector(q).getBoundingClientRect()); return { top: p.top, picture: c.bottom, inside: p.bottom <= s.bottom && p.left >= 0 && p.right <= innerWidth, beside: innerWidth >= 1024, wide: document.documentElement.scrollWidth > innerWidth }; }); is((b.beside || b.top >= b.picture) && b.inside && !b.wide, `${engine} ${width} px, ${sound ? 'three' : 'two'} buttons: below the picture`, JSON.stringify(b)); await v.context.close();
  }
  // The ground of the first frame is the color of the page, as it is seen on the screen. A film with the wrong color label stands there as a faint box.
  if (!list.madeUp) for (const [size, options] of [['large', DESK], ['small', PHONE]]) for (const theme of ['light', 'dark']) for (const kind of ['webm', 'mp4']) {
    const v = await open({ ...options, deviceScaleFactor: 1, colorScheme: theme }), at = `${engine} ${size} ${theme} ${kind}`; if (kind === 'mp4') await v.page.route(/\.webm$/, (r) => r.fulfill({ status: 404, body: '' }));
    await v.button.click(); await v.says('Pause'); await v.button.click(); await v.page.evaluate(() => new Promise((ok) => { const f = document.querySelector('video.loop'); f.addEventListener('seeked', () => requestAnimationFrame(() => requestAnimationFrame(ok)), { once: true }); f.currentTime = 0.001; })); await v.page.waitForTimeout(150);
    const png = (await v.page.screenshot({ fullPage: true })).toString('base64'), used = await v.page.evaluate(() => document.querySelector('video.loop').currentSrc.split('.').at(-1)), blank = await v.context.newPage();
    const spots = await v.page.evaluate(() => { const b = document.querySelector('video.loop').getBoundingClientRect(), y = scrollY, own = getComputedStyle(document.querySelector('.scene-awake')).backgroundColor.match(/\d+/g).map(Number); return { own, at: [[.12, .07], [.3, .06], [.7, .06], [.93, .08], [.93, .3], [.5, .025]].map(([p, q]) => [Math.round(b.x + b.width * p), Math.round(b.y + y + b.height * q)]).filter(([x]) => x < innerWidth - 4) }; });
    const off = await blank.evaluate(async ([data, s]) => { const i = new Image(); i.src = `data:image/png;base64,${data}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return s.at.map(([p, q]) => { const d = x.getImageData(p, q, 6, 6).data; let most = 0; for (let n = 0; n < d.length; n += 4) for (let j = 0; j < 3; j++) most = Math.max(most, Math.abs(d[n + j] - s.own[j])); return most; }); }, [png, spots]);
    is(used === kind && spots.at.length >= 3 && Math.max(...off) <= 1, `${at}: the ground has the color of the page`, `${used} ${off.join()}`); await v.context.close();
  }
  { // The other tab, the other motion, the other look of the page
    const v = await open(DESK), { page, button } = v, start = async () => { await button.click(); await v.says('Pause'); await page.waitForTimeout(100); };
    await start(); await tab(page, true); await page.waitForTimeout(100); is(await v.rests() && (await v.now()).words === 'Continue', `${engine}: behind another tab it stands still`); await tab(page, false); is(await v.rests(), `${engine}: coming back starts nothing`); await button.click(); await v.says('Pause'); is((await v.now()).moves, `${engine}: it goes on when somebody asks`);
    await page.click('#unfold'); await page.waitForSelector('.scene canvas'); let n = await v.now(); is(!n.moves && !n.seen && n.words === LABEL, `${engine}: the unfolding takes over the picture`, JSON.stringify(n)); await start(); n = await v.now(); is(n.moves && !n.canvas && await page.innerText('#unfold') === `Watch ${site.mascot.name} unfold`, `${engine}: and the loop takes it back`, JSON.stringify(n));
    await page.emulateMedia({ colorScheme: 'dark' }); await v.says(LABEL); is(await v.still(), `${engine}: when the page turns dark, the still picture is back`); await start(); is(v.loops().some((u) => entry.large.dark.some((f) => u.endsWith(f))), `${engine}: and the next start takes the dark file`);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); await button.waitFor({ state: 'hidden' }); is(await v.still(), `${engine}: Reduce Motion ends it at once`); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' }); await button.waitFor({ state: 'visible' }); await page.waitForTimeout(300); is(await v.still() && !v.errors.length, `${engine}: without it the button is back, and nothing starts`, v.errors.join()); await v.context.close();
  }
  for (const [name, options, before] of [['Reduce Motion', { ...PHONE, reducedMotion: 'reduce' }], ['saving data', DESK, () => Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => ({ saveData: true, addEventListener() {} }) })], ['no scripts', { ...PHONE, javaScriptEnabled: false }]]) {
    const v = await open(options, { before }); is(!(await v.button.isVisible()) && !(await v.page.isVisible('video.loop')) && await v.page.isVisible('.scene-awake img') && !v.loops().length, `${engine}, ${name}: the still picture, no button, nothing loaded`); if (name !== 'saving data') is(await v.page.evaluate(() => { const [s, p] = ['.scene-awake', '.scene-awake img'].map((q) => document.querySelector(q).getBoundingClientRect().bottom); return Math.abs(s - p) < 1; }), `${engine}, ${name}: no empty strip below the picture`); await v.context.close();
  }
  { // Files that do not come, and a slow line
    const v = await open(DESK, { route: (r) => r.fulfill({ status: 404, body: '' }) }); await v.button.click(); await v.says('That didn’t load. Try again'); is(await v.still() && !v.errors.length, `${engine}, no file: the still picture, the button says so`, v.errors.join()); await v.page.unroute(FILES); await v.button.click(); await v.says('Pause'); is((await v.now()).moves, `${engine}, no file: the second try works`); await v.context.close();
    let go; const wait = new Promise((ok) => { go = ok; }), w = await open(DESK, { route: async (r) => { await wait; await r.continue().catch(() => {}); } }); await w.button.click(); await w.page.waitForTimeout(200); is(await w.button.innerText() === 'Loading…' && await w.page.isVisible('.scene-awake img'), `${engine}, slow line: the button says that it loads`, await w.button.innerText()); await w.button.click(); is(await w.button.innerText() === LABEL, `${engine}, slow line: pressing again calls it off`); go(); await w.page.waitForTimeout(600); is(await w.still() && await w.button.innerText() === LABEL && !w.errors.length, `${engine}, slow line: then it doesn't start late`, w.errors.join()); await w.context.close();
  }
  await browser.close();
}
server.close();
console.log(failed.length ? `${failed.length} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exitCode = failed.length ? 1 : 0;
