// Looks at every page of a staged site in Chromium (Google Chrome) and WebKit.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright and axe-core> node test/browser.mjs [build/site] [folder for pictures]
// ENGINES=firefox,edge takes other browsers, see test/engines.mjs. AXE=off leaves the accessibility rules out, for a computer
// without axe-core such as the one of the checks on GitHub. It says so at the end.
// These tools are only for checking; nothing of them is part of the website.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';
import { WEAK } from './seen.mjs';
import { engines } from './engines.mjs';

// Without WEB_TOOLS the Playwright of test/tools, as the checks on GitHub install it.
const req = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : new URL('tools/x.js', import.meta.url));
const playwright = req('playwright');
const axeOff = process.env.AXE === 'off';
// Without axe-core an empty stand-in takes its place, which finds nothing. Those checks are then not counted.
const axe = axeOff ? 'window.axe = { run: async () => ({ violations: [] }) };' : readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8');
const site = readSite();
const folder = process.argv[2] ?? 'build/site', pictures = process.argv[3];
if (pictures) mkdirSync(pictures, { recursive: true });
const server = await serve(folder), base = `http://127.0.0.1:${server.address().port}${site.base}`;
const pages = [...site.pages.map((p) => [p.id, p.path]), ['missing', 'help/no/such/page/']];
const SIZES = [[390, 844], [820, 1180], [1440, 900], [1920, 1080]];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

const { alive } = JSON.parse(readFileSync(new URL('../data/media.json', import.meta.url))), HIS = new Set(alive ? [alive.file, 'living.mjs', ...alive.scripts] : []);

let passed = 0; const failed = [];
const is = (ok, name, extra = '') => { if (axeOff && /accessibility/.test(name)) return; if (ok) passed++; else { failed.push(name); console.log(`  FAIL ${name} ${extra}`); } };

