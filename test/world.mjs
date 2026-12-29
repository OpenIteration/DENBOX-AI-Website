// The 3D world of the home page, in Google Chrome and WebKit: the way there and back, the ten seconds without a hand on anything, the doors, the sound, and everything that has to work without it.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright> node test/world.mjs [build/site] [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { engines } from './engines.mjs';

const playwright = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url)('playwright');
const [folder = 'build/site', pictures] = process.argv.slice(2), site = readSite(), name = site.mascot.name; if (pictures) mkdirSync(pictures, { recursive: true });
if (!site.mascot.shown || !JSON.parse(readFileSync(new URL('../data/media.json', import.meta.url))).alive) { console.log('all 0 checks passed: without him nothing moves here'); process.exit(0); }
const server = await serve(folder), base = `http://127.0.0.1:${server.address().port}${site.base}`;
let passed = 0, failed = 0; const is = (ok, what, more = '') => { if (ok) passed++; else { failed++; console.log(`  FAIL ${what} ${more}`); } };
const DESK = { viewport: { width: 1440, height: 900 } }, WIDE = { viewport: { width: 1728, height: 817 } }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true }, SIDE = { viewport: { width: 844, height: 390 }, hasTouch: true };
/** The places where one looks for a while, with the share of the picture that has to change in one second by itself. */
const STAYS = [['the dome', 0], ['the crystal', 0.302], ['the rings', 0.555], ['the robot', 0.95]];

