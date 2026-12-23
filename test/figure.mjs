// The real 3D model of the mascot on the tour, in Google Chrome and WebKit: what loads and when, the slider, the keyboard, and everything that can go wrong.
// test/places.mjs tries the same place with a made-up model. This one uses the file that is published.
//   WEB_TOOLS=<folder with playwright and axe-core> node test/figure.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { inputs, root, stage } from '../tools/stage.mjs';

const req = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url), pictures = process.argv[2], site = readSite(), { media } = inputs();
if (!site.mascot.shown || !media.figure) { console.log('all 0 checks passed: this version has no 3D figure'); process.exit(0); }
const { chromium, webkit } = req('playwright'), axe = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8'); if (pictures) mkdirSync(pictures, { recursive: true });
const out = path.join(root, 'build/figure'); await stage({ out, log: () => {} });
const model = readFileSync(path.join(root, 'assets/media', media.figure.file)), server = await serve(out), base = `http://127.0.0.1:${server.address().port}${site.base}`, PLACE = 'tour/#find-a-passage-in-your-documents';
let passed = 0; const failed = [], is = (ok, name, extra = '') => { if (ok) passed++; else { failed.push(name); console.log(`  FAIL ${name} ${extra}`); } };
const DESK = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true };

for (const [engine, type, launch] of [['chromium', chromium, { channel: 'chrome' }], ['webkit', webkit, {}]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
  const browser = await type.launch(launch);
  const open = async (options, { before, route } = {}) => {
    const context = await browser.newContext(options), page = await context.newPage(), errors = [], asked = [];
    page.on('request', (r) => asked.push(r.url())); page.on('pageerror', (e) => errors.push(e.message)); if (before) await page.addInitScript(before); if (route) await page.route(/\.glb$/, route);
    await page.goto(base + PLACE); await page.waitForLoadState('networkidle');
    const slot = page.locator('.pose').nth(1);
    return { context, page, errors, slot, button: slot.locator('button'), range: slot.locator('input'), models: () => asked.filter((u) => u.endsWith('.glb')).length, foreign: () => asked.filter((u) => !u.startsWith(base)),
      drawing: async () => await page.locator('.pose svg:visible').count() === 3 && !(await page.locator('canvas').count()) && page.url().endsWith('#find-a-passage-in-your-documents'),
      still: () => page.waitForFunction(() => document.querySelector('.turn label:not([hidden]) input')?.value === '100') };
  };
  /** The picture as numbers: how much is painted, its upper edge, and all of it under a number, to compare. The slider asks for it anew, because a drawn picture is not kept. */
  const seen = (page) => page.evaluate(() => {
    const c = document.querySelector('.pose canvas'), r = document.querySelector('.turn label:not([hidden]) input'); r.dispatchEvent(new Event('input'));
    const p = document.createElement('canvas'); p.width = c.width; p.height = c.height; const x = p.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, p.width, p.height).data;
    let full = 0, pale = 0, top = p.height; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) full++; else if (d[i + 3] > 30 && d[i + 3] < 90) pale++; if (d[i + 3] > 30 && top === p.height) top = Math.floor(i / 4 / p.width); }
    window.kept ??= []; return { sum: window.kept.push(d) - 1, full: full / (p.width * p.height), pale: pale / (p.width * p.height), top: top / p.height, at: Number(r.value) };
  });
  /** WebKit rounds a few points at the edges differently when it reads a picture twice (38 of 200,000 values, by 5 of 255). More than that is another picture. */
  const same = (page, a, b) => page.evaluate(([x, y]) => { const p = window.kept[x.sum], q = window.kept[y.sum]; let few = 0, far = 0; for (let i = 0; i < p.length; i++) { const e = Math.abs(p[i] - q[i]); if (e) few++; if (e > 8) far++; } return p.length === q.length && !far && few < p.length / 1000; }, [a, b]);
  const shot = async (v, name) => { if (pictures) await v.slot.screenshot({ path: path.join(pictures, `${engine}-${name}.png`) }); };

  { // Nothing before the button, then the way by keyboard, and the slider there and back.
    const v = await open(DESK), { page, button, range, slot } = v, at = `${engine}`;
    for (let y = 0; y < 8000; y += 700) { await page.mouse.wheel(0, 700); await page.waitForTimeout(40); } await slot.scrollIntoViewIfNeeded(); await button.hover(); await button.focus(); await page.waitForTimeout(600);
    is(v.models() === 0 && await v.drawing(), `${at}: scrolling, pointing and focus load nothing`); await shot(v, 'desk-light-drawing');
    const place = await slot.locator('svg').boundingBox(), y = await page.evaluate(() => scrollY); await page.keyboard.press('Enter'); await v.still();
    const now = await slot.locator('canvas').boundingBox(); is(['x', 'y', 'width', 'height'].every((k) => Math.abs(place[k] - now[k]) < 1) && await page.evaluate(() => scrollY) === y, `${at}: in the exact place of the drawing, nothing moves`, JSON.stringify([place, now]));
    is(v.models() === 1 && await page.evaluate(() => document.activeElement.textContent) === 'Back to the drawing', `${at}: loaded once, the focus stays on the button`);
    const whole = await seen(page); is(whole.full > 0.15 && whole.pale > 0.005 && whole.top > 0, `${at}: complete, two pale fins, not cut off at the top`, JSON.stringify(whole)); await shot(v, 'desk-light-unfolded');
    // Safari's Tab key leaves out sliders unless the owner of the Mac changed that.
    if (engine === 'webkit') await range.focus(); else await page.keyboard.press('Tab'); is(await range.evaluate((e) => e === document.activeElement && e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none' && parseFloat(getComputedStyle(e).outlineWidth) >= 2), `${at}: the slider comes next and shows its focus`); await shot(v, 'desk-light-focus');
    const down = [whole]; for (let i = 0; i < 100; i++) { await page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowDown'); if (i % 10 === 9) down.push(await seen(page)); }
    const up = [down.at(-1)]; for (let i = 0; i < 100; i++) { await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowUp'); if (i % 10 === 9) up.push(await seen(page)); }
    is(down.map((s) => s.at).join() === '100,90,80,70,60,50,40,30,20,10,0' && up.map((s) => s.at).join() === '0,10,20,30,40,50,60,70,80,90,100', `${at}: the arrow keys go all the way, both ways`, down.map((s) => s.at).join());
    up.reverse(); const pairs = []; for (let i = 0; i < 11; i++) pairs.push(await same(page, up[i], down[i]) && (!i || !(await same(page, down[i], down[i - 1])))); is(pairs.every(Boolean), `${at}: the same eleven pictures there and back, each another one`, pairs.join()); is(down.at(-1).top > whole.top + 0.15, `${at}: folded, he is lower`, JSON.stringify(down.at(-1)));
    await page.keyboard.press('Home'); is(await same(page, await seen(page), down.at(-1)), `${at}: Home folds him`); await page.evaluate(axe); const found = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((x) => x.id)); is(!found.length, `${at}: accessibility`, found.join()); await shot(v, 'desk-light-folded');
    await page.keyboard.press('End'); is(await same(page, await seen(page), whole), `${at}: End unfolds him`);
    const b = await range.boundingBox(), mid = b.y + b.height / 2; await page.mouse.move(b.x + b.width - 8, mid); await page.mouse.down(); await page.mouse.move(b.x + 2, mid, { steps: 12 }); const left = await seen(page); await page.mouse.move(b.x + b.width - 2, mid, { steps: 12 }); const right = await seen(page); await page.mouse.up(); is(await same(page, left, down.at(-1)) && await same(page, right, whole), `${at}: dragging folds and unfolds`, `${left.at} ${right.at}`);
    await range.focus(); await page.evaluate(() => [...document.querySelectorAll('.turn button')].find((e) => e.textContent.startsWith('Back')).click()); is(await v.drawing() && await page.evaluate(() => document.activeElement.textContent) === 'Show in 3D', `${at}: back to the drawing, the focus goes to the button`);
    is(!v.errors.length && !v.foreign().length && v.models() === 1, `${at}: no errors, nothing from elsewhere, one download`, v.errors.join()); await v.context.close();
  }
  for (const [name, options] of [['desk-dark', { ...DESK, colorScheme: 'dark' }], ['phone-light', PHONE], ['phone-dark', { ...PHONE, colorScheme: 'dark' }]]) {
    const v = await open(options); await v.slot.scrollIntoViewIfNeeded(); await (options.hasTouch ? v.button.tap() : v.button.click()); await v.still(); const s = await seen(v.page), b = await v.range.boundingBox();
    is(s.full > 0.15 && s.pale > 0.005 && s.top > 0, `${engine} ${name}: complete`, JSON.stringify(s)); is(b.height >= 44 && b.x >= 0 && b.x + b.width <= options.viewport.width && await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${engine} ${name}: the slider fits and is large enough`, JSON.stringify(b));
    await shot(v, `${name}-unfolded`); await v.range.focus(); await v.page.keyboard.press('Home'); is((await seen(v.page)).at === 0, `${engine} ${name}: folds`); await shot(v, `${name}-folded`); is(!v.errors.length, `${engine} ${name}: no errors`, v.errors.join()); await v.context.close();
  }
  { // Reduce Motion from the start, and while he unfolds
    const a = await open({ ...DESK, reducedMotion: 'reduce' }); is(await a.drawing() && !(await a.button.isVisible()) && a.models() === 0, `${engine}, Reduce Motion: the drawing, no button, no model`); await a.context.close();
    const v = await open(DESK); await v.button.click(); await v.page.waitForSelector('.pose canvas'); await v.page.emulateMedia({ reducedMotion: 'reduce' }); await v.page.waitForSelector('.pose canvas', { state: 'detached' }); is(await v.drawing() && !(await v.button.isVisible()) && !(await v.range.isVisible()), `${engine}, Reduce Motion while he unfolds: the drawing at once`);
    await v.page.emulateMedia({ reducedMotion: 'no-preference' }); await v.button.waitFor({ state: 'visible' }); await v.page.waitForTimeout(300); is(await v.drawing(), `${engine}: without it the button is back, and nothing starts`); await v.context.close();
  }
  { // Only the old WebGL
    const v = await open(DESK, { before: () => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return kind === 'webgl2' ? null : real.call(this, kind, ...more); }; } });
    is(await v.drawing() && !(await v.button.isVisible()) && v.models() === 0 && !v.errors.length, `${engine}, no WebGL 2: the drawing, no button, no model`); await v.page.locator('.steps').nth(1).getByText('Next').click(); await v.page.waitForURL('**/tour/#approve-an-action-on-your-mac'); is(true, `${engine}, no WebGL 2: the way through the chapters`); await v.context.close();
  }
  for (const [name, route] of [['the file is missing', (r) => r.fulfill({ status: 404, body: '' })], ['the line breaks', (r) => r.abort()], ['half of the file', (r) => r.fulfill({ status: 200, body: model.subarray(0, 300_000) })], ['a page in place of the file', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><p>Sign in to this network</p>' })]]) {
    const v = await open(DESK, { route }); await v.button.click(); await v.page.waitForFunction(() => /Try again/.test(document.querySelectorAll('.turn button')[1].textContent)); is(await v.drawing() && !(await v.range.isVisible()) && !v.errors.length, `${engine}, ${name}: the drawing stays, the button says so`, v.errors.join());
    await v.page.unroute(/\.glb$/); await v.button.click(); await v.still(); is((await seen(v.page)).full > 0.15, `${engine}, ${name}: the second try works`); await v.context.close();
  }
  { // A slow line: the button says what happens, and pressing it again does not ask twice
    let go; const wait = new Promise((ok) => { go = ok; }), v = await open(DESK, { route: async (r) => { await wait; await r.continue(); } }); const wide = (await v.button.boundingBox()).width; await v.button.click(); await v.page.waitForTimeout(200);
    is(await v.button.innerText() === 'Loading…' && await v.drawing() && (await v.button.boundingBox()).width >= wide - 1, `${engine}, slow line: the button says that it loads`, await v.button.innerText()); await v.button.click(); go(); await v.still(); is(v.models() === 1 && await v.button.innerText() === 'Back to the drawing', `${engine}, slow line: asked once`); await v.context.close();
    let on; const held = new Promise((ok) => { on = ok; }), w = await open(DESK, { route: async (r) => { await held; await r.continue(); } }); await w.button.click(); await w.page.emulateMedia({ reducedMotion: 'reduce' }); on(); await w.page.waitForTimeout(500); await w.page.emulateMedia({ reducedMotion: 'no-preference' }); await w.button.waitFor({ state: 'visible' }); is(await w.drawing() && await w.button.innerText() === 'Show in 3D', `${engine}, Reduce Motion while it loads: the drawing, and the button as before`, await w.button.innerText()); await w.context.close();
  }
  { // The graphics chip takes the view away: while he unfolds, and while he stands
    const v = await open(DESK), lose = () => v.page.evaluate(() => { document.querySelector('.pose canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
    await v.button.click(); await v.page.waitForSelector('.pose canvas'); await lose(); await v.page.waitForSelector('.pose canvas', { state: 'detached' }); is(await v.drawing() && await v.button.innerText() === 'The 3D view stopped. Show it again', `${engine}: a view lost while he unfolds leaves the drawing`);
    await v.button.click(); await v.still(); is((await seen(v.page)).full > 0.15, `${engine}: it can be shown again`); await v.range.focus(); await lose(); await v.page.waitForSelector('.pose canvas', { state: 'detached' }); is(await v.drawing() && await v.page.evaluate(() => document.activeElement.tagName) === 'BUTTON' && !v.errors.length && v.models() === 1, `${engine}: lost while he stands: the drawing, the focus on the button, no second download`, v.errors.join()); await v.context.close();
  }
  { // Time to the first picture. The clock runs in the page, from the press to the picture that takes the place of the drawing.
    const time = async (slow) => { const all = []; for (let i = 0; i < 5; i++) {
      const v = await open(PHONE); if (slow) { const c = await v.context.newCDPSession(v.page); await c.send('Network.enable'); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 562.5, downloadThroughput: 1474.56 * 128, uploadThroughput: 675 * 128 }); }
      all.push(await v.page.evaluate(() => new Promise((ok) => { const b = document.querySelectorAll('.turn button')[1]; let from; new MutationObserver((_, o) => { if (document.querySelector('.pose canvas')) { o.disconnect(); requestAnimationFrame(() => ok(performance.now() - from)); } }).observe(document.querySelector('main'), { childList: true, subtree: true }); from = performance.now(); b.click(); }))); await v.context.close(); } return Math.round(all.sort((a, b) => a - b)[2]); };
    const quick = await time(false); console.log(`  ${engine}: first picture after ${quick} ms from this computer`); is(quick < 1000, `${engine}: the first picture within a second`, quick); if (engine === 'chromium') { const slow = await time(true); console.log(`  ${engine}: first picture after ${slow} ms with a slow 4G line and a quarter of the processor`); is(slow < 6000, `${engine}, slow phone: the first picture within six seconds`, slow); }
  }
  if (engine === 'chromium') { // Memory: what the figure takes, and that coming and going does not add to it
    const v = await open(DESK), c = await v.context.newCDPSession(v.page); await c.send('HeapProfiler.enable'); const used = async () => { await c.send('HeapProfiler.collectGarbage'); await v.page.waitForTimeout(100); await c.send('HeapProfiler.collectGarbage'); const m = await c.send('Runtime.getHeapUsage'); return (m.usedSize + (m.embedderHeapUsedSize ?? 0) + (m.backingStorageSize ?? 0)) / 1e6; };
    const before = await used(); await v.button.click(); await v.still(); const first = await used(); for (let i = 0; i < 20; i++) { await v.button.click(); await v.button.click(); await v.page.waitForTimeout(60); } await v.still(); const last = await used();
    console.log(`  ${engine}: memory of the page ${before.toFixed(1)} MB before, ${first.toFixed(1)} MB with the figure, ${last.toFixed(1)} MB after 20 times`); is(first - before < 12, `${engine}: the figure takes less than 12 MB`, first - before); is(last - first < 1, `${engine}: coming and going adds nothing`, last - first); await v.context.close();
  }
  await browser.close();
}
server.close();
console.log(failed.length ? `${failed.length} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exitCode = failed.length ? 1 : 0;