for (const [engine, type, launch] of engines(playwright)) {
  const browser = await type.launch(launch);
  const open = async (options, url, name) => {
    const context = await browser.newContext(options), errors = [];
    const page = await context.newPage(); await page.addInitScript(WEAK);
    // WebKit draws the icons of its own film player from blob addresses that it makes itself. They are not requests.
    page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith(`blob:${new URL(base).origin}/`)) errors.push(`outside request ${r.url()}`); });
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
  for (const [width, scale] of [[390, 3], [1440, 2], [1920, 2]]) for (const colorScheme of ['light', 'dark']) { // Weight of the first view
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale, colorScheme }), page = await context.newPage(), got = [];
    page.on('response', (r) => got.push(r)); await page.goto(base, { waitUntil: 'load' });
    // The 3D world and the living mascot come after the page has loaded. test/weight.mjs counts them.
    // Only what the page asked for before it was ready: on a fast line a file of the scenes can arrive while the bodies are read.
    const early = new Set(await page.evaluate(() => { const ready = performance.getEntriesByType('navigation')[0].loadEventStart; return [location.href, ...performance.getEntriesByType('resource').filter((e) => e.startTime < ready).map((e) => e.name)]; }));
    const first = got.filter((r) => early.has(r.url())), after = got.filter((r) => !early.has(r.url())).map((r) => r.url().split('/').at(-1));
    let bytes = 0; for (const r of first) if (!HIS.has(r.url().split('/').at(-1)) && !r.url().includes('/assets/world/')) bytes += (await r.body().catch(() => '')).length;
    is(bytes > 20_000 && bytes < 250_000, `${engine} ${width}@${scale} ${colorScheme}: first view of the home page under 250 kB`, `${bytes}`);
    console.log(`  ${engine} ${width}@${scale} ${colorScheme}: ${Math.round(bytes / 1000)} kB, ${first.length} files, uncompressed${after.length ? `; after it was ready: ${after.join(', ')}` : ''}`);
    await context.close();
  }
  { // Touch targets on a phone, and text at 200%
    const { page, context } = await open({ viewport: { width: 390, height: 844 } }, '');
    await page.click('.menu-button');
    const small = await page.$$eval('header a, .menu-button, #model-filter input, #model-filter select, .fields input:not([type=radio]), .fields select, footer nav a, .button, summary', (a) => a.filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 40).map((e) => e.textContent));
    is(!small.length, `${engine}: menu entries and buttons are at least 40 px high`, small.join());
    await context.close();
    for (const [name, url] of pages) {
      const { page: p, context: c } = await open({ viewport: { width: 320, height: 640 } }, url, name);
      is(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${engine}: ${name} fits 320 px (400% zoom)`);
      const cut = await p.$$eval('main .table', (a) => a.filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth).map((e) => `${e.getAttribute('aria-label')}: ${e.scrollWidth - e.clientWidth} px`)); is(!cut.length, `${engine}: ${name}: no table is cut off at 320 px`, cut.join());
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
    is(order.join() === 'DENBOX AI,Tour,Models,Downloads,Help,Check your Mac first', `${engine}: order of the first stops`, order.join());
    await page.focus('.skip'); await page.keyboard.press('Enter');
    is(await page.evaluate(() => location.hash === '#content' && document.activeElement.id === 'content'), `${engine}: skip link moves the focus`);
    await context.close();
  }
  { // The menu of a phone, by keyboard and by touch, on every page
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage();
    const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab', at = () => page.evaluate(() => document.activeElement?.textContent.trim());
    const menu = page.locator('#main-menu'), shown = site.pages.filter((p) => !p.hidden);
    for (const [name, url] of pages) {
      await page.goto(base + url);
      await page.keyboard.press(tab); await page.keyboard.press(tab); await page.keyboard.press(tab);
      is(await at() === 'Menu' && !(await menu.isVisible()), `${engine} ${name}: the third stop is the closed menu`, await at());
      await page.keyboard.press('Enter'); is(await menu.isVisible(), `${engine} ${name}: Return opens the menu`);
      const stops = []; for (let i = 0; i < shown.length; i++) { await page.keyboard.press(tab); stops.push(await at()); }
      is(stops.join() === shown.map((p) => (name === 'home' && p.id === 'compatibility' ? 'Check your Mac first' : p.menu)).join(), `${engine} ${name}: every page is in the menu, in order`, stops.join());
      await page.keyboard.press('Escape'); is(!(await menu.isVisible()) && await at() === 'Menu', `${engine} ${name}: Escape closes it and the focus is back`, await at());
      const marked = await page.$$eval('#main-menu a[aria-current="page"], footer a[aria-current="page"]', (a) => a.map((e) => e.textContent)), own = shown.find((p) => p.id === name);
      is(marked.join() === (own ? `${own.menu},${own.menu}` : ''), `${engine} ${name}: the current page is marked at the top and at the bottom`, marked.join());
    }
    await page.goto(base); await page.click('.menu-button'); is(await menu.isVisible(), `${engine}: a tap opens the menu`);
    await page.setViewportSize({ width: 844, height: 390 }); is(await page.evaluate(() => document.querySelector('#main-menu ul').getBoundingClientRect().left > document.querySelector('.brand').getBoundingClientRect().right), `${engine}: turning the phone with an open menu covers nothing`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.mouse.click(200, 700); is(!(await menu.isVisible()), `${engine}: a tap elsewhere closes it`);
    await page.focus('.menu-button'); await page.keyboard.press('Enter'); for (let i = 0; i < shown.length + 1; i++) await page.keyboard.press(tab);
    is(!(await menu.isVisible()) && await at() === 'Get DENBOX AI', `${engine}: leaving the menu with Tab does not hide the focus`, await at());
    // Links into the middle of a page
    for (const link of ['help/#downloading-a-model', 'downloads/#why-macos-stops-this-app', 'privacy/#this-website', 'privacy/website/#what-github-sees', 'tour/#approve-an-action-on-your-mac']) for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 800 }); await page.goto('about:blank'); await page.goto(base + link);
      const y = await page.evaluate(() => document.querySelector(':target')?.getBoundingClientRect().y);
      is(y >= 0 && y < 300, `${engine} ${width}: ${link} shows its section`, `${y}`);
    }
    await context.close();
  }
  { // The example "Moonrise", by keyboard only, on a desktop and by touch on a phone: review, apply, calculation, undo, the $15 branch and the sample budget
    for (const [how, options] of [['keyboard', { viewport: { width: 1440, height: 900 } }], ['touch', { viewport: { width: 390, height: 844 }, hasTouch: true }], ['reduced motion', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }]]) {
      const { page, context, errors } = await open({ ...options, acceptDownloads: true }, 'moonrise/', 'moonrise'), at = `${engine} ${how}: Moonrise`;
      const use = async (s) => { if (how === 'touch') await page.tap(s); else { await page.focus(s); await page.keyboard.press('Enter'); } };
      const figures = () => page.$$eval('.moon-budget button', (a) => a.map((e) => e.textContent).join(' '));
      const asked = []; await page.waitForLoadState('networkidle'); page.on('request', (r) => { if (!r.url().startsWith('blob:')) asked.push(r.url()); });
      is(await figures() === '$288 $202 $86 9', `${at}: the plan for 16 guests`, await figures());
      await use('#moon-do-try'); is(await page.inputValue('[name=guests]') === '24' && await page.isVisible('#moon-review') && /Nothing is applied yet/.test(await page.textContent('#moonrise [role="status"]')), `${at}: one press shows what would change`); await use('#moon-do-cancel');
      await page.fill('[name=guests]', '24'); if (how === 'touch') await page.tap('#moon-do-review'); else await page.press('[name=guests]', 'Enter');
      is(await page.innerText('#moon-review h3') === 'Review 3 changes: 16 to 24 guests' && await figures() === '$288 $202 $86 9', `${at}: a review changes nothing yet`, await page.innerText('#moon-review h3'));
      await use('#moon-do-apply'); is(await figures() === '$432 $258 $174 9', `${at}: applied`, await figures());
      await use('#moon-figure-surplus'); const why = await page.innerText('#moon-why');
      is(/\$432 revenue − \$258 cost = \$174/.test(why) && /The brief says 16/.test(why) && /16 guests at \$18 each/.test(why) && /Roof rental,event,90/.test(why), `${at}: calculation and evidence`, why);
      await use('#moon-do-close'); is(!(await page.isVisible('#moon-why')) && await page.evaluate(() => document.activeElement.id === 'moon-figure-surplus'), `${at}: closing gives the focus back`);
      await use('#moon-do-branch'); is(await page.innerText('#moon-low-surplus') === '$102' && await page.innerText('#moon-low-tickets') === '12' && await figures() === '$432 $258 $174 9', `${at}: the branch leaves the plan alone`);
      await page.evaluate(axe); const found = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: tags })).violations.map((v) => `${v.id} ${v.nodes[0].target}`), TAGS); is(!found.length, `${engine} ${how}: accessibility of Moonrise with all parts shown`, found.join());
      is(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: no sideways scrolling with all parts shown`);
      const [file] = await Promise.all([page.waitForEvent('download'), use('#moon-do-download')]), text = readFileSync(await file.path(), 'utf8');
      is(file.suggestedFilename() === 'moonrise-sample-budget-24-guests.csv' && /Projected surplus,174\.00/.test(text), `${at}: the sample budget`, text);
      is(await page.innerText('#moon-old-surplus') === 'was $86' && !(await page.isVisible('#moon-old-tickets')), `${at}: the old figure stays beside a changed one only`);
      await use('#moon-do-undo'); is(await figures() === '$288 $202 $86 9', `${at}: undone`, await figures()); await use('#moon-do-redo'); is(await figures() === '$432 $258 $174 9', `${at}: redone`);
      await page.fill('[name=guests]', '2.5'); await use('#moon-do-review'); is(await page.getAttribute('[name=guests]', 'aria-invalid') === 'true' && await figures() === '$432 $258 $174 9', `${at}: a wrong number is named and changes nothing`);
      is(how !== 'reduced motion' || await page.evaluate(() => !document.getAnimations().length), `${at}: nothing moves`);
      const type = async (text) => { await page.fill('[name=guests]', ''); await page.locator('[name=guests]').pressSequentially(text); await use('#moon-do-review'); };
      await type('1000'); is(await page.inputValue('[name=guests]') === '1000' && await page.getAttribute('[name=guests]', 'aria-invalid') === 'true' && !(await page.isVisible('#moon-review')), `${at}: 1000 is not cut to 100`, await page.inputValue('[name=guests]'));
      await type(' 500 '); is(/to 500 guests$/.test(await page.innerText('#moon-review h3')), `${at}: spaces do not cut 500 to 50`, await page.innerText('#moon-review h3'));
      await type('1'); const asks = await page.innerText('#moon-review h3'); await use('#moon-do-apply');
      const applied = await page.textContent('#moonrise [role="status"]'); await use('#moon-figure-total');
      const one = [asks, applied, await page.innerText('.moon-guests'), await page.innerText('#moon-why')];
      await type('1'); one.push(await page.textContent('#moonrise [role="status"]')); await use('#moon-do-download'); one.push(await page.textContent('#moonrise [role="status"]'));
      is(one.every((words) => /\b1 guest\b/.test(words)) && !/\b1 guests\b/.test(one.join(' ')), `${at}: one guest is one guest`, one.join(' | '));
      is(!asked.length && !errors.length, `${at}: nothing is asked from any server`, `${asked} ${errors}`);
      await context.close();
    }
    const context = await browser.newContext({ viewport: { width: 320, height: 640 }, javaScriptEnabled: false }), page = await context.newPage(); await page.goto(`${base}moonrise/`);
    const words = await page.innerText('main'); is(!(await page.isVisible('#moonrise')) && /an example, not the app/.test(words) && /need JavaScript/.test(words) && /\$174/.test(words) && /16 guests at \$18 each/.test(words) && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${engine}: Moonrise explains itself without scripts`);
    await context.close();
  }
  { // The list of models: filters by keyboard, empty result, reset, help. Nothing leaves the page while filtering
    const { page, context, errors } = await open({ viewport: { width: 1440, height: 900 } }, 'models/#compare-models', 'models');
    const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab', at = () => page.evaluate(() => document.activeElement?.name || document.activeElement?.textContent.trim());
    const names = () => page.$$eval('.model', (a) => a.filter((e) => e.checkVisibility()).map((e) => e.querySelector('h3').textContent)), count = () => page.innerText('#model-filter .count');
    const total = (await names()).length; is(await count() === `${total} of ${total} models`, `${engine}: all models at first`, await count());
    let requests = 0; page.on('request', () => requests++);
    await page.focus('#model-filter input'); const order = ['search'];
    for (let i = 0; i < 5; i++) { await page.keyboard.press(tab); order.push(await at()); }
    is(order.join() === 'search,memory,use,format,size,state', `${engine}: order of the filters`, order.join());
    // Typing in a select chooses the entry that starts with these letters, on the keyboard only.
    const choose = async (name, letters) => { await page.focus(`#model-filter [name=${name}]`); if (engine === 'webkit') await page.selectOption(`#model-filter [name=${name}]`, { label: letters }); else await page.keyboard.type(letters); };
    await page.selectOption('#model-filter [name=memory]', '8'); const small = await names(); is(small.length > 0 && small.length < total && small.some((n) => /1\.7B/.test(n)) && !small.some((n) => /70B/.test(n)), `${engine}: the memory of the Mac leaves the models that the app offers there`, small.join()); await page.selectOption('#model-filter [name=memory]', '');
    await page.selectOption('#model-filter [name=use]', 'only'); is((await names()).length < total, `${engine}: text only leaves some out`, (await names()).join()); await page.selectOption('#model-filter [name=use]', '');
    await choose('format', 'MLX'); await choose('size', '2 to 10 GB'); const two = await names();
    is(two.length === 4 && two.every((n) => /MLX/.test(n)), `${engine}: two filters together`, two.join());
    await choose('state', 'Tested'); is((await names()).join() === 'Qwen3-VL 4B MLX, 4-bit', `${engine}: three filters together`, (await names()).join());
    await page.focus('#model-filter input'); await page.keyboard.type('llama'); is((await names()).length === 0 && await page.isVisible('#no-model') && /No model/.test(await count()), `${engine}: an empty result says so`);
    await page.evaluate(axe); const found = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: tags })).violations.map((v) => v.id), TAGS); is(!found.length, `${engine}: accessibility of the empty result`, found.join());
    await page.focus('#no-model button'); await page.keyboard.press('Enter');
    is((await names()).length === total && !(await page.isVisible('#no-model')) && await at() === 'search', `${engine}: reset shows all and the focus is in the search field`, await at());
    await page.keyboard.type('OPENAI apache'); is((await names()).join() === 'gpt-oss 20B MLX, 4-bit', `${engine}: several words, any case`, (await names()).join());
    is(requests === 0 && !errors.length, `${engine}: filtering asks no server`, `${requests} ${errors.join()}`);
    await page.click('.model:not([hidden]) a >> nth=0'); is(page.url() === base + 'help/#set-up-a-model', `${engine}: the card of a model that is chosen by name leads to the steps for that`, page.url());
    await page.goBack(); const back = await names(), typed = await page.inputValue('#model-filter input'); is(typed ? back.length === 1 : back.length === total, `${engine}: after going back the list matches the field`, `${typed} ${back.length}`);
    await context.close();
  }
  { // The calculator, by keyboard only. Every change shows at once, and nothing leaves the page
    const { page, context, errors } = await open({ viewport: { width: 1440, height: 900 } }, 'fit/', 'fit');
    const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab', text = (s) => page.innerText(`#calculator ${s}`), press = async (...keys) => { for (const k of keys) await page.keyboard.press(k); };
    const at = () => page.evaluate(() => document.activeElement?.name || document.activeElement?.textContent.trim()), cell = (id) => text(`#part-${id} td`), asked = []; await page.waitForLoadState('networkidle'); page.on('request', (r) => asked.push(r.url()));
    is(await text('.verdict') === 'Fits' && !(await page.isVisible('#change')) && await cell('total') === '2.0 to 3.6 GB', `${engine}: first result: the smallest model fits a Mac with 16 GB`, await text('.verdict'));
    await page.fill('[name=memory]', '8'); is(await text('.verdict') === 'Tight' && /3\.6 GB of free memory.*only 4\.4 GB/.test(await text('.reason')) && /does offer the model on this Mac\. That doesn’t mean that you get answers: it gives none while less than about 3\.6 GB is free\. With 8 GB or less, don’t count on them\./.test(await text('.notes')) && /No model in our list/.test(await text('#change h2')) && !(await page.isVisible('#change button')), `${engine}: with 8 GB nothing is promised`, await text('.verdict')); await page.fill('[name=memory]', '36'); is(await text('.verdict') === 'Fits', `${engine}: 36 GB fits`, await text('.verdict'));
    await page.focus('[name=memory]'); const order = ['memory']; for (let i = 0; i < 3; i++) { await press(tab); order.push(await at()); }
    is(order.join() === 'memory,usual,model,Get DENBOX AI', `${engine}: order in the calculator, and the result leads to the download`, order.join());
    await page.focus('[name=memory]'); await press('ControlOrMeta+a'); await page.keyboard.type('48 GB'); is(await text('.verdict') === 'Fits' && /80% of 48 GB/.test(await cell('limit')), `${engine}: the unit may be typed too`, await text('.verdict')); await press('ControlOrMeta+a'); await page.keyboard.type('48 cats'); is(await text('.verdict') === 'Not readable', `${engine}: but not something else`); await press('ControlOrMeta+a'); await page.keyboard.type('36');
    // Typing the first letters in the closed list chooses a model in both browsers. After a second a new word begins.
    const pick = async (word) => { await page.focus('[name=model]'); await page.waitForTimeout(1200); await page.keyboard.type(word); };
    await pick('Llama'); is(await page.inputValue('[name=model]') === 'llama-3.3-70b-4bit' && await text('.verdict') === 'Doesn’t fit', `${engine}: a model chosen by typing`, await page.inputValue('[name=model]'));
    await page.focus('[name=memory]'); await press('ControlOrMeta+a'); await page.keyboard.type('52'); is(await text('.verdict') === 'Tight', `${engine}: 52 GB is tight`, await text('.verdict'));
    is(/3-bit/.test(await text('#change h2')) && /What it costs: answers get less precise/.test(await text('#change p')), `${engine}: a tight fit offers one change with its price`, await text('#change'));
    await page.focus('#change button'); await press('Enter'); is(await text('.verdict') === 'Fits' && !(await page.isVisible('#change')) && /^Fine-tune .*3-bit/.test(await at()) && await page.inputValue('[name=bits]:checked') === '3', `${engine}: the change makes it fit, and the focus is on the line that names the new value`, await at());
    await press('Enter'); is(await page.isVisible('[name=bits]:checked'), `${engine}: Return shows the settings behind it`); await page.focus('[name=bits]:checked');
    await press('ArrowRight'); await page.focus('[name=memory]');
    await press('ControlOrMeta+a'); await page.keyboard.type('72'); const before = [await cell('conversation'), await cell('total'), await cell('weights')];
    await page.focus('[name=context]'); await press('ArrowRight', 'ArrowRight'); const after = [await cell('conversation'), await cell('total'), await cell('weights')];
    is(before[0] !== after[0] && before[1] !== after[1] && before[2] === after[2] && after[1] === '47.2 to 51.7 GB' && await text('.verdict') === 'Fits', `${engine}: a longer conversation changes its part and the sum`, `${before} | ${after}`);
    is(/^32,768 tokens/.test(await page.getAttribute('[name=context]', 'aria-valuetext')), `${engine}: the slider speaks tokens`);
    await page.focus('[name=memory]'); await press('ControlOrMeta+a'); await page.keyboard.type('60'); is(/16,384 tokens/.test(await text('#change h2')), `${engine}: too long a conversation: a shorter one is offered first`, await text('#change')); await page.focus('#change button'); await press('Enter'); is(await text('.verdict') === 'Fits' && await at() === 'context', `${engine}: the shorter conversation fits`); await press('ArrowRight');
    await page.focus('[name=memory]'); await press('ControlOrMeta+a'); await page.keyboard.type('64');
    await page.focus('[name=bits]:checked'); await press('ArrowRight'); await page.focus('[name=context]'); await press('ArrowLeft', 'ArrowLeft'); is(await page.inputValue('[name=bits]:checked') === '6' && await text('.verdict') === 'Doesn’t fit' && /calculated/.test(await text('.notes')), `${engine}: another compression is marked as calculated`);
    await pick('Gemma'); is(await text('.verdict') === 'Not known' && /don’t know/.test(await text('.reason')), `${engine}: missing details say so`, await text('.reason'));
    await pick('DeepSeek'); is(/Doesn’t run/.test(await text('.verdict')) && /refuses/.test(await text('.reason')) && !(await page.isVisible('#change')), `${engine}: a model with its own code stays marked`, await text('.reason'));
    await pick('Another'); await press(tab); is(await at() === 'files', `${engine}: own numbers come next`, await at());
    await page.keyboard.type('4,6'); await press(tab, tab); is(await at() === 'For the conversation', `${engine}: details can be reached`, await at()); await press('Enter');
    for (const n of ['36', '8', '128']) { await press(tab); await page.keyboard.type(n); } is(await cell('total') === '5.6 to 8.6 GB' && /bfloat16/.test(await text('.notes')) && await text('.verdict') === 'Fits', `${engine}: own numbers give the figure of the app, with double the space where a detail is not known`, await cell('total'));
    await press(tab, 'ArrowRight'); is(await text('.verdict') === 'Fits' && await cell('total') === '5.6 to 7.6 GB' && /whole conversation at once/.test(await text('.notes')), `${engine}: GGUF is counted by its own rule`, `${await cell('total')} ${await text('.notes')}`); await press('ArrowLeft'); await page.focus('[name=headSize]'); await press('End');
    await press('x'); is(await text('.verdict') === 'Not readable' && await page.getAttribute('[name=headSize]', 'aria-invalid') === 'true', `${engine}: a wrong number is named`);
    await page.evaluate(axe); const found = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: tags })).violations.map((v) => `${v.id} ${v.nodes[0].target}`), TAGS); is(!found.length, `${engine}: accessibility with own numbers`, found.join());
    const kept = await page.evaluate(() => [document.cookie, localStorage.length, sessionStorage.length, location.search + location.hash].join('|'));
    is(!asked.length && kept === '|0|0|' && page.url() === `${base}fit/` && !errors.length, `${engine}: nothing typed is sent, stored or put into the address`, `${asked} ${kept} ${errors}`);
    await context.close();
  }
  { // The optional limit for GPU memory: empty is not zero, and only the lower number counts
    const { page, context, errors } = await open({ viewport: { width: 1440, height: 900 } }, 'fit/', 'fit'), text = (s) => page.innerText(`#calculator ${s}`);
    await page.click('.tune summary'); const limit = async (value) => { await page.fill('[name=ceiling]', value); return { verdict: await text('.verdict'), reason: await text('.reason'), hint: await text('#hint-ceiling'), row: await text('#part-limit td'), notes: await text('.notes'), change: await page.isVisible('#change') ? await text('#change') : '' }; };
    await page.fill('[name=memory]', '48'); await page.selectOption('[name=model]', 'qwen3-30b-a3b-4bit');
    let r = await limit('');
    is(r.verdict === 'Fits' && /80% of 48 GB/.test(r.row) && /Leave it empty.*80% of your memory/.test(r.hint) && !/PerfLimiter/.test(r.notes), `${engine}: without a limit the page counts 80%, and says so`, JSON.stringify(r));
    r = await limit('0');
    is(r.verdict === 'Doesn’t fit' && /0 GB no model has room/.test(r.reason) && /You typed 0.*leave the field empty/.test(r.hint) && r.row === '0.0 GB, your limit' && /Your limit is in the way/.test(r.change) && !(await page.isVisible('#change button')), `${engine}: a typed 0 is zero, not empty, and says what to do`, JSON.stringify(r));
    r = await limit('16 GB');
    is(r.verdict === 'Doesn’t fit' && /more than your limit of 16\.0 GB/.test(r.reason) && r.row === '16.0 GB, your limit' && /only if you connect PerfLimiter/.test(r.notes) && /does offer the model/.test(r.notes) && !/shorter conversation\./.test(r.notes), `${engine}: a lower limit counts, and the app’s own offer is told apart`, JSON.stringify(r));
    r = await limit('20,5');
    is(r.verdict === 'Fits' && r.row === '20.5 GB, your limit' && /Your limit counts/.test(r.hint) && !r.change, `${engine}: a comma is read`, JSON.stringify(r));
    r = await limit('64');
    is(r.verdict === 'Fits' && /80% of 48 GB/.test(r.row) && /more than your Mac has/.test(r.hint), `${engine}: a limit above the memory changes nothing`, JSON.stringify(r));
    r = await limit('40');
    is(/80% of 48 GB/.test(r.row) && /not lower than 80%.*changes nothing here\. The app, connected to PerfLimiter, can count it differently/.test(r.hint), `${engine}: nor does one that is not lower than 80%`, JSON.stringify(r));
    r = await limit('lots');
    is(r.verdict === 'Not readable' && await page.getAttribute('[name=ceiling]', 'aria-invalid') === 'true' && await page.isVisible('#wrong-ceiling'), `${engine}: an unreadable limit is named, not taken as none`, JSON.stringify(r));
    await page.fill('[name=memory]', ''); r = await limit('20');
    is(r.verdict === 'Not known' && /Type how much memory/.test(r.reason) && /Type the memory of your Mac too/.test(r.hint) && r.row === '20.0 GB, your limit', `${engine}: a limit without the memory says what is missing`, JSON.stringify(r));
    await page.fill('[name=memory]', '48'); await page.selectOption('[name=model]', 'qwen3-30b-a3b-4bit'); await page.focus('[name=context]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); r = await limit('20');
    is(r.verdict === 'Tight' && /more than your limit of 20\.0 GB/.test(r.reason) && /shorter conversation: 8,192 tokens/.test(r.change), `${engine}: a suggestion stays within the limit`, JSON.stringify(r));
    await page.click('#change button'); is(await text('.verdict') === 'Fits' && await page.inputValue('[name=ceiling]') === '20', `${engine}: after it the model fits, and the limit stays`, await text('.verdict'));
    await page.evaluate(axe); const found = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: tags })).violations.map((v) => `${v.id} ${v.nodes[0].target}`), TAGS); is(!found.length, `${engine}: accessibility with a limit`, found.join()); is(!errors.length, `${engine}: the limit: no error`, errors.join());
    await context.close();
  }
  if (site.mascot.shown) { // "Still pictures only": on this page and in its address, and nothing is stored
    const { page, context, errors } = await open({ viewport: { width: 390, height: 844 } }, 'robot/'), button = page.locator('#stills');
    await button.click();
    is(await button.innerText() === 'Allow movement' && !(await page.isVisible('#unfold')) && page.url() === `${base}robot/?still`, `${engine}: still pictures only, on this page and in its address`, page.url());
    await page.reload(); is(await button.innerText() === 'Allow movement' && !(await page.isVisible('#unfold')), `${engine}: a reload keeps it`);
    is(await page.evaluate(() => [document.cookie, localStorage.length, sessionStorage.length].join('|')) === '|0|0', `${engine}: nothing is stored for it`);
    await button.click(); await page.waitForSelector('#unfold'); is(await button.innerText() === 'Still pictures only' && page.url() === `${base}robot/` && !errors.length, `${engine}: and movement can be allowed again`, `${page.url()} ${errors}`);
    await context.close();
    for (const more of [{ reducedMotion: 'reduce' }, { javaScriptEnabled: false }]) { const calm = await open({ viewport: { width: 390, height: 844 }, ...more }, 'robot/'); is(!(await calm.page.isVisible('#stills')), `${engine}: no button where nothing moves anyway ${JSON.stringify(more)}`); await calm.context.close(); }
  }
  { // The worked example: from a statement to its sentence in the passage and back, by keyboard and without a script
    const { page, context } = await open({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false }, 'tour/');
    for (const [n, words] of [[1, 'to Friday 26 March 2027'], [2, 'two weeks later']]) {
      await page.focus(`#statement-${n} .cite`); await page.keyboard.press('Enter'); const at = page.locator('.trace blockquote :target');
      is(await at.count() === 1 && (await at.innerText()).includes(words) && await at.isVisible(), `${engine}: statement ${n} leads to its sentence`, page.url());
      await at.focus(); await page.keyboard.press('Enter'); is(page.url().endsWith(`#statement-${n}`), `${engine}: and the sentence back to statement ${n}`, page.url());
    }
    is((await page.innerText('.trace figcaption')).startsWith('Illustration.'), `${engine}: the example is marked as an illustration`); await context.close();
  }
  // The guide of the tour: list, Back, Next, keyboard and direct link show the same pose and caption, with and without scripts and motion
  for (const more of [{}, { javaScriptEnabled: false }, { reducedMotion: 'reduce', viewport: { width: 390, height: 844 } }]) {
    const { page, context, errors } = await open({ viewport: { width: 1280, height: 900 }, ...more }, 'tour/'), name = `${engine}: tour ${JSON.stringify(more)}`;
    const places = ['find-a-passage-in-your-documents', 'choose-a-model', 'approve-an-action-on-your-mac'], pose = (i) => page.locator(`#${places[i]} + .pose`);
    const shows = async (i, how) => {
      await page.waitForURL(`**/tour/#${places[i]}`); await page.waitForTimeout(50); const h = await page.locator(`#${places[i]}`).boundingBox(), p = await pose(i).boundingBox(), height = page.viewportSize().height;
      is(h.y >= 0 && p.y + p.height <= height && (await pose(i).innerText()).startsWith(`${i + 1} of 3`), `${name}, ${how}: chapter ${i + 1} with its pose and caption is in view`, `${h.y} ${p.y}`);
    };
    const enter = async (link) => { await link.focus(); await page.keyboard.press('Enter'); };
    for (const i of [0, 1, 2]) { await page.click(`.guide li:nth-child(${i + 1}) a`); await shows(i, 'list'); await page.goto(`${base}tour/#${places[i]}`); await shows(i, 'direct link'); }
    const steps = page.locator('.steps'); await page.goto(`${base}tour/#${places[0]}`);
    await steps.nth(0).getByText('Next').click(); await shows(1, 'Next'); await enter(steps.nth(1).getByText('Next')); await shows(2, 'Next by keyboard');
    await steps.nth(2).getByText('Back').click(); await shows(1, 'Back'); await enter(steps.nth(1).getByText('Back')); await shows(0, 'Back by keyboard'); await page.goBack();
    // The browser's own Back returns to where the reader was: at the top of chapter 2 or at its links.
    await page.waitForURL(`**/tour/#${places[1]}`); await page.waitForTimeout(200);
    is(await page.evaluate((id) => [document.querySelector(`#${id} + .pose`), document.querySelectorAll('.steps')[1]].some((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), places[1]), `${name}: the browser’s own Back returns to chapter 2`);
    const moves = await page.evaluate(() => [...document.querySelectorAll('.guide *, .pose *, .steps *')].some((e) => { const s = getComputedStyle(e); return s.animationName !== 'none' || (e.closest('.pose') && s.transitionDuration !== '0s'); }) || getComputedStyle(document.documentElement).scrollBehavior !== 'auto').catch(() => false);
    is(!moves && !errors.length, `${name}: nothing moves by itself, scrolling is the browser’s own`, errors.join()); await context.close();
  }
  if (site.mascot.shown) { // The mascot's outline at thumbnail size: three separate fins above the cube, and the test notices when one is missing
    const page = await browser.newPage(), icon = readFileSync(new URL('../assets/icon.svg', import.meta.url), 'utf8'), fins = icon.match(/<path d="M(?:8\.6|16\.5|22) [^>]*>/g); is(fins.length === 3, `${engine}: the icon has three fins`);
    const separate = (svg, size) => page.evaluate(async ([s, n]) => {
      const i = new Image(); i.src = `data:image/svg+xml,${encodeURIComponent(s.replace('<svg ', `<svg width="${n}" height="${n}" `))}`; await i.decode();
      const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(i, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data;
      const rows = Array.from({ length: Math.floor(n * 0.32) }, (_, y) => Array.from({ length: n }, (_, q) => (d[(y * n + q) * 4 + 3] > 127 ? '#' : ' ')).join('')); return Math.max(...rows.map((r) => r.match(/#+/g)?.length ?? 0));
    }, [svg, size]);
    for (const size of [24, 32]) { is(await separate(icon, size) === 3, `${engine}: three separate fins at ${size} px`); for (const f of fins) is(await separate(icon.replace(f, ''), size) < 3, `${engine}: a missing fin is noticed at ${size} px`); }
    await page.close();
  }
  { // The open menu of a phone passes the same rules
    const { page, context } = await open({ viewport: { width: 390, height: 844 } }, 'models/', 'models'); await page.click('.menu-button'); await page.evaluate(axe);
    const found = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: tags })).violations.map((v) => `${v.id} ${v.nodes[0].target}`), TAGS); is(!found.length, `${engine}: accessibility of the open menu`, found.join()); await context.close();
  }
  /** The largest difference between two screenshots, 0 to 255. */
  const apart = async (a, b) => {
    const page = await browser.newPage(), far = await page.evaluate(async (both) => {
      const [x, y] = await Promise.all(both.map(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; }));
      let most = x.length === y.length ? 0 : 255; for (let i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - y[i])); return most;
    }, [a, b].map((s) => s.toString('base64'))); await page.close(); return far;
  };
  if (site.mascot.shown) for (const [width, height] of [[375, 812], [1440, 900]]) for (const colorScheme of ['light', 'dark']) { // The mascot unfolds: only after a click, and only as an extra
    const at = `${engine} ${width} ${colorScheme} motion`, { page, context, errors } = await open({ viewport: { width, height }, colorScheme }, 'robot/'), asked = [];
    page.on('request', (r) => asked.push(r.url())); await page.waitForLoadState('networkidle');
    await page.evaluate(() => { window.moved = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.moved += e.value; }).observe({ type: 'layout-shift', buffered: true }); }).catch(() => {});
    const boxes = () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.scene-awake, .scene-awake img, .scene-awake .button:not([hidden]), .glance, h2')].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y + scrollY, b.width, b.height].map(Math.round); })));
    const scene = page.locator('.scene-awake'), button = page.locator('#unfold');
    is(await button.isVisible() && !asked.some((u) => u.includes('unfold-')) && !(await page.locator('canvas:not(.alive)').count()), `${at}: nothing moves or loads before the click`);
    const over = await page.evaluate(() => { const b = document.querySelector('#unfold').getBoundingClientRect(); return [...document.querySelectorAll('.scene-awake .scene-text > *')].some((e) => { const t = e.getBoundingClientRect(); return t.right > b.left && t.left < b.right && t.bottom > b.top && t.top < b.bottom; }); });
    is(!over, `${at}: the button covers no text`);
    await button.scrollIntoViewIfNeeded(); await page.mouse.move(0, 0); const before = await boxes(), still = await scene.screenshot(), top = await page.evaluate(() => scrollY);
    await button.focus(); await page.keyboard.press('Enter'); await page.waitForSelector('canvas:not(.alive)');
    const same = await page.evaluate(() => { const [a, b] = ['.scene-awake img', 'canvas:not(.alive)'].map((s) => document.querySelector(s).getBoundingClientRect()); return ['x', 'y', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) < 1); });
    is(same && await boxes() === before, `${at}: it plays exactly over the picture, nothing shifts`);
    await page.waitForTimeout(600); const folded = await scene.screenshot(); if (pictures) await scene.screenshot({ path: path.join(pictures, `${engine}-${width}-${colorScheme}-folded.png`) });
    is(!folded.equals(still), `${at}: he folds up`);
    await page.waitForSelector('canvas:not(.alive)', { state: 'detached', timeout: 6000 });
    is(await boxes() === before && await page.evaluate(() => scrollY) === top && await page.evaluate(() => document.activeElement.id) === 'unfold', `${at}: it ends on the still picture, focus and place on the page stay`);
    await page.evaluate(() => document.activeElement.blur()); const far = await apart(still, await scene.screenshot()); is(far <= 1, `${at}: the end is the still picture (no dot differs by more than 1 of 255)`, `${far}`);
    is(asked.filter((u) => u.includes('unfold-')).length === 1 && asked.every((u) => u.startsWith(base)), `${at}: one file, from this website`, asked.join());
    is(await page.evaluate(() => window.moved) === 0, `${at}: no layout shift`); await context.close();
  }
  if (site.mascot.shown) { // Without screenshots, because taking one puts a style into the page, which WebKit reports
    const { page, context, errors } = await open({ viewport: { width: 1440, height: 900 } }, 'robot/'); await page.click('#unfold'); await page.waitForSelector('canvas:not(.alive)'); await page.waitForSelector('canvas:not(.alive)', { state: 'detached' });
    is(!errors.length, `${engine}: the motion runs without an error`, errors.join()); await context.close();
  }
  if (!site.mascot.shown) for (const more of [{}, { javaScriptEnabled: false }, { reducedMotion: 'reduce' }]) for (const [width, height] of [[375, 812], [1440, 900]]) { // Without him nothing moves: the four parts stand below each other with their pictures, the same for everyone
    const { page, context, errors } = await open({ viewport: { width, height }, ...more }, ''), at = `${engine} ${width} ${JSON.stringify(more)}, without the mascot`;
    is(await page.locator('.world .part:visible').count() === 4 && await page.locator('.world .part img').count() === 4 && !(await page.locator('main button:visible, canvas').count()) && await page.isVisible('text=Get DENBOX AI') && !errors.length, `${at}: four pictures, no button without a use`, errors.join()); await context.close();
  }
  if (site.mascot.shown) { // With Reduce Motion, and when the file does not come
    const { page, context } = await open({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, 'robot/');
    is(!(await page.isVisible('#unfold')) && await page.isVisible('.scene-awake img'), `${engine}: with Reduce Motion there is only the still picture`); await context.close();
    const none = await open({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false }, 'robot/');
    is(!(await none.page.isVisible('#unfold')) && await none.page.isVisible('.scene-awake img') && await none.page.isVisible('text=Chat with him in the app'), `${engine}: without scripts there is only the still picture`); await none.context.close();
    const lost = await open({ viewport: { width: 1440, height: 900 } }, 'robot/'); await lost.page.route('**/mascot-unfold-*', (r) => r.abort());
    await lost.page.click('#unfold'); await lost.page.waitForSelector('text=Try again');
    is(!(await lost.page.locator('canvas:not(.alive)').count()) && await lost.page.isVisible('.scene-awake img'), `${engine}: if the file does not load, the still picture stays and the button says so`); await lost.context.close();
  }
  { // Help: the search lists what fits, sends nothing, hides no answer
    const { page, context, errors } = await open({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' }, 'help/'), asked = []; await page.waitForLoadState('networkidle');
    page.on('request', (r) => { if (![`${base}assets/icon.svg`, `${base}assets/mascot-icon-32.png`].includes(r.url())) asked.push(r.url()); }); // Chrome asks for the icon of the page late
    const all = await page.locator('main h3').count(), field = page.locator('#help-search input'), first = page.locator('#help-search li a').first();
    for (const [question, id] of [['How do I install a model for the first time?', 'set-up-a-model'], ['why is it so slow', 'answers-are-slow'], ['It cannot click buttons in other apps, is a permission missing?', 'it-cant-press-anything-in-another-app'], ['My model download failed', 'the-download-stopped'], ['the app crashed, are my chats lost?', 'the-app-closed-by-itself']]) {
      await field.fill(question); is(await first.getAttribute('href') === `#${id}`, `${engine}: help answers "${question}"`, await first.getAttribute('href'));
    }
    is(/^\d answers, the best first$/.test(await page.innerText('#help-search .count')) && await page.locator('main h3:visible').count() === all, `${engine}: the search says how many fit, and all answers stay on the page`);
    await page.evaluate(axe); const found = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: tags })).violations.map((v) => `${v.id} ${v.nodes[0].target}`), TAGS); is(!found.length, `${engine}: accessibility of the search with results`, found.join());
    await field.focus(); if (engine === 'webkit') await first.focus(); else { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement.tagName) === 'BUTTON') await page.keyboard.press('Tab'); }
    await page.keyboard.press('Enter'); await page.waitForFunction(() => location.hash === '#the-app-closed-by-itself');
    is(await page.evaluate(() => { const y = document.getElementById('the-app-closed-by-itself').getBoundingClientRect().top; return y >= 0 && y < innerHeight; }), `${engine}: a result opened with the keyboard shows its answer`);
    await field.fill('zebra'); is((await page.innerText('#help-search .count')).startsWith('No answer') && !(await page.locator('#help-search li').count()), `${engine}: the search says when nothing fits`);
    await page.click('#help-search button'); is(await field.inputValue() === '' && await page.evaluate(() => document.activeElement.type) === 'search', `${engine}: clearing the search puts the focus back`);
    is(!asked.length && !errors.length, `${engine}: the search sends nothing`, [...asked, ...errors].join()); await context.close();
    const plain = await open({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }, 'help/'); is(!(await plain.page.isVisible('#help-search')) && await plain.page.locator('main h3:visible').count() === all && await plain.page.locator('.often a:visible').count() === 6, `${engine}: without scripts every answer can be read`); await plain.context.close();
  }
  { // A first visit without JavaScript: home, compatibility, download
    const { page, context } = await open({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }, '');
    await page.click('main >> text=Check your Mac first'); is(page.url() === base + 'compatibility/', `${engine}: home leads to compatibility`);
    await page.click('main a[href$="fit/"]'); is(page.url() === base + 'fit/' && !(await page.isVisible('#calculator')) && (await page.innerText('main')).includes('needs JavaScript') && /16.GB\+/.test(await page.innerText('.cases')), `${engine}: compatibility leads to the usual cases, which answer without scripts`);
    await page.click('.menu-button'); await page.click('header a[href$="models/"]'); is(page.url() === base + 'models/', `${engine}: the phone menu leads to the models`);
    is(await page.locator('.model').count() === await page.locator('.model:visible').count() && !(await page.locator('#model-filter').isVisible()), `${engine}: without scripts all models are there and no filter`);
    is(!(await page.locator('#main-menu').isVisible()), `${engine}: the phone menu is closed at first`);
    await page.click('.menu-button'); await page.click('header a[href$="downloads/"]');
    const y = async (s) => (await page.locator(s).first().boundingBox())?.y ?? NaN;
    const button = await page.locator('.box-main .button').count();
    if (button) is(await y('.box-main .warning') < await y('.box-main .button'), `${engine}: the warning stands before the download button`);
    const windows = page.locator('section[aria-labelledby="dl-windows"]'), said = await windows.innerText();
    is(['It is not signed. Windows warns before running it.', 'Smart App Control blocks it.', 'on no real PC'].every((s) => said.includes(s)) && await windows.locator('a[href*="/releases/download/"]').count() === 2 && await y('section[aria-labelledby="dl-windows"] .warning') < await y('section[aria-labelledby="dl-windows"] .button'), `${engine}: the box for Windows has its warnings before its two files`);
    is(await y('.box-main .button') < await y('#dl-windows') && !/\.dmg|for Mac\b/.test(said) && (await windows.locator('a[href*="/releases/download/"]').allInnerTexts()).every((t) => / for Windows /.test(t)), `${engine}: the files for Mac and Windows are apart and say what they are for`);
    await page.reload(); is(await page.locator('h1').innerText() === 'Downloads', `${engine}: a nested page can be reloaded`);
    await context.close();
  }
  await browser.close();
}
server.close();
if (axeOff) console.log('LEFT OUT: the accessibility rules of axe-core, because AXE=off');
console.log(failed.length ? `${failed.length} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exit(failed.length ? 1 : 0);
