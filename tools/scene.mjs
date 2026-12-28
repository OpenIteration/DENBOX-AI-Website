// The 3D engine of the example on the page "scene". It is written in the repository of the app and only copied here, so that both draw the same picture.
//   node tools/scene.mjs <folder of the app>     copies scene/*.mjs into assets/scene and writes the list of checksums, data/scene.json
//   node tools/scene.mjs --check [folder]        compares assets/scene with the list, and with the folder of the app if one is given
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { judgeEngine } from './lib/engine.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)), own = path.join(root, 'assets/scene'), list = path.join(root, 'data/scene.json');
const sum = (b) => createHash('sha256').update(b).digest('hex');
/** { name: text } of the modules in a folder. Nothing but plain files counts. */
export const modules = (folder) => Object.fromEntries(!existsSync(folder) ? [] : readdirSync(folder).filter((n) => n.endsWith('.mjs')).sort().map((n) => { const f = path.join(folder, n); if (!lstatSync(f).isFile()) throw new Error(`${n}: not a plain file`); return [n, readFileSync(f, 'utf8')]; }));
export const sums = (files) => Object.fromEntries(Object.entries(files).map(([n, t]) => [n, { bytes: Buffer.byteLength(t), sha256: sum(t) }]));
/** What differs between two lists of checksums. */
export const differs = (was, now, where) => [...new Set([...Object.keys(was), ...Object.keys(now)])].sort().filter((n) => was[n]?.sha256 !== now[n]?.sha256).map((n) => `${n}: ${!now[n] ? 'missing' : !was[n] ? 'not on the list' : 'changed'} ${where}`);

function commit(folder) {
  const git = (...a) => execFileSync('git', ['-C', folder, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try { return { commit: git('rev-parse', 'HEAD'), committed: git('status', '--porcelain', '--', 'scene') === '' }; } catch { return { commit: null, committed: false }; }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), check = args.includes('--check'), app = args.find((a) => !a.startsWith('--')), from = app && path.join(app, 'scene');
  let bad = [];
  if (from && !Object.keys(modules(from)).length) bad.push('This folder has no scene/*.mjs');
  else if (check) {
    const saved = JSON.parse(readFileSync(list, 'utf8')).files, here = modules(own);
    bad = [...differs(saved, sums(here), 'in assets/scene'), ...judgeEngine(here), ...from ? differs(saved, sums(modules(from)), 'in the app') : []];
  } else if (!from) bad.push('Which folder holds the app? node tools/scene.mjs ../DENBOX-AI');
  else {
    const files = modules(from); bad = judgeEngine(files);
    if (!bad.length) {
      mkdirSync(own, { recursive: true }); for (const n of Object.keys(modules(own))) if (!files[n]) rmSync(path.join(own, n));
      for (const [n, t] of Object.entries(files)) writeFileSync(path.join(own, n), t);
      writeFileSync(list, `${JSON.stringify({ about: 'The 3D engine in assets/scene, copied from the repository of the app by tools/scene.mjs. Do not edit it here. "committed" says whether the commit holds exactly these files.', repository: 'OpenIteration/DENBOX-AI', folder: 'scene', ...commit(app), files: sums(files) }, null, 1)}\n`);
    }
  }
  console.log(bad.length ? bad.join('\n') : `OK: ${Object.keys(modules(own)).length} modules ${check ? 'agree with data/scene.json' : 'copied to assets/scene, checksums in data/scene.json'}.`);
  process.exitCode = bad.length ? 1 : 0;
}
