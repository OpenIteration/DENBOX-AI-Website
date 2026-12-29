// Builds the website into build/site, under its real path, so that it behaves as on GitHub Pages.
//   node tools/stage.mjs                     uses the saved release data in Git, needs no network
//   MASCOT=off node tools/stage.mjs --out build/plain     without the mascot, whatever data/site.json says. The checks take MASCOT=off too
//   node tools/stage.mjs --live              asks GitHub first, falls back to the saved copy. For publishing: ends with an error if a published release would have no button
//   node tools/stage.mjs --media test/media --out build/fixture     with the made-up film, sound and pictures of the tests
//   node tools/stage.mjs --base /somewhere/  another base path       --out folder   another output folder
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readSite } from './lib/address.mjs';
import { collect, judgeButtons } from './lib/releases.mjs';
import { collectWindows } from './lib/windows.mjs';
import { readList, scriptFiles } from './lib/media.mjs';
import { buildSite } from './lib/site.mjs';
import { needed, takes } from './lib/engine.mjs';

export const root = fileURLToPath(new URL('..', import.meta.url));
const text = (...p) => readFileSync(path.join(root, ...p), 'utf8');
const json = (...p) => JSON.parse(text(...p));

/** Film, sound, 3D figure and screenshots: the real list, or a folder with a list and files of its own. */
function mediaInputs(folder, mascot) {
  const list = folder ? JSON.parse(readFileSync(path.join(folder, 'media.json'), 'utf8'))  : json('data/media.json'), media = mascot ? list : { ...list, alive: null, sound: null, figure: null }, at = folder ?? path.join(root, 'assets/media'), mediaContent = {};
  // The living figure, the sound and the 3D view belong to the mascot.
  if (media.madeUp && !folder) throw new Error('data/media.json lists made-up files');
  for (const n of readList(media)) if (existsSync(path.join(at, path.basename(n)))) mediaContent[n] = readFileSync(path.join(at, path.basename(n)));
  for (const n of scriptFiles(media)) mediaContent[n] = folder && existsSync(path.join(folder, n)) ? readFileSync(path.join(folder, n), 'utf8') : text('assets', n);
  return { media, mediaContent };
}

export function inputs({ media, mascot } = {}) {
  const site = readSite(undefined, mascot);
  // Of the 3D engine only the files that the example uses are published, also those that they use in turn.
  const engine = Object.fromEntries(readdirSync(path.join(root, 'assets/scene')).filter((f) => f.endsWith('.mjs')).map((f) => [f, text('assets/scene', f)]));
  // The parts of the 3D world on the home page. They belong to the mascot, who stands at its end.
  if (site.mascot.shown) site.assets = [...site.assets, ...readdirSync(path.join(root, 'assets/world')).filter((f) => f.endsWith('.mjs')).sort().map((f) => `world/${f}`)];
  site.assets = [...site.assets, ...needed(engine, takes(text('assets/lampstage.mjs'), 'scene/')).map((f) => `scene/${f}`)];
  const copy = (name) => { try { return json(name); } catch { return null; /* handled as "nothing usable" */ } }, reviews = json('data/approved-releases.json');
  return { site, snapshot: copy('data/releases.json'), windows: { snapshot: copy('data/releases-windows.json'), approved: reviews.windows }, claims: json('data/claims.json'), models: json('data/models.json'), absolutes: json('data/absolutes.json'), scripts: Object.fromEntries(['assets', 'tools', 'tools/lib'].flatMap((d) => readdirSync(path.join(root, d)).filter((f) => f.endsWith('.mjs')).map((f) => [`${d}/${f}`, text(d, f)]))), example: json('data/example.json'), experiments: json('data/experiments.json'), development: json('data/development.json'), project: json('data/project.json'), notices: json('data/notices.json'), rewrite: json('data/rewrite.json'), engine: { files: engine, list: json('data/scene.json') }, ...mediaInputs(media, site.mascot.shown), approved: reviews.releases,
    sources: Object.fromEntries([...site.pages.map((p) => p.id), '404'].map((id) => [id, text('content', `${id}.md`)])),
    assets: Object.fromEntries(site.assets.map((a) => [a, /\.(?:webp|png)$/.test(a) ? readFileSync(path.join(root, 'assets', a)) : text('assets', a === 'icon.svg' && !site.mascot.shown ? 'icon-plain.svg' : a)])),
    drawings: site.mascot.shown ? { awake: text('design/mascot-awake.svg'), folded: text('design/mascot-folded.svg'), fins: json('design/mascot-fins.json') } : null };
}

function commit() {
  const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try { return git('rev-parse', 'HEAD') + (git('status', '--porcelain') ? ' with changes' : ''); } catch { return 'unknown'; }
}

export async function stage({ out = path.join(root, 'build/site'), base, media, live = false, fetch, token, log = console.log } = {}) {
  const { snapshot, approved, ...rest } = inputs({ media });
  const releases = await collect({ snapshot, approved, live, fetch, token, log });
  releases.windows = await collectWindows({ ...rest.windows, live, fetch, token, log });
  const files = buildSite({ ...rest, releases, base, build: { commit: commit() } });
  // Nothing the build was trusted with may end up in it. The message names the setting, never the value.
  for (const [name, secret] of Object.entries({ ...process.env, 'the token': token ?? '' })) if ((name === 'the token' || /TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|_KEY$/.test(name)) && secret.length >= 12)
    for (const [f, content] of Object.entries(files)) if (Buffer.from(content).includes(secret)) throw new Error(`${f} contains the value of ${name}. Nothing was written.`);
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
  const { folder, files, releases } = await stage({ out: value('--out'), base: value('--base'), media: value('--media'), live: args.includes('--live'), token: process.env.GITHUB_TOKEN });
  const offered = ['stable', 'preview'].map((c) => `${c}: ${!releases[c] ? 'none' : releases[c].offer.ok ? `${releases[c].tag_name} offered` : `${releases[c].tag_name} without a button (${releases[c].offer.reasons.join('; ')})`}`), w = releases.windows.release;
  offered.push(`Windows: ${!w ? 'none' : w.offer.ok ? `${w.tag_name} offered` : `${w.tag_name} without a button (${w.offer.reasons.join('; ')})`}`);
  console.log(`${Object.keys(files).length} files in ${path.relative(process.cwd(), folder) || '.'}\nRelease data: ${releases.state}, ${releases.verifiedAt ?? 'no date'}. ${offered.join(', ')}`);
  const lost = args.includes('--live') ? judgeButtons(releases, inputs().claims.source.tag) : [];
  if (lost.length) { console.error(`Do not publish this:\n${lost.join('\n')}`); process.exitCode = 1; }
}
