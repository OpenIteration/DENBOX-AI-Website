// Weight and drawing cost of every page, on the size of a phone, with a slowed processor and network. Fails when a page misses LIMITS.
//   node tools/stage.mjs && WEB_TOOLS=<folder with playwright> node test/weight.mjs [folder] [--runs 5] [--write figures.json]
// This is Chrome on the computer that runs it, not a phone. The slowing makes figures comparable with each other, not with a real device.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { QUIET } from './engines.mjs';
import { readSite } from '../tools/lib/address.mjs';
import { serve } from '../tools/preview.mjs';

const { chromium } = createRequire(process.env.WEB_TOOLS ? path.join(process.env.WEB_TOOLS, 'x.js') : import.meta.url)('playwright');
/** The same for every measurement: the slow 4G of Lighthouse, and a processor at a quarter of its speed. */
export const PROFILE = { width: 390, height: 844, density: 3, cpu: 4, latency: 562.5, down: 1474.56, up: 675 };
/** The first view: kB that travel, milliseconds to the largest thing on the screen, layout shift also while scrolling to the end, milliseconds of blocked input. laterKB: everything that comes after the first view while somebody reads to the end, the 3D world and the living mascot for the most part. */
export const LIMITS = { kB: 100, laterKB: 700, largest: 2500, shift: 0.01, blocked: 200 };
const { alive } = JSON.parse(readFileSync(new URL('../data/media.json', import.meta.url))), HIS = new Set(alive ? [alive.file, 'living.mjs', ...alive.scripts] : []), later = (u) => u.includes('/assets/world/') || HIS.has(u.split('/').at(-1)); // the 3D world of the home page comes after the first view, like him
const given = process.argv.slice(2), option = (n, or) => given.includes(n) ? given[given.indexOf(n) + 1] : or, runs = Number(option('--runs', 5)), folder = given[0]?.startsWith('--') || !given[0] ? 'build/site' : given[0];
const site = readSite(), server = await serve(folder, { gzip: true }), base = `http://127.0.0.1:${server.address().port}${site.base}`, middle = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const WATCH = () => { window.seen = { largest: 0, what: '', shift: 0, moved: [], blocked: 0 }; const watch = (type, f) => new PerformanceObserver((l) => l.getEntries().forEach(f)).observe({ type, buffered: true });
  watch('largest-contentful-paint', (e) => { seen.largest = e.startTime; seen.what = e.element ? `${e.element.tagName.toLowerCase()}${e.element.className ? `.${e.element.className}` : ''}` : ''; });
  watch('layout-shift', (e) => { if (!e.hadRecentInput) { seen.shift += e.value; seen.moved.push(...e.sources.map((s) => s.node?.nodeType === 1 ? `${s.node.tagName.toLowerCase()}${s.node.id ? `#${s.node.id}` : s.node.className ? `.${s.node.className}` : ''}` : '')); } });
  watch('longtask', (e) => { seen.blocked += Math.max(0, e.duration - 50); }); };

const browser = await chromium.launch({ channel: 'chrome', args: QUIET }), figures = {}; let failed = 0;
for (const p of site.pages.filter((x) => !x.hidden)) {
  const all = [];
  for (let i = 0; i < runs; i++) {
    const context = await browser.newContext({ viewport: { width: PROFILE.width, height: PROFILE.height }, deviceScaleFactor: PROFILE.density, isMobile: true, hasTouch: true }), page = await context.newPage(), cdp = await context.newCDPSession(page);
    const asked = new Map(); let bytes = 0, his = 0; // his: the living mascot, who comes only after the page has loaded
    await cdp.send('Network.enable'); await cdp.send('Performance.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    cdp.on('Network.requestWillBeSent', (e) => asked.set(e.requestId, e.request.url)); cdp.on('Network.loadingFinished', (e) => { if (asked.get(e.requestId)?.startsWith('http')) { bytes += e.encodedDataLength; if (later(new URL(asked.get(e.requestId)).pathname)) his += e.encodedDataLength; } });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: PROFILE.latency, downloadThroughput: PROFILE.down * 125, uploadThroughput: PROFILE.up * 125 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: PROFILE.cpu });
    await page.addInitScript(WATCH); await page.goto(base + p.path, { waitUntil: 'load' }); await page.waitForTimeout(700);
    const files = [...asked.values()].filter((u) => u.startsWith('http') && !later(u)).length, first = bytes - his, seen = await page.evaluate(() => ({ ...window.seen, first: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0 }));
    const cost = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    // Read on to the end as a person does: pictures further down must have their place already.
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
    // The living mascot starts when somebody wakes him. Do that and wait until everything of him is there.
    if (await page.locator('canvas.alive').count()) { await page.locator('.scene-awake picture').scrollIntoViewIfNeeded(); await page.locator('#alive').click(); await page.locator('canvas.alive').waitFor({ timeout: 30_000 }); }
    // The world comes by itself. Wait for the picture and for the model of the robot, which is the largest part of it.
    if (await page.locator('#world[data-model]').count()) { await page.locator('.world-view.here').waitFor({ timeout: 30_000 }); for (let n = 0; n < 60 && ![...asked.values()].some((u) => u.endsWith('.glb')); n++) await page.waitForTimeout(100); await page.waitForLoadState('networkidle'); }
    await page.waitForTimeout(900);
    const end = await page.evaluate(() => ({ shift: window.seen.shift, moved: window.seen.moved, blocked: window.seen.blocked }));
    all.push({ files, kB: first / 1000, wholePageKB: bytes / 1000, laterKB: (bytes - first) / 1000, first: seen.first, largest: seen.largest, what: seen.what, shift: end.shift, moved: [...new Set(end.moved)], blocked: end.blocked, script: cost.ScriptDuration * 1000, layout: cost.LayoutDuration * 1000, style: cost.RecalcStyleDuration * 1000, nodes: cost.Nodes });
    await context.close();
  }
  const f = Object.fromEntries(Object.keys(all[0]).map((k) => [k, typeof all[0][k] === 'number' ? Number(middle(all.map((r) => r[k])).toFixed(k === 'shift' ? 4 : k === 'kB' || k === 'wholePageKB' || k === 'laterKB' ? 1 : 0)) : all.at(-1)[k]])); f.worstShift = Number(Math.max(...all.map((r) => r.shift)).toFixed(4));
  f.moved = [...new Set(all.flatMap((r) => r.moved))]; figures[p.id] = f;
  const bad = [f.kB > LIMITS.kB && 'too heavy', f.laterKB > LIMITS.laterKB && 'too heavy after the first view', f.largest > LIMITS.largest && 'the largest part comes too late', f.worstShift > LIMITS.shift && `moves: ${f.moved.join(', ')}`, f.blocked > LIMITS.blocked && 'blocks the input'].filter(Boolean); if (bad.length) failed++;
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${p.id.padEnd(13)} ${String(f.files).padStart(2)} files ${f.kB.toFixed(1).padStart(6)} kB (to the end ${f.wholePageKB.toFixed(1)}), first ${f.first} ms, largest ${f.largest} ms (${f.what}), shift ${f.shift} (worst ${f.worstShift}), blocked ${f.blocked} ms, script ${f.script}, style ${f.style}, layout ${f.layout} ms${bad.length ? `: ${bad.join('; ')}` : ''}`);
}
const on = { computer: `${os.cpus()[0].model}, ${Math.round(os.totalmem() / 2 ** 30)} GB, macOS ${process.platform === 'darwin' ? createRequire(import.meta.url)('node:child_process').execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim() : os.release()}`, browser: `Chrome ${browser.version()}`, phone: false, profile: PROFILE, runs, limits: LIMITS };
if (option('--write')) writeFileSync(option('--write'), `${JSON.stringify({ ...on, pages: figures }, null, 1)}\n`);
await browser.close(); server.close(); server.closeAllConnections();
console.log(`${on.computer}, ${on.browser}, not a real phone. Middle of ${runs} runs each. ${failed ? `${failed} pages miss a limit` : 'All pages keep the limits'}`); process.exit(failed ? 1 : 0);
