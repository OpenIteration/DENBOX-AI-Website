// Builds the website into build/site, under its real path, so that it behaves as on GitHub Pages.
//   node tools/stage.mjs                     uses the saved release data in Git, needs no network
//   node tools/stage.mjs --live              asks GitHub first, falls back to the saved copy
//   node tools/stage.mjs --base /somewhere/  another base path       --out folder   another output folder
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collect } from './lib/releases.mjs';
import { buildSite } from './lib/site.mjs';

export const root = fileURLToPath(new URL('..', import.meta.url));
const text = (...p) => readFileSync(path.join(root, ...p), 'utf8');
const json = (...p) => JSON.parse(text(...p));

export function inputs() {
  const site = json('data/site.json');
  let snapshot = null;
  try { snapshot = json('data/releases.json'); } catch { /* handled as "nothing usable" */ }
  return { site, snapshot, claims: json('data/claims.json'), models: json('data/models.json'), approved: json('data/approved-releases.json').releases,
    sources: Object.fromEntries([...site.pages.map((p) => p.id), '404'].map((id) => [id, text('content', `${id}.md`)])),
    assets: Object.fromEntries(site.assets.map((a) => [a, text('assets', a)])) };
}

function commit() {
  const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try { return git('rev-parse', 'HEAD') + (git('status', '--porcelain') ? ' with changes' : ''); } catch { return 'unknown'; }
}

export async function stage({ out = path.join(root, 'build/site'), base, live = false, fetch, token, log = console.log } = {}) {
  const { snapshot, approved, ...rest } = inputs();
  const releases = await collect({ snapshot, approved, live, fetch, token, log });
  const files = buildSite({ ...rest, releases, base, build: { commit: commit() } });
  // The folder is emptied first, so it must be new, empty or an earlier result of this command.
  const folder = path.join(path.resolve(out), base ?? rest.site.base);
  if (existsSync(folder) && readdirSync(folder).length && !existsSync(path.join(folder, 'build.json'))) throw new Error(`${folder} holds other files. Choose another folder.`);
  rmSync(folder, { recursive: true, force: true });
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(folder, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return { folder, files, releases };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), value = (k) => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; };
  const { folder, files, releases } = await stage({ out: value('--out'), base: value('--base'), live: args.includes('--live'), token: process.env.GITHUB_TOKEN });
  const offered = ['stable', 'preview'].map((c) => `${c}: ${!releases[c] ? 'none' : releases[c].offer.ok ? `${releases[c].tag_name} offered` : `${releases[c].tag_name} without a button (${releases[c].offer.reasons.join('; ')})`}`);
  console.log(`${Object.keys(files).length} files in ${path.relative(process.cwd(), folder) || '.'}\nRelease data: ${releases.state}, ${releases.verifiedAt ?? 'no date'}. ${offered.join(', ')}`);
}
