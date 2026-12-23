// Local preview that behaves like GitHub Pages: folders open their index.html, missing addresses get 404.html.
//   node tools/preview.mjs [folder] [port]     default: build/site 8471
import { createServer } from 'node:http';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { readSite } from './lib/address.mjs';

const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', xml: 'application/xml', txt: 'text/plain; charset=utf-8', mp4: 'video/mp4', webm: 'video/webm', m4a: 'audio/mp4', glb: 'model/gltf-binary', vtt: 'text/vtt; charset=utf-8', json: 'application/json', xml: 'application/xml', txt: 'text/plain; charset=utf-8' };

export function serve(folder, { base = readSite().base, port = 0, gzip = false } = {}) {
  const top = path.resolve(folder);
  // Capital letters count, as on GitHub Pages. The disk of a Mac would let them pass.
  const exact = (f) => { for (let at = f; at !== top && at.startsWith(top + path.sep); at = path.dirname(at)) if (!readdirSync(path.dirname(at)).includes(path.basename(at))) return false; return true; };
  const kind = (f) => { try { if (!exact(f)) return null; const s = statSync(f); return s.isDirectory() ? 'folder' : 'file'; } catch { return null; } };
  const server = createServer((req, res) => {
    let name;
    try { name = path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400).end(); return; }
    let file = path.join(top, name), status = 200;
    if (file !== top && !file.startsWith(top + path.sep)) { res.writeHead(403).end(); return; }
    if (kind(file) === 'folder') {
      if (!name.endsWith('/')) { res.writeHead(301, { location: name + '/' }).end(); return; }
      file = path.join(file, 'index.html');
    }
    if (kind(file) !== 'file') { status = 404; file = path.join(top, base, '404.html'); }
    if (kind(file) !== 'file') { res.writeHead(404).end(); return; }
    // Safari asks for films in parts, and GitHub Pages answers in parts.
    const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    if (part && status === 200) {
      const all = readFileSync(file), from = Number(part[1]), to = Math.min(part[2] ? Number(part[2]) : all.length - 1, all.length - 1);
      if (from > to) { res.writeHead(416, { 'content-range': `bytes */${all.length}` }).end(); return; }
      res.writeHead(206, { 'content-type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'content-range': `bytes ${from}-${to}/${all.length}`, 'accept-ranges': 'bytes', 'content-length': to - from + 1, 'cache-control': 'no-cache' });
      res.end(all.subarray(from, to + 1)); return;
    }
    // GitHub Pages compresses text. Only test/weight.mjs asks for it here, to count what really travels.
    const type = TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', small = gzip && /^text|xml/.test(type) && /gzip/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-cache', ...small ? { 'content-encoding': 'gzip' } : {} });
    res.end(req.method === 'HEAD' ? undefined : small ? gzipSync(readFileSync(file)) : readFileSync(file));
  });
  return new Promise((ok, no) => { server.on('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const server = await serve(process.argv[2] ?? 'build/site', { port: Number(process.argv[3] ?? 8471) });
  console.log(`http://127.0.0.1:${server.address().port}${readSite().base}`);
}
