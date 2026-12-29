// What a file of the 3D engine may do, and which of them the example needs. The engine comes from the repository of the app, see tools/scene.mjs.
// And what the parts of the world on the home page may do. They are ours, and they may do even less.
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

/** Where the world begins, and the one file outside its folder that it takes: the reader of his 3D model. */
export const WORLD = { first: 'start.mjs', reader: '../model.mjs' };
/** The one thing the world may load: his 3D model, whose address stands in the page. The page's own rules allow this website only. */
const MODEL = { file: 'grains.mjs', call: "await fetch(address, { credentials: 'omit', redirect: 'error' })" };
/**
 * The parts of the world draw, compute and make sound. Files: { name in assets/world/: text }. They take functions from each other and from the reader, in lines of their own.
 * No server but the one call above, nothing stored, no markup, no picture, no address. The only element they make is a <span> for letters that tumble into place.
 */
export function judgeWorld(files) {
  const bad = [], used = new Set(), FROM = /^import (?:\{ ?[\w, ]+ ?\}|[a-z]+) from '(\.\/[a-z]+\.mjs|\.\.\/model\.mjs)';$/;
  const add = (n) => { if (used.has(n) || !files[n]) return; used.add(n); for (const l of files[n].split('\n')) { const from = FROM.exec(l)?.[1]; if (from?.startsWith('./')) add(from.slice(2)); } };
  add(WORLD.first); if (Object.keys(files).length && !files[WORLD.first]) bad.push(`world/${WORLD.first}: missing`);
  for (const [n, text] of Object.entries(files)) {
    const need = (ok, m) => { if (!ok) bad.push(`world/${n}: ${m}`); };
    need(/^[a-z]+\.mjs$/.test(n), 'name'); need(used.has(n), 'a script that no page names'); need(Buffer.byteLength(text) <= 40_000, 'larger than 40 kB');
    let code = bare(text).split('\n').filter((l) => { const from = FROM.exec(l)?.[1]; return !(from && (from === WORLD.reader || files[from.slice(2)])); }).join('\n');
    if (n === MODEL.file) code = code.replace(MODEL.call, '');
    const w = /\b(?:import|fetch|XMLHttpRequest|WebSocket|WebTransport|RTCPeerConnection|EventSource|sendBeacon|importScripts|Worker|SharedWorker|eval|Function|localStorage|sessionStorage|indexedDB|caches|cookie|innerHTML|outerHTML|insertAdjacentHTML|srcdoc|navigator|getUserMedia|decodeAudioData|clipboard)\b|\b(?:open|write)\s*\(|\b(?:window|document|globalThis|self)\s*\.\s*location\b|(?<!\()\blocation\s*[.=]|https?:/.exec(code)?.[0];
    need(!w, `may send, store or load something: ${w}`);
    need(!/\bImage\b|\.src(?:set)?\b|\.href\b|createElement(?:NS)?\((?!'span'\))/.test(code), 'only the motion of the robot may load pictures');
  }
  return bad;
}
