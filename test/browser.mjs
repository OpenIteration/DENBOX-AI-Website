// Looks at every page of a staged site in Chromium (Google Chrome) and WebKit.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright and axe-core> node test/browser.mjs [build/site] [folder for pictures]
// These tools are only for checking; nothing of them is part of the website.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { serve } from '../tools/preview.mjs';

const req = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url);
const { chromium, webkit } = req('playwright');
const axe = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8');
const site = JSON.parse(readFileSync(new URL('../data/site.json', import.meta.url)));
const folder = process.argv[2] ?? 'build/site', pictures = process.argv[3];
if (pictures) mkdirSync(pictures, { recursive: true });
const server = await serve(folder), base = `http://127.0.0.1:${server.address().port}${site.base}`;
const pages = [...site.pages.map((p) => [p.id, p.path]), ['missing', 'help/no/such/page/']];
const SIZES = [[390, 844], [820, 1180], [1440, 900], [1920, 1080]];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

let passed = 0; const failed = [];
const is = (ok, name, extra = '') => { if (ok) passed++; else { failed.push(name); console.log(`  FAIL ${name} ${extra}`); } };
const engines = [['chromium', chromium, { channel: 'chrome' }], ['webkit', webkit, {}]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n);

for (const [engine, type, launch] of engines) {
  const browser = await type.launch(launch);
  const open = async (options, url, name) => {
    const context = await browser.newContext(options), errors = [];
    const page = await context.newPage();
    page.on('request', (r) => { if (!r.url().startsWith(base)) errors.push(`outside request ${r.url()}`); });
    page.on('response', (r) => { if (r.status() >= 400 && !(name === 'missing' && r.url() === base + url)) errors.push(`${r.status()} ${r.url()}`); });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !(name === 'missing' && /404/.test(m.text()))) errors.push(m.text()); });
    await page.goto(base + url);
    return { page, context, errors };
  };
  for (const [width, height] of SIZES) for (const colorScheme of ['light', 'dark']) {
    await Promise.all(pages.map(async ([name, url]) => {
      const label = `${engine} ${width} ${colorScheme} ${name}`;
      const { page, context, errors } = await open({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' }, url, name);
      const sideways = await page.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth > w ? [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 3).map((e) => e.tagName + '.' + e.className).join(' ') || 'yes' : ''; });
      is(!sideways, `no sideways scrolling: ${label}`, sideways);
      // Counted now: WebKit reports the test tool's own style for pictures as an error of the page.
      is(!errors.length, `no errors, nothing loaded from elsewhere: ${label}`, errors.join(' | '));
      if (pictures && (colorScheme === 'light' || ['home', 'downloads'].includes(name))) await page.screenshot({ path: path.join(pictures, `${engine}-${width}-${colorScheme}-${name}.png`), fullPage: true });
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
      // The page's own rules forbid scripts, so axe is started from the outside.
      await page.evaluate(axe);
      const found = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: tags })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`), TAGS);
      is(!found.length, `accessibility: ${label}`, found.join(' | '));
      is(await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.brand')); return c.display === 'flex'; }), `styles loaded: ${label}`);
      await context.close();
    }));
  }
  { // Touch targets on a phone, and text at 200%
    const { page, context } = await open({ viewport: { width: 390, height: 844 } }, '');
    const small = await page.$$eval('header a, footer nav a, .button, summary', (a) => a.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.textContent));
    is(!small.length, `${engine}: menu entries and buttons are at least 40 px high`, small.join());
    await context.close();
    for (const [name, url] of pages) {
      const { page: p, context: c } = await open({ viewport: { width: 320, height: 640 } }, url, name);
      is(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${engine}: ${name} fits 320 px (400% zoom)`);
      await c.close();
    }
  }
  { // Keyboard: the first stop is the skip link, it leads to the content, the next stops are the brand and the menu
    const { page, context } = await open({ viewport: { width: 1440, height: 900 } }, '');
    const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab';     // Safari's way to reach links
    const at = () => page.evaluate(() => document.activeElement?.textContent.trim());
    await page.keyboard.press(tab); is(await at() === 'Skip to the content', `${engine}: skip link comes first`, await at());
    is(await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.width > 50 && r.height > 20; }), `${engine}: skip link can be seen`);
    const order = [];
    for (let i = 0; i < 6; i++) { await page.keyboard.press(tab); order.push(await at()); }
    is(order.join() === 'DENBOX AI,Tour,Models,Downloads,Help,Get DENBOX AI', `${engine}: order of the first stops`, order.join());
    await page.focus('.skip'); await page.keyboard.press('Enter');
    is(await page.evaluate(() => location.hash === '#content' && document.activeElement.id === 'content'), `${engine}: skip link moves the focus`);
    await context.close();
  }
  { // A first visit without JavaScript: home, compatibility, download
    const { page, context } = await open({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }, '');
    await page.click('text=Check your Mac first'); is(page.url() === base + 'compatibility/', `${engine}: home leads to compatibility`);
    await page.click('main a[href$="models/"]'); is(page.url() === base + 'models/', `${engine}: compatibility leads to models`);
    await page.click('header a[href$="downloads/"]');
    const y = async (s) => (await page.locator(s).first().boundingBox())?.y ?? NaN;
    const button = await page.locator('.box-main .button').count();
    if (button) is(await y('.box-main .warning') < await y('.box-main .button'), `${engine}: the warning stands before the download button`);
    is((await page.innerText('main')).includes('In development, nothing to download.'), `${engine}: Windows has nothing to download`);
    await page.reload(); is(await page.locator('h1').innerText() === 'Downloads', `${engine}: a nested page can be reloaded`);
    await context.close();
  }
  await browser.close();
}
server.close();
console.log(failed.length ? `${failed.length} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exit(failed.length ? 1 : 0);
