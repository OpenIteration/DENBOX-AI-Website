// Walks through a staged site as a visitor would, over HTTP and with capital letters counting, as on GitHub Pages.
//   node tools/stage.mjs && node tools/crawl.mjs [build/site]
import { pathToFileURL } from 'node:url';
import { readSite } from './lib/address.mjs';
import { serve } from './preview.mjs';

const plain = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const list = (html, find) => [...html.matchAll(find)].map((m) => plain(m[1]));

/** at: the address of the local server up to and with the base path. site: { origin, base, pages }. Returns every problem and what was seen. */
export async function crawl(at, site) {
  const bad = [], pages = new Map(), files = new Set(), queue = [at], home = new URL(at), need = (ok, words) => { if (!ok) bad.push(words); };
  const get = async (url) => { const r = await fetch(url, { redirect: 'manual' }); return { status: r.status, text: await r.text(), type: r.headers.get('content-type') ?? '' }; };
  const read = (html) => ({ ids: new Set(list(html, /\sid="([^"]*)"/g)), links: list(html, /<a\s[^>]*?href="([^"]*)"/g), loads: [...list(html, /<(?:link|script|img|source|video|audio|track)\s[^>]*?(?:href|src|poster)="([^"]*)"/g), ...list(html, /srcset="([^"]*)"/g).flatMap((s) => s.split(',').map((x) => x.trim().split(' ')[0]))],
    title: list(html, /<title>([^<]*)<\/title>/g)[0], canonical: list(html, /<link rel="canonical" href="([^"]*)">/g), hidden: /<meta name="robots" content="noindex">/.test(html) });
  while (queue.length) {
    const url = queue.shift(); if (pages.has(url)) continue;
    const r = await get(url); need(r.status === 200, `${url.slice(at.length - 1)}: ${r.status}`); const p = read(r.text); pages.set(url, p); if (r.status !== 200) continue;
    for (const a of p.links) { const u = new URL(a, url); if (u.origin === home.origin) { u.hash = ''; queue.push(u.href); } }
    for (const a of p.loads) { const u = new URL(a, url); if (u.origin === home.origin) files.add(u.href); }
  }
  for (const f of files) { const r = await get(f); need(r.status === 200, `${f.slice(at.length - 1)}: ${r.status}`); }
  const titles = new Map();
  for (const [url, p] of pages) {
    const name = url.slice(at.length - 1); need(!titles.has(p.title), `${name}: same title as ${titles.get(p.title)}`); titles.set(p.title, name);
    need(p.canonical.length === 1 && p.canonical[0] === site.origin + new URL(url).pathname, `${name}: its own address is ${p.canonical}`); need(!p.hidden, `${name}: linked, but closed to search engines`);
    for (const a of p.links) { const u = new URL(a, url); if (u.origin !== home.origin || !u.hash) continue; const id = u.hash.slice(1); u.hash = ''; need(pages.get(u.href)?.ids.has(id), `${name}: no such place ${a}`); }
  }
  const map = list((await get(`${at}sitemap.xml`)).text, /<loc>([^<]*)<\/loc>/g), seen = [...pages.keys()].map((u) => site.origin + new URL(u).pathname);
  need(map.length === new Set(map).size && map.slice().sort().join() === seen.slice().sort().join(), `sitemap.xml and the links do not agree: ${[...map.filter((u) => !seen.includes(u)), ...seen.filter((u) => !map.includes(u))]}`);
  need((await get(`${at}robots.txt`)).text.includes(`Sitemap: ${site.origin}${home.pathname}sitemap.xml\n`), 'robots.txt: address of the sitemap');
  // Addresses that do not exist, also deep down and with other capital letters, lead to a page with ways back that work from there.
  for (const lost of ['nothing', 'nothing/', 'a/b/c/d/', 'help/no/such/page', 'Help/', 'TOUR/', 'privacy/Website/', 'assets/none.css', 'help/index.htm']) {
    const url = at + lost, r = await get(url), p = read(r.text); need(r.status === 404 && r.type.startsWith('text/html') && p.hidden && !p.canonical.length, `${lost}: ${r.status}, not the page for missing addresses`);
    const ways = p.links.map((a) => new URL(a, url)).filter((u) => u.origin === home.origin); need(ways.some((u) => u.href === at) && ways.length > 5, `${lost}: no way back`);
    for (const u of ways) { const id = u.hash.slice(1); u.hash = ''; need(u.href === url ? p.ids.has(id) : pages.has(u.href) && (!id || pages.get(u.href).ids.has(id)), `${lost}: a way back that leads nowhere: ${u.href}`); }
    for (const a of p.loads) need(files.has(new URL(a, url).href), `${lost}: loads ${a}`);
  }
  return { bad, pages: pages.size, files: files.size };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const site = readSite(), server = await serve(process.argv[2] ?? 'build/site'), { bad, pages, files } = await crawl(`http://127.0.0.1:${server.address().port}${site.base}`, site);
  console.log(bad.length ? [...new Set(bad)].join('\n') : `OK: ${pages} pages and ${files} files reached by links. Titles, own addresses, places, sitemap and the page for missing addresses agree.`);
  server.close(); server.closeAllConnections(); process.exitCode = bad.length ? 1 : 0;
}
