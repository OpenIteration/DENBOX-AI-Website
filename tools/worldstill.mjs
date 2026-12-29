// Draws the still pictures of the world on the home page, assets/world-*.webp and assets/mascot-world-*.webp, with the world itself: one wide and one tall picture for each part.
//   node tools/stage.mjs && node tools/worldstill.mjs     needs an installed Google Chrome (or CHROME=<path>). Nothing appears on the screen.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSite } from './lib/address.mjs';
import { pictureOf } from './lib/world.mjs';
import { serve } from './preview.mjs';

// Where on the way each part looks best, and at which moment. The robot has been awake for ten seconds: he stands and waves.
const PLACES = { mountains: [0, 3.9], chat: [0.302, 9], documents: [0.392, 7], rings: [0.555, 7], robot: [0.95, 20] }, SIZES = { wide: [1600, 900], tall: [780, 1200] }, MOST = 78_000, FIRST = 58_000; // the tall mountains are the first thing a phone loads
/** A WebP without the notes a program adds: the colour profile and everything else that is not the picture. */
function plain(b) {
  const parts = []; for (let at = 12; at + 8 <= b.length;) { const size = b.readUInt32LE(at + 4), end = at + 8 + size + (size & 1); if (['VP8 ', 'VP8L'].includes(b.toString('latin1', at, at + 4))) parts.push(b.subarray(at, end)); at = end; }
  if (parts.length !== 1) throw new Error('not a plain WebP picture'); const head = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1'); head.writeUInt32LE(4 + parts[0].length, 4); return Buffer.concat([head, parts[0]]);
}
const root = fileURLToPath(new URL('..', import.meta.url)), server = await serve(path.join(root, 'build/site')), page = `http://127.0.0.1:${server.address().port}${readSite().base}`, home = mkdtempSync(path.join(tmpdir(), 'world-'));
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-mock-keychain', '--password-store=basic', '--no-first-run', '--use-angle=metal', '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank'], { env: { ...process.env, HOME: home }, stdio: ['ignore', 'ignore', 'pipe'] });
try {
  const socket = new WebSocket(await new Promise((ok, no) => { let heard = ''; chrome.on('error', no); chrome.stderr.on('data', (d) => { const at = /listening on (ws:\S+)/.exec(heard += d); if (at) ok(at[1]); }); setTimeout(() => no(new Error('Chrome did not start')), 20_000).unref(); }));
  await new Promise((ok) => { socket.onopen = ok; });
  const waiting = new Map(); let count = 0; socket.onmessage = (e) => { const m = JSON.parse(e.data), w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); if (m.error) w[1](new Error(m.error.message)); else w[0](m.result); };
  const send = (method, params = {}, sessionId) => new Promise((...w) => { waiting.set(++count, w); socket.send(JSON.stringify({ id: count, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), say = (m, p) => send(m, p, sessionId);
  const ask = async (x) => { const r = await say('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  // A page of the website with its own rules, but not the home page, whose world would run at the same time.
  await say('Page.enable'); await say('Page.navigate', { url: `${page}?still` }); for (let i = 0; i < 100 && !await ask("document.readyState === 'complete' && !!document.getElementById('world')"); i++) await new Promise((ok) => setTimeout(ok, 100));
  await ask(`(async () => { const at = '${page}assets/', { createWorld } = await import(at + 'world/engine.mjs'), canvas = document.createElement('canvas'), w = createWorld(canvas, { keep: true }); for (const n of ['mountain', 'dome', 'snow', 'crystals', 'rings', 'room', 'grains']) { const m = await import(at + 'world/' + n + '.mjs'); await m.ready?.(document.getElementById('world').dataset.model); w.add(m.default); }
    window.shot = (p, t, W, H, q) => { w.size(W * 2, H * 2); const him = w.parts.at(-1); for (let s = t - 2; s <= t + 1e-6; s += 1 / 30) w.draw({ p, time: s, step: 1 / 30, still: true, ratio: 2, lift: him.lift, spot: him.spot, wake: p > 0.9 ? [t - 10.2, 1] : null }); const small = document.createElement('canvas'); small.width = W; small.height = H; const pen = small.getContext('2d'); pen.imageSmoothingQuality = 'high'; pen.drawImage(canvas, 0, 0, W, H); return q.map((x) => small.toDataURL('image/webp', x).split(',')[1]); }; })()`);
  for (const [name, [p, t]] of Object.entries(PLACES)) for (const [cut, [w, h]] of Object.entries(SIZES)) {
    const tries = (await ask(`window.shot(${p}, ${t}, ${w}, ${h}, [0.86, 0.8, 0.74, 0.68, 0.6, 0.5, 0.4, 0.3])`)).map((x) => plain(Buffer.from(x, 'base64'))), best = tries.find((b) => b.length <= (name === 'mountains' && cut === 'tall' ? FIRST : MOST)); if (!best) throw new Error(`${name} ${cut}: ${tries.at(-1).length} bytes at the least`);
    const file = pictureOf(name, cut); writeFileSync(path.join(root, 'assets', file), best); console.log(file, best.length);
  }
  await send('Browser.close').catch(() => {});
} finally { chrome.kill(); server.close(); server.closeAllConnections(); await new Promise((ok) => setTimeout(ok, 400)); rmSync(home, { recursive: true, force: true, maxRetries: 5 }); }
