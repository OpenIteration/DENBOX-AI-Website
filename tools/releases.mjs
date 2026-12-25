// Compares the saved copies of the public releases, for the Mac and for Windows, with GitHub.
//   node tools/releases.mjs            reads GitHub, shows what differs, changes nothing (exit code 1 if something differs)
//   node tools/releases.mjs --write    also saves the new copies in data/releases.json and data/releases-windows.json, for review and commit
// Needs no account. GITHUB_TOKEN is used only if it is set, and only for api.github.com.
import { readFileSync, writeFileSync } from 'node:fs';
import { fetchReleases, readSnapshot, summary, Unreachable } from './lib/releases.mjs';
import { fetchWindows, readWindows, windowsSummary } from './lib/windows.mjs';

const at = (name) => new URL(`../data/${name}.json`, import.meta.url), reviews = JSON.parse(readFileSync(at('approved-releases')));
const saved = (name, read) => { try { return read(JSON.parse(readFileSync(at(name), 'utf8'))); } catch { return null; /* no usable copy yet */ } };
const token = process.env.GITHUB_TOKEN;

let live, windows;
try { live = await fetchReleases({ token }); windows = await fetchWindows({ token }); }
catch (e) { if (!(e instanceof Unreachable)) throw e; console.error(`GitHub could not be used: ${e.message}. Nothing was changed.`); process.exit(2); }

const seen = summary(live, reviews.releases, 'live');
for (const [channel, r] of Object.entries({ 'Mac, stable': seen.stable, 'Mac, preview': seen.preview, Windows: windowsSummary(windows, reviews.windows, 'live').release })) {
  if (!r) { console.log(`${channel}: no release`); continue; }
  console.log(`${channel}: ${r.tag_name}, published ${r.published_at}, commit ${r.commit}`);
  if (r.offer.ok) for (const f of r.offer.file ? [r.offer.file] : Object.values(r.offer.files)) console.log(`  offered: ${f.name}\n  ${f.size} bytes, SHA-256 ${f.sha256}`);
  else console.log(`  no download button: ${r.offer.reasons.join('; ')}`);
}
for (const [name, read, now] of [['releases', readSnapshot, live], ['releases-windows', readWindows, windows]]) {
  const old = saved(name, read), same = old && JSON.stringify(old.releases) === JSON.stringify(read(now).releases);
  console.log(same ? `data/${name}.json: the same, saved ${old.verifiedAt}.` : `data/${name}.json: differs from GitHub.`);
  if (process.argv.includes('--write')) { writeFileSync(at(name), JSON.stringify(now, null, 2) + '\n'); console.log('  Saved.'); }
  else if (!same) process.exitCode = 1;
}
