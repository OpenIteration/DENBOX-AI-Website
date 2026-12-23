// Compares the saved copy of the public releases with GitHub.
//   node tools/releases.mjs            reads GitHub, shows what differs, changes nothing (exit code 1 if something differs)
//   node tools/releases.mjs --write    also saves the new copy in data/releases.json, for review and commit
// Needs no account. GITHUB_TOKEN is used only if it is set, and only for api.github.com.
import { readFileSync, writeFileSync } from 'node:fs';
import { fetchReleases, readSnapshot, summary, Unreachable } from './lib/releases.mjs';

const file = new URL('../data/releases.json', import.meta.url);
const approved = JSON.parse(readFileSync(new URL('../data/approved-releases.json', import.meta.url))).releases;
let old = null;
try { old = readSnapshot(JSON.parse(readFileSync(file, 'utf8'))); } catch { /* no usable copy yet */ }

let live;
try { live = await fetchReleases({ token: process.env.GITHUB_TOKEN }); }
catch (e) { if (!(e instanceof Unreachable)) throw e; console.error(`GitHub could not be used: ${e.message}. Nothing was changed.`); process.exit(2); }

const seen = summary(live, approved, 'live');
for (const channel of ['stable', 'preview']) {
  const r = seen[channel];
  if (!r) { console.log(`${channel}: no release`); continue; }
  console.log(`${channel}: ${r.tag_name}, published ${r.published_at}, commit ${r.commit}`);
  if (r.offer.ok) console.log(`  offered: ${r.offer.file.name}\n  ${r.offer.file.size} bytes, SHA-256 ${r.offer.file.sha256}`);
  else console.log(`  no download button: ${r.offer.reasons.join('; ')}`);
}
const same = old && JSON.stringify(old.releases) === JSON.stringify(readSnapshot(live).releases);
console.log(same ? `Same as the saved copy of ${old.verifiedAt}.` : 'Differs from the saved copy.');
if (process.argv.includes('--write')) { writeFileSync(file, JSON.stringify(live, null, 2) + '\n'); console.log('Saved in data/releases.json.'); }
else if (!same) process.exitCode = 1;
