// Tries the places for film, sound and pictures in Google Chrome and WebKit, with the made-up files in test/media.
//   WEB_TOOLS=<folder with playwright and axe-core> node test/places.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { QUIET } from './engines.mjs';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { WEAK } from './seen.mjs';
import { root, stage } from '../tools/stage.mjs';

const req = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url);
const { chromium, webkit } = req('playwright'), axe = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8'), pictures = process.argv[2];
if (pictures) mkdirSync(pictures, { recursive: true });
const out = path.join(root, `build/fixture${process.env.ONLY ? `-${process.env.ONLY}` : ''}`); await stage({ out, media: path.join(root, 'test/media'), log: () => {} });
const { base: under, mascot: { shown: mascot, name } } = readSite(), server = await serve(out), base = `http://127.0.0.1:${server.address().port}${under}`; // The sound and the 3D figure belong to the mascot. Without him only the film and the pictures have a place.
// WebKit draws the icons of its own player from blob addresses that it makes itself. They are not requests.
const ours = (u) => u.startsWith(base) || u.startsWith(`blob:${new URL(base).origin}/`);
let passed = 0; const failed = [];
const is = (ok, name, extra = '') => { if (ok) passed++; else { failed.push(name); console.log(`  FAIL ${name} ${extra}`); } };
const DESK = { viewport: { width: 1440, height: 900 } }, PHONE = { viewport: { width: 375, height: 812 }, colorScheme: 'dark' };

