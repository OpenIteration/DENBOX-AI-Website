// Local preview that behaves like GitHub Pages: folders open their index.html, missing addresses get 404.html.
//   node tools/preview.mjs [folder] [port]     default: build/site 8471
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', json: 'application/json', xml: 'application/xml', txt: 'text/plain; charset=utf-8' };

export function serve(folder, { base = '/DENBOX-AI-Website/', port = 0 } = {}) {
  const top = path.resolve(folder);
  const kind = (f) => { try { const s = statSync(f); return s.isDirectory() ? 'folder' : 'file'; } catch { return null; } };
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
    res.writeHead(status, { 'content-type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
  });
  return new Promise((ok, no) => { server.on('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const server = await serve(process.argv[2] ?? 'build/site', { port: Number(process.argv[3] ?? 8471) });
  console.log(`http://127.0.0.1:${server.address().port}/DENBOX-AI-Website/`);
}
