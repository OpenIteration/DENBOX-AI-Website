// data/site.json as the build and the checks read it: the address of the website, and whether the mascot is on it.
// The address stands in one place, "address" in data/site.json. Everything else is taken from it.
//   node tools/lib/address.mjs     prints the folder of the staged site, for the workflow
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** "https://name.github.io/Repository/" gives the origin and the base path. Capital letters in the path count. */
export function split(address) {
  let u; try { u = new URL(address); } catch { /* said below */ }
  if (!u || u.protocol !== 'https:' || u.href !== address || u.search || u.hash || u.username || u.port || !/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(u.pathname)) throw new Error(`data/site.json: "address" must be a full https address that ends with "/": ${address}`);
  return { origin: u.origin, base: u.pathname };
}
/** The address if it is a plain https address on one of these hosts, else null. No name or password, no port, nothing a browser would read differently from what it says. */
export function outside(target, hosts) {
  let u; try { u = new URL(target); } catch { return null; }
  return u.protocol === 'https:' && hosts.includes(u.hostname) && !u.username && !u.password && !u.port && [u.href, u.href.replace(/\/$/, '')].includes(target) && !/[\u0000-\u0020"'<>\\^`{|}\u007f-\uffff]/.test(target) ? target : null;
}
/** Files and the scripts that only the mascot needs. The 3D world of the home page ends at his feet, so without him it stays with its still pictures. His own page goes too. */
const HIS = (name) => /^mascot-|^world\//.test(name) || name === 'unfold.mjs' || name === 'world.mjs';
/** One word with a capital letter. No name, or a stand-in such as "NAME", and nothing is built or published. */
const NAME = /^\p{Lu}\p{Ll}{2,}$/u;
/**
 * "mascot" in data/site.json: "shown" is the one switch, true shows his drawings, false builds the same website without him. "name" is the only place for his name.
 * MASCOT=on or MASCOT=off before a command tries the other version without changing the file.
 */
export function readSite(file = new URL('../../data/site.json', import.meta.url), mascot = { on: true, off: false, '': undefined }[process.env.MASCOT ?? ''] ?? (process.env.MASCOT || undefined)) {
  const site = JSON.parse(readFileSync(file)), shown = mascot ?? site.mascot?.shown, name = site.mascot?.name ?? '';
  if (typeof shown !== 'boolean') throw new Error('"mascot" in data/site.json needs "shown" with true or false, MASCOT must be on or off');
  if (shown && !NAME.test(name)) throw new Error(`"mascot" in data/site.json needs a "name", one word with a capital letter: ${name}`);
  return { ...site, ...split(site.address), mascot: { shown, name }, ...shown ? {} : { assets: site.assets.filter((a) => !HIS(a)), pages: site.pages.filter((p) => !p.his).map(({ script, ...p }) => (script && !HIS(script) ? { ...p, script } : p)) } };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(`build/site${readSite(process.argv[2] ? pathToFileURL(process.argv[2]) : undefined).base}`);
