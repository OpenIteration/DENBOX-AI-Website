// Asks GitHub and the other public pages whether every address on the built website exists, and whether data/project.json is still right.
// Reads only. Needs a network.
//   node tools/stage.mjs && node tools/links.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readSite } from './lib/address.mjs';
import { request } from './lib/net.mjs';
import { readFolder } from './check.mjs';

/** What a repository offers, in the form of data/project.json. ask(path) returns { status, json } of the public interface of GitHub. */
export async function look(name, files, ask) {
  const main = await ask(`repos/${name}`), reporting = await ask(`repos/${name}/private-vulnerability-reporting`), found = {};
  const list = await ask(`repos/${name}/git/trees/HEAD?recursive=1`);
  for (const r of [main, reporting, list]) if (r.status !== 200) throw new Error(`${name}: GitHub answered ${r.status}${[403, 429].includes(r.status) ? '. Without a token it allows 60 questions an hour. Try again later, or set GITHUB_TOKEN' : ''}`);
  if (list.json.truncated) throw new Error(`${name}: the list of files is not complete`);
  // GitHub also takes these files from .github/ and docs/.
  for (const f of files) found[f] = ['', '.github/', 'docs/'].some((at) => list.json.tree.some((t) => t.path === at + f));
  return { license: main.json.license?.spdx_id ?? null, issues: main.json.has_issues, discussions: main.json.has_discussions, privateReporting: reporting.json.enabled, files: found };
}
export function compare(name, said, real) {
  const flat = ({ files, ...r }) => ({ ...r, ...files }), a = flat(said), b = flat(real);
  return Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).map((k) => `${name}: ${k} is ${b[k]}, data/project.json says ${a[k]}`);
}
/** A page exists, or it exists for people who are signed in. */
export const exists = ({ status, next }) => status === 200 || (status === 302 && /^https:\/\/github\.com\/login\?/.test(next ?? ''));

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const read = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url))), site = readSite(), project = read('project'), bad = [];
  const headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const ask = async (p) => { const r = await request(`https://api.github.com/${p}`, { hosts: ['api.github.com'], headers }); return { status: r.status, json: r.status === 200 ? JSON.parse(r.text) : null }; };
  for (const [name, said] of Object.entries(project.repositories)) bad.push(...compare(name, said, await look(name, Object.keys(said.files), ask)));
  const files = readFolder(path.join('build/site', site.base)), links = new Set(), hosts = new Set(site.linkHosts);
  for (const [f, text] of Object.entries(files)) if (f.endsWith('.html')) for (const [, a] of text.matchAll(/<a [^>]*href="(https:[^"#]+)/g)) links.add(a.replace(/&amp;/g, '&'));
  // The pages of this website are left out: tools/crawl.mjs walks through the built ones, which may be newer than the published ones. The large download is checked with the release data.
  const list = [...links].filter((a) => !a.startsWith(site.origin) && !a.includes('/releases/download/')).sort();
  for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(async (a) => {
    try {
      let at = a, r, hop = 0;
      do { if (!hosts.has(new URL(at).hostname)) throw new Error(`leads to ${new URL(at).hostname}`); const x = await fetch(at, { redirect: 'manual', signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'denbox-ai-website-build' } }); await x.body?.cancel(); r = { status: x.status, next: x.headers.get('location') && new URL(x.headers.get('location'), at).href }; if (!exists(r) && r.next) at = r.next; else break; } while (++hop < 4);
      if (!exists(r)) bad.push(`${a}: ${r.status}`);
    } catch (e) { bad.push(`${a}: ${e.message}`); }
  }));
  console.log(bad.length ? bad.join('\n') : `OK: ${list.length} addresses exist, and data/project.json agrees with GitHub`);
  process.exitCode = bad.length ? 1 : 0;
}
