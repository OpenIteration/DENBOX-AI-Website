// The way of a visitor from the home page to the download, in Chromium and WebKit: once with real key presses, once by touch on a phone.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright> node test/journey.mjs [build/site]
// ENGINES=firefox,edge takes other browsers, see test/engines.mjs.
// Small enough for every pull request. It runs on Linux and on a Mac. Nothing is downloaded: it stops at the button.
import { createRequire } from 'node:module';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { readSite } from '../tools/lib/address.mjs';
import { megabytes } from '../tools/lib/text.mjs';
import { serve } from '../tools/preview.mjs';
import { engines } from './engines.mjs';

const playwright = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : new URL('tools/x.js', import.meta.url))('playwright');
const site = readSite(), server = await serve(process.argv[2] ?? 'build/site'), origin = `http://127.0.0.1:${server.address().port}`, home = origin + site.base;
const { tag, sha256, size } = JSON.parse(readFileSync(new URL('../data/approved-releases.json', import.meta.url))).releases[0];
const file = new RegExp(`^https://github\\.com/OpenIteration/DENBOX-AI/releases/download/${tag.replaceAll('.', '\\.')}/[\\w.-]+\\.dmg$`);
let passed = 0, failed = 0;
const is = (ok, what, seen = '') => { if (ok) passed++; else { failed++; console.log(`  FAIL ${what}${seen ? `: ${seen}` : ''}`); } };

for (const [engine, type, launch] of engines(playwright, process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {})) {
  const browser = await type.launch(launch);
  const open = async (options) => {
    const context = await browser.newContext(options), page = await context.newPage(), wrong = [];
    page.setDefaultTimeout(10_000); // Who goes on before a page has faded in ends the fading. Chrome reports that as an error, although nothing else happens.
    page.on('pageerror', (e) => { if (!/^InvalidStateError: Transition was aborted because of invalid state/.test(String(e))) wrong.push(String(e)); });
    page.on('response', (r) => { if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); }); page.on('request', (r) => { if (!r.url().startsWith(origin)) wrong.push(`asks ${r.url()}`); });
    await page.goto(home); return { context, page, wrong };
  };
  const download = async (page, how) => {
    const button = await page.evaluate(() => { const e = document.activeElement?.closest('a.button') ?? document.querySelector('#dl-preview ~ * a.button, a.button[href*="/releases/download/"]'); return { href: e?.href ?? '', text: e?.textContent ?? '' }; });
    is(file.test(button.href) && /^Download the preview for Mac/.test(button.text.trim()), `${engine} ${how}: ends at the reviewed file`, JSON.stringify(button));
    const words = await page.innerText('main'); is(words.includes(sha256) && words.indexOf('not notarized by Apple') > 0 && words.indexOf('not notarized by Apple') < words.indexOf('Download the preview for Mac'), `${engine} ${how}: checksum and warning stand there, the warning first`);
  };

  { // Keyboard. Safari on a Mac reaches links with Option and Tab, other systems with Tab.
    const { context, page, wrong } = await open({ viewport: { width: 1280, height: 800 } }), tab = engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    const at = () => page.evaluate(() => document.activeElement?.name || document.activeElement?.textContent.trim() || document.activeElement?.tagName);
    const until = async (what, most) => { for (let i = 0; i < most; i++) { await page.keyboard.press(tab); if (await at() === what) return true; } return false; };
    const next = async (what, most = 1) => is(await until(what, most), `${engine} keyboard: Tab reaches "${what}" within ${most}`, `at "${(await at()).slice(0, 60)}"`);
    const enter = async (to) => { await page.keyboard.press('Enter'); await page.waitForURL(home + to).catch(() => {}); is(page.url() === home + to, `${engine} keyboard: opens /${to}`, page.url()); };
    const skip = async () => { await next('Skip to the content'); await page.keyboard.press('Enter'); await page.waitForURL(/#content$/); };
    await skip(); await next('Get DENBOX AI'); await next('Check your Mac first', 9); await enter('compatibility/'); // Nine without 3D: the links of the places come first, in reading order. With 3D it is five.
    await skip(); await next('see which models fit', 12); await enter('fit/');
    await skip(); await next('memory'); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('36 GB');
    await next('usual'); await next('model'); await page.keyboard.type('Llama'); const verdict = (s) => page.waitForFunction((v) => document.querySelector('.verdict').textContent === v, s).then(() => true, () => false);
    is(await verdict('Doesn’t fit'), `${engine} keyboard: a large model doesn’t fit`, await page.innerText('.verdict'));
    await next('Use Qwen3 8B'); await page.keyboard.press('Space');
    is(await verdict('Fits') && await at() === 'model', `${engine} keyboard: the suggestion fits, and the focus is on the changed field`, await at());
    await next('Get DENBOX AI'); await enter('downloads/');
    await skip(); await next('Developer preview for Mac'); await page.keyboard.press('Enter'); await page.waitForURL(/#/);
    is(await until(`Download the preview for Mac (${megabytes(size)})`, 3), `${engine} keyboard: Tab reaches the download`, await at());
    await download(page, 'keyboard'); is(!wrong.length, `${engine} keyboard: no error, nothing missing, no other website`, wrong.join(' | ').slice(0, 300)); await context.close();
  }
  { // Touch
    // Firefox has touch but no phone mode, and refuses to be asked for one.
    const { context, page, wrong } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, ...engine === 'firefox' ? {} : { isMobile: true } });
    const tap = async (s, to) => { await page.locator(s).first().tap(); if (to) await page.waitForURL((u) => u.pathname === `${site.base}${to}`).catch(() => {}); if (to) is(new URL(page.url()).pathname === `${site.base}${to}`, `${engine} touch: opens /${to}`, page.url()); };
    await tap('header summary, header button'); await tap('header nav a:has-text("Models")', 'models/'); await tap('main a.button:has-text("Will it run")', 'fit/');
    await page.fill('[name=memory]', '36'); await page.selectOption('[name=model]', { label: await page.locator('[name=model] option', { hasText: 'Llama' }).first().innerText() }); await tap('#change button');
    is(await page.innerText('.verdict') === 'Fits', `${engine} touch: the suggestion fits`, await page.innerText('.verdict'));
    await tap('#outcome a:has-text("Get DENBOX AI")', 'downloads/'); await download(page, 'touch'); is(!wrong.length, `${engine} touch: no error, nothing missing, no other website`, wrong.join(' | ').slice(0, 300)); await context.close();
  }
  await browser.close();
}
server.close(); server.closeAllConnections(); console.log(failed ? `${failed} failed, ${passed} passed` : `all ${passed} checks passed`); process.exit(failed ? 1 : 0);
