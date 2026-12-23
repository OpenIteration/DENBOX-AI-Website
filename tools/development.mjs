// Checks data/development.json: each change is in the public commit it names, that commit comes after the release, and the release does not have it.
//   node tools/development.mjs <folder with a clone of OpenIteration/DENBOX-AI>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const flat = (s) => s.toLowerCase().replace(/[*`]/g, '').replace(/\s+/g, ' ');

/**
 * read(commit, file) returns text or null, open(commit) whether it is on a public branch, later(commit, stage) whether it comes after the release.
 * A draft may have begun before the release. For it, later() only says that the release does not contain the commit.
 */
export function judgeDevelopment({ after, changes }, tag, { read, later, open }) {
  const bad = after === tag ? [] : [`the list belongs to ${after}, the website describes ${tag}`];
  for (const c of changes) {
    const now = read(c.commit, c.file), then = read(tag, c.file);
    if (!['source', 'draft'].includes(c.stage)) bad.push(`"${c.text}": unknown stage`);
    if (!now || !flat(now).includes(flat(c.says))) bad.push(`${c.commit.slice(0, 7)} does not say "${c.says}"`);
    if (then && flat(then).includes(flat(c.says))) bad.push(`"${c.text}" is in ${tag} already`);
    if (!later(c.commit, c.stage)) bad.push(`${c.commit.slice(0, 7)} ${c.stage === 'draft' ? 'is contained in' : 'does not come after'} ${tag}`);
    if (!open(c.commit, c.stage)) bad.push(`${c.commit.slice(0, 7)} is not on ${c.stage === 'source' ? 'the public main branch' : 'a public branch'}`);
  }
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2];
  if (!folder) { console.error('Usage: node tools/development.mjs <clone of OpenIteration/DENBOX-AI>'); process.exit(2); }
  const [list, { source }] = ['development', 'claims'].map((n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url))));
  const git = (...a) => { try { return execFileSync('git', ['-C', folder, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
  const bad = judgeDevelopment(list, source.tag, {
    read: (commit, file) => git('show', `${commit}:${file}`), later: (c, stage) => stage === 'draft' ? git('cat-file', '-e', `${c}^{commit}`) !== null && git('merge-base', '--is-ancestor', c, source.commit) === null : git('merge-base', '--is-ancestor', source.commit, c) !== null && !source.commit.startsWith(c),
    open: (c, stage) => { const on = (git('branch', '-r', '--contains', c) ?? '').split('\n').map((l) => l.trim()); return stage === 'source' ? on.includes('origin/main') : on.some((b) => b.startsWith('origin/')); },
  });
  console.log(bad.length ? bad.join('\n') : `OK: ${list.changes.length} changes are public and not in ${source.tag}`);
  process.exitCode = bad.length ? 1 : 0;
}
