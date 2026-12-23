// Checks that every statement in data/claims.json, and every one about the app in data/models.json, is really backed by the tagged source of the app.
//   node tools/claims.mjs <folder with a clone of OpenIteration/DENBOX-AI> [--assets]
// Reads the files of the exact commit with "git show"; the working copy in that folder does not matter.
// --assets also reads the small text files attached to the public release (needs the network).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { request } from './lib/net.mjs';

const flat = (s) => s.replace(/\s+/g, ' ');

/** read(path) and readAsset(name) return text or null. Returns every problem found. */
export function judgeEvidence(id, evidence, tag, read, readAsset) {
  const bad = [];
  for (const e of evidence) {
    if (e.asset && !readAsset) continue;
    const where = e.asset ?? e.file, text = e.asset ? readAsset(e.asset) : read(e.file);
    if (text === null || text === undefined) bad.push(`${id}: ${where} is not in ${tag}`);
    else if (e.says && !flat(text).includes(flat(e.says))) bad.push(`${id}: ${where} does not say "${e.says}"`);
    else if (e.lacks && flat(text).toLowerCase().includes(e.lacks.toLowerCase())) bad.push(`${id}: ${where} mentions "${e.lacks}", look again`);
  }
  return bad;
}

export function judgeClaims(claims, read, readAsset) {
  const bad = [];
  for (const [id, c] of Object.entries(claims.claims)) {
    if (!Object.hasOwn(claims.states, c.state)) bad.push(`${id}: unknown state "${c.state}"`);
    if (c.label && c.state !== 'available') bad.push(`${id}: only a record of version ${claims.source.tag} may have its own label`);
    if (!c.text) bad.push(`${id}: no text`);
    if (!c.evidence?.length) { bad.push(`${id}: no evidence`); continue; }
    if (c.state === 'preview' && !c.limit) bad.push(`${id}: a preview must name its limit`);
    bad.push(...judgeEvidence(id, c.evidence, claims.source.tag, read, readAsset));
  }
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2];
  if (!folder || folder.startsWith('--')) { console.error('Usage: node tools/claims.mjs <clone of OpenIteration/DENBOX-AI> [--assets]'); process.exit(2); }
  const [claims, { models }, { experiments }, { news }] = ['claims', 'models', 'experiments', 'notices'].map((n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url))));
  const git = (...a) => execFileSync('git', ['-C', folder, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  const kept = new Map();
  const read = (f) => { if (!kept.has(f)) { try { kept.set(f, git('show', `${claims.source.commit}:${f}`)); } catch { kept.set(f, null); } } return kept.get(f); };
  let readAsset = null;
  if (process.argv.includes('--assets')) {
    const texts = {};
    for (const name of new Set(Object.values(claims.claims).flatMap((c) => c.evidence.map((e) => e.asset).filter(Boolean)))) {
      const r = await request(`https://github.com/${claims.source.repository}/releases/download/${claims.source.tag}/${name}`, { hosts: ['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com'], limit: 200_000 });
      texts[name] = r.status === 200 ? r.text : null;
    }
    readAsset = (n) => texts[n];
  }
  const bad = [...judgeClaims(claims, read, readAsset), ...Object.entries(experiments).flatMap(([id, x]) => judgeEvidence(`experiment ${id}`, x.evidence, claims.source.tag, read, readAsset)), ...models.flatMap((m) => judgeEvidence(m.id, m.denbox.evidence, claims.source.tag, read, readAsset))];
  bad.push(...(news[claims.source.tag] ?? []).flatMap((p) => p.changes).flatMap((c) => judgeEvidence(`news "${c.text}"`, c.evidence, claims.source.tag, read, readAsset)));
  const all = Object.values(claims.claims), count = (s) => all.filter((c) => c.state === s).length;
  console.log(bad.length ? bad.join('\n') : `OK: ${all.length} statements (${Object.keys(claims.states).map((s) => `${count(s)} ${s}`).join(', ')}), ${models.length} models and ${Object.keys(experiments).length} experiments match ${claims.source.tag}, commit ${claims.source.commit.slice(0, 7)}${readAsset ? '' : '. Release attachments were not read'}`);
  process.exitCode = bad.length ? 1 : 0;
}