// PART=1 to 4 runs a quarter of it, so that the four can run beside each other.
const part = Number(process.env.PART ?? 0), mine = (n) => !part || part === n;
for (const [engine, type, launch] of engines(playwright)) {
  const browser = await type.launch(launch), shot = new Set();
  const open = async (options, { before, route, at = '' } = {}) => {
    const context = await browser.newContext(options), page = await context.newPage(), errors = [], asked = []; page.on('request', (r) => asked.push(r.url())); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GroupMarker/i.test(m.text()) && !(shot.has(page) && /^Refused to apply a stylesheet/.test(m.text()))) errors.push(m.text()); });
    if (before) await page.addInitScript(before); if (route) await page.route(...route); await page.goto(base + at); return { context, page, errors, asked };
  };
  // Playwright puts a style of its own into the page for a picture in WebKit. The page refuses it, as it should, and says so.
  const shoot = (page, more = {}) => { if (engine === 'webkit') shot.add(page); return page.screenshot({ caret: 'initial', ...more }); };
  const here = (page) => page.waitForSelector('canvas.world-view.here', { timeout: 20_000 });
  /** Scrolls to a place on the way, 0 to 1, and waits until the view has followed. */
  const to = async (page, p, wait = 2600) => { await page.evaluate((x) => { const w = document.getElementById('world'), s = document.getElementById('world-stage'); scrollTo({ top: w.offsetTop + x * (w.offsetHeight - s.offsetHeight), behavior: 'instant' }); }, p); await page.waitForTimeout(wait); };
  const shown = (page) => page.evaluate(() => [...document.querySelectorAll('.part.shown')].map((e) => e.id.slice(5)).join());
  /** How much two pictures of the canvas differ: the share of dots, in a small copy. */
  const differ = (page, a, b) => page.evaluate(async ([x, y]) => { const of = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = 240; c.height = 150; const p = c.getContext('2d', { willReadFrequently: true }); p.drawImage(i, 0, 0, 240, 150); return p.getImageData(0, 0, 240, 150).data; }; const [p, q] = [await of(x), await of(y)]; let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 5) n++; return n / (p.length / 4); }, [a, b]);
  // The page itself allows pictures only from its own website. So the comparison takes place in an empty one.
  const scale = await (await browser.newContext()).newPage(), change = (a, b) => differ(scale, a.toString('base64'), b.toString('base64'));
  const save = async (page, what) => { if (pictures) await shoot(page, { path: path.join(pictures, `${engine}-${what}.png`) }); };

  /** The lowest contrast of the white words that can be seen now against the picture behind them: 95 of 100 dots under each word are at least so dark. */
  const contrast = async (page) => {
    const boxes = await page.evaluate(() => {
      const list = [...document.querySelectorAll('.brand, .menu-button, .top nav a, .world-release p, .world-tools button, .world-down a, .part-words :is(h1, h2, p), .doors a, .his button')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })), g = document.createRange();
      const all = list.flatMap((e) => { g.selectNodeContents(e); return [...g.getClientRects()].filter((r) => r.width > 4 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth).map((r) => ({ what: e.textContent.trim().slice(0, 24), x: r.x, y: r.y, w: r.width, h: r.height })); }); /* The letters become invisible, the soft shadow around them stays. */ for (const e of list.flatMap((x) => [x, ...x.querySelectorAll('*')])) { e.style.setProperty('color', '#0000', 'important'); e.style.setProperty('text-decoration-color', '#0000', 'important'); } document.querySelectorAll('.brand img, .doors ul').forEach((e) => e.style.setProperty('visibility', e.matches('img') ? 'hidden' : 'visible', 'important')); return all; });
    await page.waitForTimeout(260); const png = (await shoot(page)).toString('base64'); await page.evaluate(() => { for (const e of document.querySelectorAll('[style]')) for (const n of ['visibility', 'color', 'text-decoration-color']) e.style.removeProperty(n); });
    return scale.evaluate(async ({ png, boxes, wide }) => { const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode(); const k = i.width / wide, c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const pen = c.getContext('2d', { willReadFrequently: true }); pen.drawImage(i, 0, 0); const line = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return boxes.map((b) => { const d = pen.getImageData(Math.round(b.x * k), Math.round(b.y * k), Math.max(1, Math.round(b.w * k)), Math.max(1, Math.round(b.h * k))).data, l = []; for (let n = 0; n < d.length; n += 4) l.push(0.2126 * line(d[n]) + 0.7152 * line(d[n + 1]) + 0.0722 * line(d[n + 2])); l.sort((p, q) => p - q); return [1.05 / (l[Math.floor(l.length * 0.95)] + 0.05), b.what]; }).sort((p, q) => p[0] - q[0]); }, { png, boxes, wide: page.viewportSize().width });
  };
  const reads = async (page, at) => { const [worst, ...more] = await contrast(page); if (process.env.TELL) console.log(`  ${at}: ${worst[0].toFixed(2)} "${worst[1]}"`); is(worst[0] >= 4.5, `${at}: white words are at least 4.5 to 1 against the picture`, [worst, ...more].slice(0, 5).map(([n, w]) => `${n.toFixed(2)} "${w}"`).join(', ')); };
  if (mine(3)) { // The small labels at the crystals travel with them, and on a phone they never lie on the name or on the words
    const { context, page } = await open(PHONE); await here(page); let seen = 0; const bad = [];
    for (let p = 0.27; p < 0.435; p += 0.01) {
      await to(page, p, 1100);
      const [n, hit] = await page.evaluate(() => { const tags = [...document.querySelectorAll('.world-tag')].filter((e) => +getComputedStyle(e).opacity > 0.05), fixed = [document.querySelector('.brand'), ...document.querySelectorAll('.part.shown .part-words > *')], over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; return [tags.length, tags.flatMap((t) => fixed.filter((f) => over(t.getBoundingClientRect(), f.getBoundingClientRect())).map((f) => `${t.textContent} / ${f.textContent.trim().slice(0, 20)}`))]; });
      seen += n; bad.push(...hit.map((h) => `${p.toFixed(2)} ${h}`));
    }
    is(seen >= 10, `${engine} phone: the labels of the crystals are there`, String(seen)); is(!bad.length, `${engine} phone: no label lies on the name or on the words`, bad.join(' | ')); await context.close();
  }
  if (mine(4)) for (const [size, options] of [['wide', WIDE], ['desk', DESK], ['phone', PHONE], ['phone turned', SIDE]].filter(([n]) => !process.env.SIZE || process.env.SIZE === n)) { // Words can be read everywhere on the way, also before the world is drawn
    const early = await open(options, { route: ['**/world/start.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const begin = () => new Promise(() => {}), scramble = () => {};' })] }); await early.page.waitForSelector('.moving'); await early.page.waitForTimeout(500); await reads(early.page, `${engine} ${size}, before the world is drawn`); await early.context.close();
    const { context, page } = await open(options); await here(page); await page.waitForTimeout(1200); for (const p of [0, 0.04, 0.09, 0.302, 0.335, 0.392, 0.415, 0.5, 0.555, 0.62, 0.87, 0.95, 1]) { await to(page, p, 2200); await reads(page, `${engine} ${size}, at ${p}`); }
    // He walks, jumps, dances and stretches behind the words: they stay readable through his whole round.
    await to(page, 0.95, 3000); for (let i = 1; i <= 11; i++) { await page.waitForTimeout(3700); await reads(page, `${engine} ${size}, his life ${i}`); } await context.close();
  }
  if (mine(1)) for (const [size, options] of [['wide', WIDE], ['desk', DESK], ['phone', PHONE], ['phone turned', SIDE]]) {
    const at = `${engine} ${size}`, { context, page, errors, asked } = await open(options); await here(page); await page.waitForTimeout(700);
    is(await shown(page) === 'mountains', `${at}: begins at the mountains`, await shown(page)); is(await page.evaluate(() => document.querySelectorAll('canvas').length) === 1, `${at}: one canvas`);
    const fits = () => page.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('.brand, .world-release p, .world-tools button, .part.shown .part-words > *, .part.shown button:not([hidden]), .part.shown .doors a')) { if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) bad.push(`${e.tagName} ${e.textContent.trim().slice(0, 24)} ${Math.round(r.left)} ${Math.round(r.top)} ${Math.round(r.right)} ${Math.round(r.bottom)}`); } return bad; });
    for (const [part, p] of [['mountains', 0], ['chat', 0.302], ['documents', 0.392], ['rings', 0.555], ['robot', 0.95]]) { await to(page, p); is(await shown(page) === part, `${at}: at ${p} the words of "${part}"`, await shown(page)); const bad = await fits(); is(!bad.length, `${at}, ${part}: words and buttons are inside the window`, bad.join(' | ')); await save(page, `${size.replace(' ', '-')}-${part}`); }
    // Back again, with a stop halfway
    await to(page, 0.78, 900); await to(page, 0.62, 900); await to(page, 0, 4200); is(await shown(page) === 'mountains' && await page.isVisible('.world-release'), `${at}: back at the mountains`, await shown(page));
    is(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: nothing sticks out`); is(!errors.length && asked.every((u) => u.startsWith(base)), `${at}: no error, nothing from elsewhere`, errors.join(' | ').slice(0, 300)); await context.close();
  }
  if (mine(2)) { // Hands down: the picture goes on by itself, everywhere on the way. And with the page scrolled away, or behind another tab, nothing is drawn.
    const { context, page, errors } = await open(DESK, { before: () => { window.drawn = 0; const real = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { window.drawn++; return real.apply(this, a); }; } }); await here(page); const canvas = page.locator('.world-view');
    for (const [what, p] of STAYS) { await to(page, p, 3600); const seen = []; for (let i = 0; i < 4; i++) { seen.push(await shoot(page)); await page.waitForTimeout(1100); } const steps = [await change(seen[0], seen[1]), await change(seen[1], seen[2]), await change(seen[2], seen[3])]; is(steps.every((n) => n > 0.004), `${engine}: at ${what} something moves without a hand`, steps.map((n) => n.toFixed(4)).join()); }
    const count = async () => { const a = await page.evaluate(() => window.drawn); await page.waitForTimeout(400); return await page.evaluate(() => window.drawn) - a; };
    is(await count() > 5, `${engine}: it is drawn while it is in view`); await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(400); is(await count() === 0, `${engine}: out of sight nothing is drawn`); await to(page, 0.95, 700); is(await count() > 5 && await canvas.isVisible(), `${engine}: and back in view it goes on`); is(!errors.length, `${engine}: ten seconds without an error`, errors.join().slice(0, 200)); await context.close();
  }
  if (mine(3)) { // A fling through everything and back, a new size of the window in between
    const { context, page, errors } = await open(DESK); await here(page); await to(page, 1, 200); await to(page, 0.4, 200); await page.setViewportSize({ width: 820, height: 1180 }); await to(page, 0.95, 3600); is(await shown(page) === 'robot', `${engine}: a fling and a new size end at the robot`, await shown(page));
    const same = await page.evaluate(() => { const c = document.querySelector('.world-view'), r = c.getBoundingClientRect(); return Math.abs(c.width / c.height - r.width / r.height) < 0.02 && Math.round(r.width) === innerWidth; }); is(same, `${engine}: the picture has the shape of the window`); is(!errors.length, `${engine}: a fling without an error`, errors.join().slice(0, 200)); await context.close();
  }
  if (mine(2)) { // Nothing that can be pressed lies on something else that can, at any width of the window
    const { context, page } = await open(DESK); await here(page); await to(page, 0.95, 3000);
    for (const [width, height] of [[1600, 900], [1366, 768], [1312, 820], [1313, 820], [1200, 760], [1024, 768], [900, 700], [768, 1024], [767, 1000], [600, 900], [390, 844], [320, 640], [844, 390], [932, 430]]) {
      await page.setViewportSize({ width, height }); await to(page, 0.95, 900);
      const hits = await page.evaluate(() => { const g = document.createRange(), list = [...document.querySelectorAll('.brand, .menu-button, .top nav a, .world-tools button, .part.shown :is(.part-words > *, .doors a, .his button)')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((e) => { g.selectNodeContents(e); return [e.textContent.trim().slice(0, 20), g.getBoundingClientRect()]; }).filter(([, b]) => b.width && b.bottom > 0), bad = []; list.forEach(([a, x], i) => list.slice(i + 1).forEach(([b, y]) => { if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) bad.push(`${a} / ${b}`); })); return bad; });
      is(!hits.length, `${engine} ${width} x ${height}: nothing lies on anything else`, hits.join(' | '));
    }
    await context.close();
  }
  if (mine(3)) { // The doors: arrows, keys, a swipe, and the one in the middle opens. The word itself is read, not the letters that tumble over it
    const { context, page, errors } = await open(DESK); await here(page); await to(page, 0.95, 3000); const middle = () => page.evaluate(() => [...document.querySelector('.doors li[data-at="0"] a').childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(''));
    is(await middle() === 'Downloads', `${engine}: Downloads stands in the middle`, await middle()); await page.click('.turn-on'); is(await middle() === 'Help', `${engine}: the right arrow`); await page.click('.turn-back'); await page.click('.turn-back'); is(await middle() === 'Models', `${engine}: the left arrow`);
    await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('ArrowRight'); is(await middle() === 'Downloads', `${engine}: the arrow keys`); await page.waitForTimeout(900);
    const says = (text) => page.waitForFunction((x) => document.getElementById('wake').textContent === x, text, { timeout: 15_000 }).then(() => true, () => false);
    is(await says(`Let ${name} rest`), `${engine}: he wakes by himself`); await page.click('#wake'); is(await says(`Wake ${name}`), `${engine}: he rests when he is told to`); await page.waitForTimeout(1500); is(await page.innerText('#wake') === `Wake ${name}`, `${engine}: and stays a box`); await page.click('#wake'); is(await says(`Let ${name} rest`), `${engine}: he wakes again`); await page.click('#spread'); await page.waitForTimeout(1200);
    await page.locator('.doors li[data-at="1"] a').click(); is(await middle() === 'Help' && page.url() === base, `${engine}: a press at the side turns first`, page.url()); await page.waitForTimeout(900); await page.locator('.doors li[data-at="0"] a').click(); await page.waitForURL('**/help/'); is(page.url() === `${base}help/`, `${engine}: the one in the middle opens`);
    await page.goBack(); await here(page); await page.locator('.part-last.shown .doors a').first().waitFor(); is(!errors.length, `${engine}: the doors without an error`, errors.join().slice(0, 200)); await page.focus('.doors li a >> nth=0'); await page.keyboard.press('Enter'); await page.waitForURL('**/models/'); is(true, `${engine}: Return opens a door`); await context.close();
  }
  if (mine(3) && engine !== 'webkit') { // A swipe. Playwright sends real touches only to Chrome.
    const { context, page } = await open(PHONE); await here(page); await to(page, 0.95, 3000); const middle = () => page.evaluate(() => [...document.querySelector('.doors li[data-at="0"] a').childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('')), cdp = await context.newCDPSession(page), touch = (t, x) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: x === undefined ? [] : [{ x, y: 460 }] });
    await touch('touchStart', 300); for (const x of [260, 200, 130]) await touch('touchMove', x); await touch('touchEnd'); await page.waitForTimeout(900); is(await middle() === 'Help', `${engine}: a swipe to the left turns to the next`, await middle()); await context.close();
  }
  if (mine(3)) { // The sound: on without a word, heard with the first press at the latest, off with its button, and that is kept
    const { context, page, errors } = await open(DESK, { before: () => { window.heard = []; const Real = window.AudioContext; if (Real) window.AudioContext = class extends Real { constructor(...a) { super(...a); window.heard.push(this); } }; } }); await here(page); const sound = page.locator('#world-sound'), runs = () => page.evaluate(() => window.heard.filter((a) => a.state === 'running').length), kept = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
const says = async (on) => await sound.innerText() === `Sound: ${on ? 'On' : 'Off'}` && await sound.getAttribute('aria-pressed') === String(on);
    is(await says(true) && await kept() === '[]', `${engine}: on by itself, nothing is kept`, await sound.innerText()); await page.mouse.click(720, 300); await page.waitForTimeout(600); is(await runs() === 1 && await says(true) && await kept() === '[]', `${engine}: heard with the first press`, `${await runs()} ${await sound.innerText()}`);
    await page.mouse.click(720, 300); await page.waitForTimeout(300); is(await runs() === 1 && await page.evaluate(() => window.heard.length) === 1, `${engine}: once, not twice`);
    await sound.click(); await page.waitForTimeout(900); is(await says(false) && await runs() === 0 && await kept() === '[["denbox-sound","off"]]', `${engine}: its button turns it off, and that is all that is kept`, `${await runs()} ${await kept()}`); await page.mouse.click(720, 300); await page.waitForTimeout(400); is(await says(false) && await runs() === 0, `${engine}: another press leaves it off`);
    await page.reload(); await here(page); await page.mouse.click(720, 300); await page.waitForTimeout(600); is(await runs() === 0 && await says(false), `${engine}: off at the next visit too`, await sound.innerText()); await sound.click(); await page.waitForTimeout(600); is(await runs() === 1 && await says(true) && await kept() === '[["denbox-sound","on"]]', `${engine}: and on again`, await kept());
    await page.evaluate(() => localStorage.clear()); await page.reload(); await here(page); await sound.click(); await page.waitForTimeout(900); is(await says(false) && await runs() === 0, `${engine}: turned off before the first press, it is never heard`, `${await runs()} ${await sound.innerText()}`);
    await page.evaluate(() => localStorage.clear()); await page.reload(); await here(page); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(600); is(await runs() === 1, `${engine}: a key does it as well`); is(!errors.length, `${engine}: the sound without an error`, errors.join().slice(0, 200)); await context.close();
  }
  if (mine(2)) { // Still pictures only, and back
    const { context, page } = await open(DESK); await here(page); await to(page, 0.555, 2800); await page.click('#world-still'); is(!(await page.locator('canvas').count()) && await page.isVisible('#part-rings img') && page.url().endsWith('?still') && await page.innerText('#world-still') === 'Allow movement', `${engine}: still pictures only`, page.url());
    const near = await page.evaluate(() => Math.abs(document.getElementById('part-rings').getBoundingClientRect().top)); is(near < 120, `${engine}: at the same part of the way`, `${near}`); await page.click('#world-still'); await here(page); is(page.url() === base, `${engine}: and movement again`, page.url()); await context.close();
  }
  if (mine(2)) { // An address leads to its part, also on a page that is open already
    const { context, page } = await open(DESK, { at: '#local-chat' }); await here(page); await page.waitForTimeout(1800); is(await shown(page) === 'chat', `${engine}: an address leads to its part`, await shown(page)); await page.evaluate(() => { location.hash = '#you-decide-what-leaves'; }); await page.waitForTimeout(3200); is(await shown(page) === 'rings', `${engine}: also later`, await shown(page)); await context.close();
  }
  // Without it: less motion, no scripts, no 3D, parts that do not come. Every word, every picture and the way to the download are there.
  if (mine(2)) for (const [what, options, more] of [['Reduce Motion', { reducedMotion: 'reduce' }, {}], ['no scripts', { javaScriptEnabled: false }, {}], ['no WebGL', {}, { before: () => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : real.call(this, kind, ...a); }; } }], ['a part does not come', {}, { route: ['**/world/rings.mjs', (r) => r.fulfill({ status: 404, body: '' })] }]]) for (const [size, basis] of [['desk', DESK], ['phone', PHONE]]) {
    const at = `${engine} ${size}, ${what}`, { context, page } = await open({ ...basis, ...options }, more); await page.waitForTimeout(1200); is(!(await page.locator('canvas').count()) && await page.locator('.world .part img').count() === 5, `${at}: the five still pictures`);
    is(await page.locator('.world .part-words:visible').count() === 5 && await page.locator('.world h1, .world h2').count() === 5, `${at}: all the words`); for (const i of [0, 1, 2, 3, 4]) { const img = page.locator('.world .part img').nth(i); await img.scrollIntoViewIfNeeded(); const there = options.javaScriptEnabled === false ? true : await img.evaluate(async (e) => { await e.decode().catch(() => {}); return e.naturalWidth > 0; }); is(there, `${at}: picture ${i + 1} is there`); }
    is(await page.locator('.world button:visible').count() === 0, `${at}: no button without a use`, (await page.locator('.world button:visible').allInnerTexts()).join()); if (size === 'phone' && pictures) await page.screenshot({ path: path.join(pictures, `${engine}-${what.replaceAll(' ', '-')}.png`), fullPage: true });
    await page.click('.world-release a'); await page.waitForURL('**/downloads/'); is(true, `${at}: one press to the downloads`); await context.close();
  }
  if (mine(3)) { // The graphics chip takes it away: still pictures, then it comes back by itself
    const { context, page } = await open(DESK); await here(page); await page.evaluate(() => document.querySelector('.world-view').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await page.waitForFunction(() => !document.querySelector('canvas')); is(await page.isVisible('#part-mountains img'), `${engine}: a lost view leaves the still picture`); await here(page); is(true, `${engine}: and it comes back`); await context.close();
  }
  await browser.close();
}
server.close(); server.closeAllConnections(); console.log(failed ? `${failed} failed, ${passed} passed` : `all ${passed} checks passed`); process.exit(failed ? 1 : 0);
