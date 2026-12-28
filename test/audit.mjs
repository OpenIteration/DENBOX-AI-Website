// Every page as somebody uses it with the keyboard, with large text or without movement. axe can't see any of this.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright> node test/audit.mjs [build/site]
import { createRequire } from 'node:module';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { LOOK, TEXT } from './seen.mjs';
import { engines } from './engines.mjs';

const playwright = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url)('playwright');
const site = readSite(), server = await serve(process.argv[2] ?? 'build/site'), base = `http://127.0.0.1:${server.address().port}${site.base}`;
const pages = [...site.pages.map((p) => [p.id, p.path]), ['missing', 'help/no/such/page/']];
let passed = 0, failed = 0; const is = (ok, what, more = '') => { if (ok) passed++; else { failed++; console.log(`  FAIL ${what} ${more}`); } };

for (const [engine, type, launch] of engines(playwright)) {
  const browser = await type.launch(launch), tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab', back = engine === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';
  for (const [name, url] of pages) {
    // The focus: every stop with real Tab presses, in both themes and on a phone
    for (const [size, options] of [['desktop light', { viewport: { width: 1280, height: 800 } }], ['desktop dark', { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }], ['phone', { viewport: { width: 390, height: 700 } }]]) {
      const context = await browser.newContext(options), page = await context.newPage(), at = `${engine} ${name} ${size}`; await page.goto(base + url); await page.waitForTimeout(50);
      const want = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, select, summary, [tabindex="0"]')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.disabled && !(e.type === 'radio' && !e.checked)).length), stops = [];
      for (let i = 0; i < want + 12; i++) { await page.keyboard.press(tab); let f = await page.evaluate(LOOK); if (f && !f.inView) { await page.waitForTimeout(100); f = await page.evaluate(LOOK); } /* WebKit scrolls a moment later */ if (!f || (stops.length && f.n === stops[0].n)) break; if (f.tag === 'main') continue; stops.push(f); }
      const tell = (list) => list.slice(0, 4).map((f) => `${f.tag} "${f.name}" ring ${f.ring} ${f.contrast.toFixed(1)}:1 ${f.cut}`).join(' | ');
      is(stops.length >= want, `${at}: Tab reaches everything`, `${stops.length} of ${want}`); is(stops.every((f, i) => !i || f.n > stops[i - 1].n), `${at}: in the order of the page`);
      for (const [what, bad] of [['has a name', stops.filter((f) => !f.name)], ['is in view and not covered', stops.filter((f) => !f.inView || !f.seen)], ['shows a ring of 2 px with 3:1', stops.filter((f) => f.ring < 2 || f.contrast < 3)], ['shows its whole ring', stops.filter((f) => f.cut)]]) is(!bad.length, `${at}: every stop ${what}`, tell(bad));
      if (stops.length > 2) { const last = await page.evaluate(LOOK); await page.keyboard.press(back); const before = await page.evaluate(LOOK); is(!last || !before || before.n < last.n || last.n === stops[0].n, `${at}: Shift and Tab go back`); }
      await context.close();
    }
    // Zoom, large text, wide spacing
    for (const [what, viewport, css] of [['200% zoom', { width: 640, height: 400 }, ''], ['400% zoom', { width: 320, height: 256 }, ''], ['200% text', { width: 1280, height: 800 }, 'html{font-size:200%!important}'], ['200% text on a phone', { width: 390, height: 844 }, 'html{font-size:200%!important}'], ['wide spacing', { width: 390, height: 844 }, '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}']]) {
      const context = await browser.newContext({ viewport, bypassCSP: true }), page = await context.newPage(); await page.goto(base + url); if (css) await page.addStyleTag({ content: css }); await page.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; }); await page.waitForTimeout(60);
      const bad = await page.evaluate(TEXT); is(!bad.length, `${engine} ${name}: ${what}`, bad.join(' | ')); await context.close();
    }
    { // Without movement, and what is announced
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }), page = await context.newPage(); await page.goto(base + url); await page.waitForTimeout(100);
      is(await page.evaluate(() => !document.getAnimations().length && ![...document.querySelectorAll('*')].some((e) => { const s = getComputedStyle(e); return parseFloat(s.transitionDuration) > 0 || (s.animationName !== 'none' && parseFloat(s.animationDuration) > 0); }) && getComputedStyle(document.documentElement).scrollBehavior === 'auto'), `${engine} ${name}: nothing moves with Reduce Motion`); await context.close();
    }
  }
  // Announcements: a live region stands on the page before its words change, says one short sentence, and not everything again
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await context.newPage();
  const watch = () => page.evaluate(() => { window.said = []; const live = [...document.querySelectorAll('[role=status], [role=alert], [aria-live]:not([aria-live=off])')]; for (const e of live) new MutationObserver(() => { const w = e.innerText.replace(/\s+/g, ' ').trim(); if (window.said.at(-1) !== w) window.said.push(w); }).observe(e, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] }); return live.length; });
  const said = async (what, test, wait = 1300) => { await page.waitForTimeout(wait); const s = await page.evaluate(() => window.said.splice(0)); is(s.length === 1 && s[0].length <= 160 && test.test(s[0]), `${engine}: ${what} is announced once and short`, JSON.stringify(s).slice(0, 400)); };
  await page.goto(`${base}models/`); is(await watch() === 1, `${engine}: the list of models has one live region`); await page.focus('#model-filter input'); await page.keyboard.type('qwen', { delay: 40 }); await said('the number of models', /^\d+ of \d+ models$/); await page.keyboard.type('zzz', { delay: 40 }); await said('an empty list', /^No model/);
  await page.goto(`${base}help/`); is(await watch() === 1, `${engine}: the search in Help has one live region`); await page.focus('#help-search input'); await page.keyboard.type('slow', { delay: 40 }); await said('the number of answers', /answer/); await page.keyboard.type('zzz', { delay: 40 }); await said('no answer', /^No answer/);
  await page.goto(`${base}fit/`); is(await watch() === 1, `${engine}: the calculator has one live region`); await page.focus('[name=memory]'); await page.keyboard.press('Meta+a'); await page.keyboard.type('64', { delay: 40 }); await page.focus('[name=model]'); await page.waitForTimeout(1300); await page.evaluate(() => window.said.splice(0)); await page.keyboard.type('Llama', { delay: 40 }); await said('another result', /^(?:Tight|Fits|Doesn’t fit)/);
  await page.focus('[name=memory]'); await page.keyboard.press('Meta+a'); await page.keyboard.type('x'); await said('a wrong number', /^Not readable/);
  is(await page.evaluate(() => { const f = document.querySelector('[name=memory]'); return f.getAttribute('aria-invalid') === 'true' && (f.getAttribute('aria-describedby') ?? f.getAttribute('aria-errormessage') ?? '').split(' ').some((i) => i && document.getElementById(i)?.checkVisibility() && /digits/.test(document.getElementById(i).textContent)); }), `${engine}: the wrong field itself says what is expected`);
  // The button that puts the suggestion into the fields disappears: the new result is heard, and the focus is on the field that changed
  await page.keyboard.press('Meta+a'); await page.keyboard.type('36 GB'); await page.focus('[name=model]'); await page.keyboard.type('Llama'); await page.waitForTimeout(1300); await page.evaluate(() => window.said.splice(0)); await page.focus('#change button'); await page.keyboard.press('Space'); await said('the result of a suggestion', /^Fits/);
  is(await page.evaluate(() => document.activeElement.name === 'model'), `${engine}: the focus is on the field that a suggestion changed`);
  await page.goto(`${base}moonrise/`); is(await watch() === 1, `${engine}: Moonrise has one live region`); await page.fill('[name=guests]', '24'); await page.press('[name=guests]', 'Enter'); await said('the changes to review', /^Review 3 changes/);
  await page.focus('#moon-do-apply'); await page.keyboard.press('Enter'); await said('the applied change', /^Applied: 24 guests/);
  await context.close(); await browser.close();
}
server.close(); server.closeAllConnections(); console.log(failed ? `${failed} failed, ${passed} passed` : `all ${passed} checks passed`); process.exit(failed ? 1 : 0);
