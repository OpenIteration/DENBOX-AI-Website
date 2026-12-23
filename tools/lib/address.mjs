// The address of the website. It stands in one place, "address" in data/site.json. Everything else is taken from it.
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
export function readSite(file = new URL('../../data/site.json', import.meta.url)) { const site = JSON.parse(readFileSync(file)); return { ...site, ...split(site.address) }; }
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(`build/site${readSite(process.argv[2] ? pathToFileURL(process.argv[2]) : undefined).base}`);
