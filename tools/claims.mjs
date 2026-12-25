// Checks that every statement in data/claims.json, and every one about the app in data/models.json, is really backed by the tagged source of the app.
//   node tools/claims.mjs <folder with a clone of OpenIteration/DENBOX-AI> <folder with a clone of OpenIteration/DENBOX-AI-for-Windows> [--assets]
// Evidence with "in": "windows" is looked up in the second one, at the tag and commit under "windows" in data/claims.json.
// Reads the files of the exact commit with "git show"; the working copy in these folders does not matter.
// --assets also reads the small text files attached to the public release (needs the network).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { request } from './lib/net.mjs';

const flat = (s) => s.replace(/\s+/g, ' ');

/** read(path, app) and readAsset(name) return text or null, app is "windows" or not there, search(word) the files of the app that have the word. Returns every problem found. */
export function judgeEvidence(id, evidence, tag, read, readAsset, search) {
  const bad = [];
  for (const e of evidence) {
    if (e.in !== undefined && (e.in !== 'windows' || e.asset || e.lacks)) { bad.push(`${id}: evidence "in" the Windows app is a file and its words`); continue; }
    if (e.asset && !readAsset) continue;
    // That something is missing can only be said of the whole app. One file without the word proves nothing.
    if (e.lacks) { const found = e.file || !search ? null : search(e.lacks); if (!found) bad.push(`${id}: "lacks" is about the whole app and names no file`); else if (found.length) bad.push(`${id}: ${found[0]} mentions "${e.lacks}", look again`); continue; }
    const where = e.asset ?? e.file, text = e.asset ? readAsset(e.asset) : read(e.file, e.in);
    if (text === null || text === undefined) bad.push(`${id}: ${where} is not in ${e.in ? `the Windows app` : tag}`);
    else if (e.says && !flat(text).includes(flat(e.says))) bad.push(`${id}: ${where} does not say "${e.says}"`);
  }
  return bad;
}

/** Every point under "Corrected in" this version in SECURITY.md of the app must be the source of something in the news of that version. Returns the points that are missing. */
export function judgeSecurity(tag, notes, changes) {
  const part = `${notes ?? ''}\n## `.split(`\n## Corrected in ${tag.replace(/^v/, '')}\n`)[1]?.split('\n## ')[0];
  if (part === undefined) return [];
  const said = changes.flatMap((c) => c.evidence).filter((e) => e.file === 'SECURITY.md' && e.says).map((e) => flat(e.says));
  return part.split(/\n(?=- )/).slice(1).map(flat).filter((p) => !said.some((s) => p.includes(s))).map((p) => `news of ${tag}: nothing about "${/^- \*\*(.*?)\*\*/.exec(p)?.[1] ?? p.slice(2, 80)}" in SECURITY.md`);
}

export function judgeClaims(claims, read, readAsset, search) {
  const bad = [];
  for (const [id, c] of Object.entries(claims.claims)) {
    if (!Object.hasOwn(claims.states, c.state)) bad.push(`${id}: unknown state "${c.state}"`);
    if (c.label && c.state !== 'available') bad.push(`${id}: only a record of version ${claims.source.tag} may have its own label`);
    if (!c.text) bad.push(`${id}: no text`);
    if (!c.evidence?.length) { bad.push(`${id}: no evidence`); continue; }
    if (c.state === 'preview' && !c.limit) bad.push(`${id}: a preview must name its limit`);
    bad.push(...judgeEvidence(id, c.evidence, claims.source.tag, read, readAsset, search));
  }
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [folder, other] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!folder || !other) { console.error('Usage: node tools/claims.mjs <clone of OpenIteration/DENBOX-AI> <clone of OpenIteration/DENBOX-AI-for-Windows> [--assets]'); process.exit(2); }
  const [claims, { models, kinds }, { experiments }, { news }, { sentences }] = ['claims', 'models', 'experiments', 'notices', 'absolutes'].map((n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url))));
  const gitIn = (at, ...a) => execFileSync('git', ['-C', at, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  const git = (...a) => gitIn(folder, ...a), kept = new Map();
  const read = (f, app) => { const at = app === 'windows' ? [other, claims.windows.commit] : [folder, claims.source.commit], key = `${app}:${f}`; if (!kept.has(key)) { try { kept.set(key, gitIn(at[0], 'show', `${at[1]}:${f}`)); } catch { kept.set(key, null); } } return kept.get(key); };
  // The commit has to be the one that the tag for Windows names.
  const tagged = (() => { try { return gitIn(other, 'rev-parse', '--verify', `${claims.windows.tag}^{commit}`).trim(); } catch { return null; } })();
  // The program itself, without texts, tests and the parts of others.
  const search = (word) => { try { return git('grep', '-l', '-i', '-F', '-e', word, claims.source.commit, '--', ':!vendor', ':!tests', ':!.engineering', ':!docs', ':!*.md').trim().split('\n').map((l) => l.slice(claims.source.commit.length + 1)); } catch (e) { if (e.status === 1) return []; throw e; } };
  let readAsset = null;
  if (process.argv.includes('--assets')) {
    const texts = {};
    for (const name of new Set(Object.values(claims.claims).flatMap((c) => c.evidence.map((e) => e.asset).filter(Boolean)))) {
      const r = await request(`https://github.com/${claims.source.repository}/releases/download/${claims.source.tag}/${name}`, { hosts: ['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com'], limit: 200_000 });
      texts[name] = r.status === 200 ? r.text : null;
    }
    readAsset = (n) => texts[n];
  }
  const bad = [...(tagged !== null && tagged !== claims.windows.commit ? [`windows: ${claims.windows.tag} is ${tagged}, not ${claims.windows.commit}`] : []), ...judgeClaims(claims, read, readAsset, search), ...Object.entries(experiments).flatMap(([id, x]) => judgeEvidence(`experiment ${id}`, x.evidence, claims.source.tag, read, readAsset)), ...models.flatMap((m) => judgeEvidence(m.id, m.denbox.evidence, claims.source.tag, read, readAsset))];
  bad.push(...(news[claims.source.tag] ?? []).flatMap((p) => p.changes).flatMap((c) => judgeEvidence(`news "${c.text}"`, c.evidence, claims.source.tag, read, readAsset)));
  bad.push(...judgeSecurity(claims.source.tag, read('SECURITY.md'), (news[claims.source.tag] ?? []).flatMap((p) => p.changes)));
  bad.push(...judgeEvidence('kinds of models', kinds.evidence, claims.source.tag, read, readAsset, search));
  bad.push(...sentences.filter((s) => s.evidence).flatMap((s) => judgeEvidence(`"${s.text}" in ${s.file}`, s.evidence, claims.source.tag, read, readAsset, search)));
  const all = Object.values(claims.claims), count = (s) => all.filter((c) => c.state === s).length;
  console.log(bad.length ? bad.join('\n') : `OK: ${all.length} statements (${Object.keys(claims.states).map((s) => `${count(s)} ${s}`).join(', ')}), ${models.length} models, ${sentences.length} sentences with words like never and only, and ${Object.keys(experiments).length} experiments match ${claims.source.tag}, commit ${claims.source.commit.slice(0, 7)}, and for Windows ${claims.windows.tag}, commit ${claims.windows.commit.slice(0, 7)}${readAsset ? '' : '. Release attachments were not read'}`);
  process.exitCode = bad.length ? 1 : 0;
}
