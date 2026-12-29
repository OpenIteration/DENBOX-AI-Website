// What a file of the 3D engine may do, and which of them the example needs. The engine comes from the repository of the app, see tools/scene.mjs.
const LINE = /^import ?\{[^{}'";]*\} ?from '\.\/([a-z_]+\.mjs)';$/;
const bare = (text) => text.replace(/\/\*[^]*?\*\//g, '').replace(/(^|[\s;{}(),])\/\/.*$/gm, '$1');
/** Names of the modules that a file takes functions from. folder: "scene/" for a file that stands one folder higher. */
export const takes = (text, folder = '') => [...text.matchAll(/^import ?\{[^{}'";]*\} ?from '\.\/((?:scene\/)?[a-z_]+\.mjs)';$/gm)].map((m) => m[1]).filter((n) => n.startsWith(folder)).map((n) => n.slice(folder.length)).filter((n) => !n.includes('/'));
/** The files that these need, with those that they need in turn, sorted by name. */
export function needed(files, first) {
  const found = new Set(), add = (n) => { if (found.has(n)) return; if (!files[n]) throw new Error(`assets/scene/${n} is missing. node tools/scene.mjs <folder of the app> copies the engine`); found.add(n); takes(files[n]).forEach(add); };
  first.forEach(add); return [...found].sort();
}
/** The engine draws and computes. It asks no server, stores nothing, writes no markup and runs no text as a program. */
export function judgeEngine(files) {
  const bad = [];
  for (const [n, text] of Object.entries(files)) {
    const need = (ok, m) => { if (!ok) bad.push(`scene/${n}: ${m}`); }, code = bare(text);
    need(/^[a-z_]+\.mjs$/.test(n), 'name'); need(Buffer.byteLength(text) <= 400_000, 'larger than 400 kB');
    for (const l of code.split('\n').filter((x) => /^\s*import\b(?!\s*[:=.(])/.test(x))) { const from = LINE.exec(l.trim())?.[1]; need(from && files[from], `takes something from elsewhere: ${l.trim().slice(0, 80)}`); }
    need(!/\bimport\s*[(.]/.test(code), 'loads something later');
    const w = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|Worker|SharedWorker|localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML|outerHTML|insertAdjacentHTML|document\.write|srcdoc)\b|\beval\s*\(|\bnew Function\b|\bwindow\.open\b|\b(?:window|document|globalThis|self)\.location\b|(?<!\()\blocation\s*[.=]/.exec(code)?.[0];
    need(!w, `may send, store, load or run something: ${w}`);
    const at = /https?:\/\/(?!www\.w3\.org\/(?:2000\/svg|1999\/xhtml)\b)[^\s'"`]*/.exec(code)?.[0]; need(!at, `names an address: ${at}`);
  }
  return bad;
}
