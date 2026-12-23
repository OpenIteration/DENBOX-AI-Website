// Compares data/models.json with the public model pages. Reads descriptions and config.json only, never weights.
//   node tools/models.mjs         names every difference (needs the network)
// The structure of the file is also checked by tools/check.mjs, its statements about the app by tools/claims.mjs.
import { isDeepStrictEqual } from 'node:util';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { request, Unreachable } from './lib/net.mjs';
import { facts, HUB, judgeModels } from './lib/models.mjs';

async function read(url, fetch) {
  const r = await request(url, { fetch, hosts: ['huggingface.co'], limit: 5_000_000 });
  if (r.status !== 200) throw new Unreachable(`answer ${r.status} for ${url}`);
  return r.text;
}

/** The facts of one entry, and whether its page names the original model. */
export async function look(m, { fetch } = {}) {
  const a = m.architecture.source, file = (s, name) => `${HUB}/${s.repo}/resolve/${s.commit}/${name}`;
  const page = JSON.parse(await read(`${HUB}/api/models/${m.source.repo}/revision/${m.source.commit}?blobs=true`, fetch));
  const config = JSON.parse(await read(file(a, 'config.json'), fetch)), card = await read(file(m.source, 'README.md'), fetch);
  return { found: facts(m, page, config), namesOriginal: card.includes(m.original) };
}

export function differences(m, { found, namesOriginal }) {
  const { source, ...architecture } = m.architecture;
  const have = { commit: m.source.commit, license: m.license, weightBytes: m.weightBytes, downloadBytes: m.downloadBytes, quantization: m.quantization, architecture, ownCode: m.ownCode };
  const bad = Object.keys(have).filter((k) => !isDeepStrictEqual(have[k], found[k])).map((k) => `${m.id}: ${k} is ${JSON.stringify(have[k])}, the page says ${JSON.stringify(found[k])}`);
  if (!namesOriginal) bad.push(`${m.id}: the page does not name ${m.original}`);
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
  const catalog = json('models.json'), bad = judgeModels(catalog, json('claims.json'));
  if (!bad.length) for (const m of catalog.models) {
    try { bad.push(...differences(m, await look(m))); } catch (e) { bad.push(`${m.id}: not compared. ${e.message}`); }
  }
  console.log(bad.length ? bad.join('\n') : `OK: ${catalog.models.length} models match their public pages`);
  process.exitCode = bad.length ? 1 : 0;
}
