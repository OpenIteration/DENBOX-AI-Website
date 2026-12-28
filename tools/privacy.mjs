// Compares the privacy page of the app with the source of the released app: every server named in the code has to be on the page.
//   node tools/privacy.mjs <folder with a clone of OpenIteration/DENBOX-AI>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Servers in the code of the app, and the name they have on the page. */
export const SERVERS = {
  'huggingface.co': 'Hugging Face', 'router.huggingface.co': 'the provider you picked', 'en.wikipedia.org': 'Wikipedia', 'api.crossref.org': 'Crossref',
  'doi.org': 'Crossref', // only as a link in the result of a search
  'www.ecfr.gov': 'eCFR', 'www.federalregister.gov': 'Federal Register',
  'api.tavily.com': 'Tavily', 'api.search.brave.com': 'Brave', // the search services that somebody may add for a task that works by itself
  'www.tavily.com': 'Tavily', 'api-dashboard.search.brave.com': 'Brave', 'foundation.wikimedia.org': 'Wikipedia', 'www.crossref.org': 'Crossref', // their terms, only as links in the app
};

export function gaps(code, page) {
  const found = new Set([...code.matchAll(/https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)].map((m) => m[1].toLowerCase()).filter((h) => !['www.w3.org', 'schemas.openxmlformats.org', 'schemas.microsoft.com', '127.0.0.1'].includes(h) && !h.endsWith('.example'))); // names in SVG and in Word, Excel and PowerPoint files that nobody asks, the Mac itself, and names that nobody can own (RFC 2606), in the tests of a model
  return [...[...found].filter((h) => !SERVERS[h]).map((h) => `the code names ${h}, the page does not`),
    ...Object.entries(SERVERS).filter(([, name]) => !page.includes(name)).map(([h, name]) => `the page does not say "${name}" (${h})`),
    ...Object.keys(SERVERS).filter((h) => !found.has(h)).map((h) => `${h} is no longer in the code`)];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2];
  if (!folder) { console.error('Usage: node tools/privacy.mjs <clone of OpenIteration/DENBOX-AI>'); process.exit(2); }
  const { source } = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url)));
  const git = (...a) => execFileSync('git', ['-C', folder, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
  // The code that runs in the app: not its tests, its notes or the libraries of others, which only name addresses in comments and messages.
  // built.html is studio.html put together with those libraries.
  const files = git('ls-tree', '-r', '--name-only', source.commit).split('\n').filter((f) => /\.(js|html|py|swift)$/.test(f) && !/^(tests|vendor|\.engineering|package|shared)\//.test(f) && f !== 'built.html');
  const bad = gaps(files.map((f) => git('show', `${source.commit}:${f}`)).join('\n'), readFileSync(new URL('../content/privacy.md', import.meta.url), 'utf8'));
  console.log(bad.length ? bad.join('\n') : `OK: the ${Object.keys(SERVERS).length} servers in ${files.length} files of ${source.tag} are on the privacy page.`);
  process.exitCode = bad.length ? 1 : 0;
}
