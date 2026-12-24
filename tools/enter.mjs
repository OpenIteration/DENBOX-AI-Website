// After the numbers of a new version stand in data/approved-releases.json: writes its commit to the other places that need it. Changes nothing else.
//   node tools/enter.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { missingNumbers } from './lib/releases.mjs';

/** The commit in data/claims.json, data/models.json and .github/workflows/checks.yml. files: { name: text } */
export function enter(files, commit) {
  const places = { 'data/claims.json': /("source": \{[^{}]*"commit": ")[0-9a-f]{40}(?=")/, 'data/models.json': /("app": ")[0-9a-f]{40}(?=")/, '.github/workflows/checks.yml': /(repository: OpenIteration\/DENBOX-AI\n\s+ref: )[0-9a-f]{40}/ };
  return Object.fromEntries(Object.entries(places).map(([name, place]) => {
    if (!place.test(files[name])) throw new Error(`${name}: the place for the commit is missing`);
    return [name, files[name].replace(place, (_, before) => before + commit)];
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const at = (n) => new URL(`../${n}`, import.meta.url), read = (n) => readFileSync(at(n), 'utf8'), [newest] = JSON.parse(read('data/approved-releases.json')).releases, bad = missingNumbers([newest]);
  if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
  const names = ['data/claims.json', 'data/models.json', '.github/workflows/checks.yml'], after = enter(Object.fromEntries(names.map((n) => [n, read(n)])), newest.commit);
  for (const n of names) writeFileSync(at(n), after[n]);
  console.log(`${newest.tag}: commit ${newest.commit} stands in ${names.join(', ')}`);
}
