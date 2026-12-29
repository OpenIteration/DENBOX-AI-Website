// Draws the still pictures of the 3D example, assets/lamp-*.webp, with the example itself: ray traced, light and dark, 1600 and 800 wide.
//   node tools/stage.mjs && node tools/lampstill.mjs     needs an installed Google Chrome (or CHROME=<path>). Nothing appears on the screen.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSite } from './lib/address.mjs';
import { serve } from './preview.mjs';

/** A WebP without the notes a program adds: the colour profile and everything else that is not the picture. */
function plain(b) {
  const parts = []; for (let at = 12; at + 8 <= b.length;) { const size = b.readUInt32LE(at + 4), end = at + 8 + size + (size & 1); if (['VP8 ', 'VP8L'].includes(b.toString('latin1', at, at + 4))) parts.push(b.subarray(at, end)); at = end; }
  if (parts.length !== 1) throw new Error('not a plain WebP picture'); const head = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1'); head.writeUInt32LE(4 + parts[0].length, 4); return Buffer.concat([head, parts[0]]);
}
const root = fileURLToPath(new URL('..', import.meta.url)), server = await serve(path.join(root, 'build/site')), page = `http://127.0.0.1:${server.address().port}${readSite().base}scene/`, home = mkdtempSync(path.join(tmpdir(), 'lamp-'));
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-mock-keychain', '--no-first-run', '--use-mock-keychain', '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank'], { env: { ...process.env, HOME: home }, stdio: ['ignore', 'ignore', 'pipe'] });
try {
  const socket = new WebSocket(await new Promise((ok, no) => { let heard = ''; chrome.on('error', no); chrome.stderr.on('data', (d) => { const at = /listening on (ws:\S+)/.exec(heard += d); if (at) ok(at[1]); }); setTimeout(() => no(new Error('Chrome did not start')), 20_000).unref(); }));
  await new Promise((ok) => { socket.onopen = ok; });
  const waiting = new Map(); let count = 0; socket.onmessage = (e) => { const m = JSON.parse(e.data), w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); if (m.error) w[1](new Error(m.error.message)); else w[0](m.result); };
  const send = (method, params = {}, sessionId) => new Promise((...w) => { waiting.set(++count, w); socket.send(JSON.stringify({ id: count, method, params, sessionId })); });
  for (const look of ['light', 'dark']) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), say = (m, p) => send(m, p, sessionId), ask = async (x) => (await say('Runtime.evaluate', { expression: x, awaitPromise: true })).result.value;
    const until = async (x) => { for (let i = 0; i < 3000; i++) { if (await ask(x)) return; await new Promise((ok) => setTimeout(ok, 100)); } throw new Error(`${look}: waited too long for ${x}`); };
    await say('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 2, mobile: false }); await say('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: look }] });
    await say('Page.navigate', { url: page }); await until("document.readyState === 'complete' && !document.getElementById('lamp-start').hidden"); await ask("document.getElementById('lamp-start').click()"); await until("!document.getElementById('lamp-panel').hidden");
    await ask("{ const s = document.getElementById('lamp-stage'); s.style.cssText = 'width:800px;height:600px;max-height:none;border-radius:0;box-shadow:none'; for (const x of [...s.querySelectorAll('div'), document.getElementById('lamp-view')]) x.style.visibility = 'hidden'; document.querySelector('[value=traced]').click(); document.activeElement.blur(); }");
    await until("/[Dd]one after/.test(document.getElementById('lamp-samples').textContent)");
    const [x, y] = JSON.parse(await ask("{ const r = document.getElementById('lamp-stage').getBoundingClientRect(); JSON.stringify([r.x + scrollX, r.y + scrollY]) }"));
    for (const wide of [1600, 800]) { const { data } = await say('Page.captureScreenshot', { format: 'webp', quality: wide === 1600 ? 80 : 84, captureBeyondViewport: true, clip: { x, y, width: 800, height: 600, scale: wide / 1600 } }), bytes = plain(Buffer.from(data, 'base64')); writeFileSync(path.join(root, `assets/lamp-${look}-${wide}.webp`), bytes); console.log(`lamp-${look}-${wide}.webp: ${Math.round(bytes.length / 1000)} kB`); }
    await send('Target.closeTarget', { targetId });
  }
  await send('Browser.close').catch(() => {});
} finally { chrome.kill(); server.close(); server.closeAllConnections(); await new Promise((ok) => setTimeout(ok, 400)); rmSync(home, { recursive: true, force: true, maxRetries: 5 }); }