for (const [engine, type, launch] of [['chromium', chromium, { channel: 'chrome', args: QUIET }], ['webkit', webkit, {}]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
  const browser = await type.launch(launch);
  const open = async (options, url = '', block) => {
    const context = await browser.newContext(options), page = await context.newPage(), errors = [], asked = []; await page.addInitScript(WEAK);
    page.on('request', (r) => asked.push(r.url())); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    if (block) await page.route(block, (r) => r.fulfill({ status: 404, body: '' }));
    await page.goto(base + url); return { page, context, errors, asked };
  };
  const clean = async (page, name) => { await page.evaluate(axe); const found = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((v) => `${v.id} ${v.nodes[0].target}`)); is(!found.length, `${name}: accessibility`, found.join()); };
  const film = (page) => page.evaluate(() => { const v = document.querySelector('.film video'); return v && { muted: v.muted, paused: v.paused, time: v.currentTime, words: v.textTracks[0]?.mode, cues: v.textTracks[0]?.cues?.length }; });
  const press = async (page, where) => { await page.focus(where); await page.keyboard.press('Enter'); };

  for (const [size, options] of [['desk', DESK], ['phone', PHONE]]) {
    const at = `${engine} ${size}`, { page, context, errors, asked } = await open(options); await page.waitForLoadState('networkidle');
    is(!asked.some((u) => /\.(mp4|m4a)$/.test(u)), `${at}: no film and no sound is loaded with the page`, asked.filter((u) => /media/.test(u)).join());
    const f = await film(page); is(f.muted && f.paused, `${at}: the film stands still and is silent`);
    is(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: nothing sticks out`);
    if (mascot) { await page.goto(`${base}robot/`); const over = await page.evaluate(() => { const b = document.querySelector('.play').getBoundingClientRect(); return [...document.querySelectorAll('.scene-awake .scene-text > *')].some((e) => { const t = e.getBoundingClientRect(); return t.right > b.left && t.left < b.right && t.bottom > b.top && t.top < b.bottom; }); }); is(!over, `${at}: the two buttons on the picture cover no text`); await clean(page, `${at}, his page`); await page.goto(base); }
    await clean(page, at);
    await page.evaluate(() => { document.querySelector('.film video').play(); }); await page.waitForFunction(() => document.querySelector('.film video').currentTime > 0.3);
    let now = await film(page); is(now.muted && !now.paused, `${at}: it plays without sound`); is(now.words === 'showing' && now.cues === 2, `${at}: with captions`, JSON.stringify(now));
    await press(page, '.film-sound'); await page.waitForTimeout(150); now = await film(page); is(!now.muted && await page.innerText('.film-sound') === 'Turn sound off', `${at}: the keyboard turns its sound on`);
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); now = await film(page); is(now.muted && await page.innerText('.film-sound') === 'Turn sound on', `${at}: and off again`);
    if (mascot) { // The sound of the unfolding
    await page.goto(`${base}robot/`); await page.waitForLoadState('networkidle'); asked.length = 0;
    const cue = () => page.evaluate(() => { const a = document.querySelector('.scene audio'); return { paused: a.paused, time: a.currentTime, ended: a.ended }; });
    const seen = page.locator('.scene-awake canvas:not(.alive)');
    await press(page, '#unfold'); await seen.waitFor(); const quiet = await cue(); is(quiet.paused && quiet.time === 0 && !asked.some((u) => u.endsWith('.m4a')), `${at}: the mascot unfolds without sound, and none is loaded`); await seen.waitFor({ state: 'detached' });
    await press(page, '#unfold-sound'); is(await page.innerText('#unfold-sound') === 'Turn sound off' && (await cue()).paused, `${at}: turning the sound on plays nothing yet`);
    await press(page, '#unfold'); await seen.waitFor(); await page.waitForTimeout(400); const loud = await cue(); is(!loud.paused && loud.time > 0, `${at}: now it is heard with the motion`, JSON.stringify(loud));
    await press(page, '#unfold-sound'); is((await cue()).paused && await page.innerText('#unfold-sound') === 'Turn sound on', `${at}: turning it off stops it at once`); await seen.waitFor({ state: 'detached' });
    await page.reload(); is(await page.innerText('#unfold-sound') === 'Turn sound on', `${at}: off again on the next visit`); }
    is(!errors.length && asked.every(ours), `${at}: no errors, nothing from elsewhere`, [...errors, ...asked.filter((u) => !ours(u))].join().slice(0, 300));
    if (pictures) { await page.screenshot({ path: path.join(pictures, `made-up-${engine}-${size}.png`), fullPage: true }); }
    await context.close();
  }
  { // Files that do not come
    const { page, context } = await open(DESK, '', /\.(mp4|m4a)$/); await page.focus('.film video'); await page.evaluate(() => { document.querySelector('.film video').play().catch(() => {}); }); await page.waitForSelector('.film-lost:not(:empty)');
    is(!(await page.locator('.film video').count()) && !(await page.locator('.film button').count()) && await page.isVisible('text=Colored bars and a moving square'), `${engine}: without the film its text stands there, and no dead controls`); await clean(page, `${engine} without the film`);
    if (mascot) { await page.goto(`${base}robot/`); await press(page, '#unfold-sound'); await page.waitForSelector('#unfold-sound', { state: 'hidden' }); is(await page.evaluate(() => document.activeElement.id) === 'unfold', `${engine}: a sound that does not come takes its button along, the focus stays near`);
    await press(page, '#unfold'); await page.waitForSelector('.scene canvas:not(.alive)'); await page.waitForSelector('.scene canvas:not(.alive)', { state: 'detached' }); is(await page.innerText('#unfold') === `Watch ${name} unfold`, `${engine}: the motion works without the sound`); } await context.close();
    const words = await open(DESK, '', /\.vtt$/); await words.page.evaluate(() => { document.querySelector('.film video').play(); }); await words.page.waitForFunction(() => document.querySelector('.film video').currentTime > 0.3); is(await words.page.isVisible('.film summary'), `${engine}: without the captions the film plays and the text is there`); await words.context.close();
  }
  { // Without scripts, and with Reduce Motion
    const { page, context } = await open({ ...DESK, javaScriptEnabled: false }); is(await page.isVisible('.film video') && !(await page.locator('main button:visible').count()), `${engine}: without scripts the film has the browser's controls and there are no dead buttons`);
    await page.click('.film summary'); is(await page.isVisible('text=Colored bars and a moving square'), `${engine}: and its text opens`); if (mascot) { await page.goto(`${base}robot/`); is(!(await page.locator('main button:visible').count()), `${engine}: nor on his page`); } await context.close();
    const calm = await open({ ...DESK, reducedMotion: 'reduce' }); is((await film(calm.page)).paused, `${engine}: with Reduce Motion the film waits`); if (mascot) { await calm.page.goto(`${base}robot/`); is(!(await calm.page.isVisible('#unfold-sound')), `${engine}: with Reduce Motion there is no sound button for a motion that is not there`); } await calm.context.close();
  }
  // Everything together: one pause, another tab, out of sight
  const count = () => { window.drawn = 0; for (const [kind, name] of [[CanvasRenderingContext2D, 'drawImage'], [WebGL2RenderingContext, 'drawElements']]) { const real = kind.prototype[name]; kind.prototype[name] = function (...a) { window.drawn++; return real.apply(this, a); }; } };
  const tab = (page, hidden) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  const all = (page) => page.evaluate(() => ({ drawn: window.drawn, sound: !document.querySelector('.scene audio').paused, words: document.querySelector('#unfold').textContent, canvas: document.querySelectorAll('.scene canvas:not(.alive)').length }));
  const start = async (page) => { await page.click('#unfold-sound'); await page.locator('#unfold').scrollIntoViewIfNeeded(); await page.click('#unfold'); await page.waitForSelector('.scene canvas:not(.alive)'); await page.waitForFunction(() => window.drawn > 3 && !document.querySelector('.scene audio').paused); };
  const rests = async (page) => { const a = await all(page); await page.waitForTimeout(500); const b = await all(page); return a.drawn === b.drawn && !b.sound && b.canvas === 1 && b.words === 'Continue' ? '' : JSON.stringify([a, b]); };
  if (mascot) { const context = await browser.newContext(DESK), page = await context.newPage(); await page.addInitScript(WEAK); await page.addInitScript(count); await page.goto(`${base}robot/`); const at = `${engine} together`;
    await start(page); is(await page.innerText('#unfold') === 'Pause', `${at}: while he moves the button says Pause`); await page.click('#unfold'); let wrong = await rests(page); is(!wrong, `${at}: one pause stops the motion and its sound`, wrong);
    await page.click('#unfold'); await page.waitForTimeout(150); const on = await all(page); is(on.sound && on.words === 'Pause', `${at}: and one press goes on with both`, JSON.stringify(on)); await page.waitForSelector('.scene canvas:not(.alive)', { state: 'detached' }); is(await page.innerText('#unfold') === `Watch ${name} unfold`, `${at}: it ends on the still picture`);
    await page.reload(); await start(page); await tab(page, true); await page.waitForTimeout(100); wrong = await rests(page); is(!wrong, `${at}: behind another tab nothing is drawn and nothing is heard`, wrong); await tab(page, false); await page.waitForTimeout(100); wrong = await rests(page); is(!wrong, `${at}: coming back starts nothing by itself`, wrong); await page.click('#unfold'); await page.waitForSelector('.scene canvas:not(.alive)', { state: 'detached' }); is(await page.innerText('#unfold') === `Watch ${name} unfold`, `${at}: it goes on when somebody asks`);
    await page.reload(); await start(page); await page.locator('footer').scrollIntoViewIfNeeded(); await page.waitForSelector('.scene canvas:not(.alive)', { state: 'detached', timeout: 900 }); await page.waitForTimeout(100); const away = await all(page); await page.waitForTimeout(300); is((await all(page)).drawn === away.drawn && !away.sound, `${at}: out of sight the drawing and its sound end`, JSON.stringify(away));
    await page.reload(); await start(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForSelector('.scene canvas:not(.alive)', { state: 'detached' }); const calm = await all(page); is(!calm.sound && !(await page.isVisible('#unfold')), `${at}: the simple view begins at once`, JSON.stringify(calm)); await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(200); const again = await all(page); is(await page.isVisible('#unfold') && !again.sound && !again.canvas, `${at}: and ends without starting anything`, JSON.stringify(again));
    await page.goto(`${base}tour/`); await page.locator('.pose button').first().evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().bottom + scrollY - innerHeight + 10, behavior: 'instant' })); await page.locator('.pose button').first().click(); await page.waitForSelector('.look canvas'); await page.waitForTimeout(900); is(await page.locator('.view.up input').first().inputValue() === '0', `${at}: he waits folded while his stage is out of sight`); await page.locator('.look').first().evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForFunction(() => window.drawn > 20 && Number(document.querySelector('.view.up input').value) > 5); await tab(page, true); const drawn = await page.evaluate(() => window.drawn); await page.waitForTimeout(400); is(await page.evaluate(() => window.drawn) === drawn, `${at}: the 3D figure stops behind another tab`); await tab(page, false); await page.waitForTimeout(200); is(await page.evaluate(() => window.drawn) === drawn && Number(await page.locator('.view input').first().inputValue()) < 100, `${at}: and stays where he was`); await page.locator('.view input').first().fill('100'); is(await page.evaluate(() => window.drawn) > drawn, `${at}: the slider goes on from there`); await context.close();
  }
  { const { page, context, errors, asked } = await open(DESK), at = `${engine} film alone`, now = () => page.evaluate(() => { const v = document.querySelector('.film video'); return { still: v.paused, at: v.currentTime }; }), play = async () => { await page.evaluate(() => { const v = document.querySelector('.film video'); v.loop = true; v.play(); }); await page.waitForFunction(() => document.querySelector('.film video').currentTime > 0.1); };
    if (!mascot) is(!(await page.locator('audio, .scene button, canvas').count()), `${at}: no button for a motion or a sound that is not there`); await play(); await tab(page, true); await page.waitForTimeout(100); const a = await now(); await tab(page, false); await page.waitForTimeout(300); const b = await now(); is(a.still && b.still && a.at === b.at, `${at}: it stops behind another tab and waits`, JSON.stringify([a, b]));
    await play(); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(150); is((await now()).still && !(await page.isVisible('.film video')) && await page.isVisible('.film-ask'), `${at}: the simple view begins at once`); await page.goto(`${base}tour/`); if (!mascot) is(!(await page.locator('.pose button, .look, canvas').count()) && await page.locator('.pose svg:visible').count() === 3, `${at}: the chapters of the tour have their signs`); is(!errors.length && (mascot || !asked.some((u) => /\.(?:m4a|glb)$/.test(u))), `${at}: no errors, and without him nothing of his is asked for`, errors.join()); await context.close(); }
  // The simple view: less motion or less data. Nothing large is loaded, and nothing is missing.
  for (const [name, options, prepare] of [['Reduce Motion', { reducedMotion: 'reduce' }], ['saving data', {}, () => Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => ({ saveData: true, addEventListener() {} }) })]]) for (const [size, basis] of [['desk', DESK], ['phone', PHONE]]) {
    const at = `${engine} ${size}, ${name}`, context = await browser.newContext({ ...basis, ...options }), page = await context.newPage(), asked = []; page.on('request', (r) => asked.push(r.url())); if (prepare) await page.addInitScript(prepare);
    await page.goto(base); await page.waitForLoadState('networkidle'); is(!(await page.locator('canvas').count()) && !(await page.isVisible('.film video')) && !(await page.isVisible('.film-sound')) && await page.isVisible('.world .part img'), `${at}: still pictures, no player`); await clean(page, at);
    await page.click('.film summary'); is(await page.isVisible('text=Colored bars and a moving square'), `${at}: the film as text`); await page.goto(`${base}tour/`);
    for (const n of [0, 1, 2]) { await page.locator('.guide a').nth(n).click(); await page.waitForTimeout(60); const p = await page.locator('.pose').nth(n).boundingBox(); is(p.y >= 0 && p.y + p.height <= page.viewportSize().height && await page.locator('.pose svg').nth(n).isVisible() && !(await page.locator('.pose button').nth(n).isVisible()), `${at}: chapter ${n + 1} with its drawing`, JSON.stringify(p)); }
    is(!asked.some((u) => /\.(mp4|m4a|glb)$|mascot-unfold-/.test(u)), `${at}: no film, no sound, no 3D model, no pictures of the motion`, asked.join());
    await page.goto(base); await page.focus('.film-ask'); await page.keyboard.press('Enter'); is(await page.isVisible('.film video') && (await film(page)).paused && await page.evaluate(() => document.activeElement.tagName) === 'VIDEO', `${at}: whoever wants the film can still have it, and it waits`); await context.close();
  }
  for (const colorScheme of ['light', 'dark']) { const { page, context, errors } = await open({ ...DESK, colorScheme }, 'tour/'); const shot = page.locator('.shot img'); await shot.scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector('.shot img').naturalWidth > 0); is((await shot.evaluate((e) => e.currentSrc)).endsWith(`shot-${colorScheme}.webp`) && await page.locator('.shot').count() === 1, `${engine} ${colorScheme}: one picture, the other places are empty`); is(!errors.length, `${engine} ${colorScheme}: tour without errors`, errors.join()); await context.close(); }
  if (mascot) { // The 3D figure at the chapters of the tour
    const slot = (n) => page.locator('.pose').nth(n), view = (n) => page.locator('.view').nth(n), state = () => page.evaluate(() => ({ at: location.hash, y: scrollY, canvas: document.querySelectorAll('.look canvas').length, drawings: [...document.querySelectorAll('.pose svg')].filter((e) => e.getBoundingClientRect().width > 0).length }));
    const drawn = () => page.evaluate(async () => { const c = document.querySelector('.look canvas'), r = document.querySelector('.view.up input'); r.dispatchEvent(new Event('input')); const p = document.createElement('canvas'); p.width = c.width; p.height = c.height; const x = p.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, p.width, p.height).data; let full = 0, pale = 0, top = 1e9; for (let i = 3; i < d.length; i += 4) { if (d[i] > 250) { full++; top = Math.min(top, Math.floor((i - 3) / 4 / p.width)); if (d[i - 3] > 200 && d[i - 1] > 90 && d[i - 1] < 200) pale++; } } return { full: full / (p.width * p.height), pale: pale / (p.width * p.height), top: top / p.height }; });
    const { page, context, errors, asked } = await open(DESK, 'tour/#approve-an-action-on-your-mac'); await page.waitForLoadState('networkidle'); const before = await state(), at = `${engine} 3D`;
    is(!asked.some((u) => u.endsWith('.glb')) && before.canvas === 0 && before.drawings === 3, `${at}: at first the drawings, no model is loaded`); await clean(page, at);
    const box = await slot(2).locator('button').boundingBox(); await slot(2).locator('button').focus(); await page.keyboard.press('Enter'); await page.waitForSelector('.look canvas'); await page.waitForFunction(() => document.querySelector('.view.up input')?.value === '100');
    const now = await state(), over = await slot(2).locator('button').boundingBox(); is(Math.abs(box.y - over.y) < 1 && Math.abs(box.x - over.x) < 1, `${at}: the button stays in its place`); is(now.at === before.at && now.y === before.y && now.canvas === 1 && now.drawings === 3 && await page.evaluate(() => document.activeElement.textContent) === 'Back to the drawing', `${at}: chapter, place and focus stay`, JSON.stringify([before, now]));
    const whole = await drawn(); is(whole.full > 0.2 && whole.pale > 0.005, `${at}: a figure with two pale fins`, JSON.stringify(whole));
    // Safari's Tab key leaves out sliders unless the owner of the Mac changed that.
    if (engine === 'webkit') await view(2).locator('input').first().focus(); else await page.keyboard.press('Tab'); await page.keyboard.press('Home'); const folded = await drawn(); is(await page.evaluate(() => document.activeElement.value) === '0' && folded.top > whole.top + 0.2, `${at}: the keyboard folds him up`, JSON.stringify(folded)); await clean(page, `${at} folded`);
    await slot(0).locator('button').click(); await page.waitForFunction(() => document.querySelector('.look canvas')?.closest('.view').previousElementSibling.dataset.fin === '0'); const other = await state(); is(other.canvas === 1 && other.drawings === 3 && asked.filter((u) => u.endsWith('.glb')).length === 1, `${at}: only one at a time, and the model is loaded once`);
    await slot(0).locator('button').click(); await page.waitForSelector('.look canvas', { state: 'detached' }); is((await state()).drawings === 3 && await slot(0).locator('button').innerText() === 'Show in 3D', `${at}: back to the drawing`);
    // The graphics chip takes the view away
    await slot(1).locator('button').click(); await page.waitForSelector('.look canvas'); await page.evaluate(() => { window.gone = document.querySelector('.look canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.gone.loseContext(); }); await page.waitForSelector('.look canvas', { state: 'detached' });
    is((await state()).drawings === 3 && await slot(1).locator('button').innerText() === 'The 3D view stopped. Show it again', `${at}: a lost view leaves the drawing`); await page.locator('.steps').nth(1).getByText('Next').click(); await page.waitForURL('**/tour/#approve-an-action-on-your-mac'); is(true, `${at}: and the way through the chapters`);
    await slot(1).locator('button').click(); await page.waitForSelector('.look canvas'); is((await drawn()).full > 0.05, `${at}: it can be shown again`);
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForSelector('.look canvas', { state: 'detached' }); is((await state()).drawings === 3 && !(await slot(1).locator('button').isVisible()), `${at}: Reduce Motion brings the drawing back at once`);
    is(!errors.length && asked.every(ours), `${at}: no errors, nothing from elsewhere`, errors.join()); await context.close();
    if (pictures) for (const [size, options] of [['desk', DESK], ['phone', PHONE]]) { const p = (await open(options, 'tour/')).page; await p.locator('.pose button').nth(1).click(); await p.waitForFunction(() => document.querySelector('.view.up input')?.value === '100'); await p.locator('.view').nth(1).screenshot({ path: path.join(pictures, `made-up-3d-${engine}-${size}.png`) }); await p.locator('.pose').nth(0).screenshot({ path: path.join(pictures, `made-up-3d-${engine}-${size}-drawing.png`) }); await p.context().close(); }
  }
  if (mascot) for (const [name, options, prepare] of [['Reduce Motion', { ...DESK, reducedMotion: 'reduce' }], ['no WebGL', DESK, () => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : real.call(this, kind, ...more); }; }], ['no scripts', { ...DESK, javaScriptEnabled: false }], ['no model', DESK]]) {
    const context = await browser.newContext(options), page = await context.newPage(), asked = []; await page.addInitScript(WEAK); page.on('request', (r) => asked.push(r.url())); if (prepare) await page.addInitScript(prepare); if (name === 'no model') await page.route(/\.glb$/, (r) => r.fulfill({ status: 404, body: '' }));
    await page.goto(`${base}tour/#find-a-passage-in-your-documents`); await page.waitForLoadState('networkidle'); const button = page.locator('.pose button').nth(1);
    if (name === 'no model') { await button.click(); await page.waitForSelector('text=Try again'); } else is(!(await button.isVisible()) && !asked.some((u) => u.endsWith('.glb')), `${engine}, ${name}: no button, no model`);
    is(await page.locator('.pose svg:visible').count() === 3 && !(await page.locator('.look canvas').count()) && page.url().endsWith('#find-a-passage-in-your-documents'), `${engine}, ${name}: the chapter with its drawing`);
    await page.locator('.steps').nth(1).getByText('Next').click(); await page.waitForURL('**/tour/#approve-an-action-on-your-mac'); is(await page.locator('.pose').nth(2).isVisible(), `${engine}, ${name}: the next chapter`); await context.close();
  }
  await browser.close();
}
server.close();
console.log(failed.length ? `${failed.length} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exitCode = failed.length ? 1 : 0;
