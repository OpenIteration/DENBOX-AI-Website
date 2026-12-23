// Looks up the quotations in data/sources.json on the public pages they come from. Reads only, needs the network.
//   node tools/sources.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { request } from './lib/net.mjs';

const HOSTS = ['openiteration.github.io', 'raw.githubusercontent.com', 'docs.github.com'];
const plain = (s) => s.replace(/<(script|style)\b[^]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&#x27;|&#39;|&rsquo;|’/g, "'").replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1');

/** The quotations that a page does not have. */
export const missing = (says, page) => { const text = plain(page); return says.filter((s) => !text.includes(plain(s))); };

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { sources } = JSON.parse(readFileSync(new URL('../data/sources.json', import.meta.url))), bad = [];
  for (const s of sources) {
    try {
      const r = await request(s.text ?? s.href, { hosts: HOSTS });
      if (r.status !== 200) bad.push(`${s.href}: answer ${r.status}`); else bad.push(...missing(s.says, r.text).map((q) => `${s.href} does not say "${q}"`));
    } catch (e) { bad.push(`${s.href}: not looked up. ${e.message}`); }
  }
  console.log(bad.length ? bad.join('\n') : `OK: ${sources.reduce((n, s) => n + s.says.length, 0)} quotations are on ${sources.length} public pages`);
  process.exitCode = bad.length ? 1 : 0;
}
