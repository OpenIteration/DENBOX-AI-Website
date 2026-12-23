// Inspects a staged site as strangers will get it: files, links, structure, download addresses, private data. Also the model catalog.
//   node tools/check.mjs [build/site]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { judgeModels } from './lib/models.mjs';
import { RELEASES_PAGE } from './lib/releases.mjs';
import { inputs } from './stage.mjs';

/** Every file that may be published, and nothing else. */
export const expectedFiles = (site) => [...site.pages.map((p) => `${p.path}index.html`), ...site.assets.map((a) => `assets/${a}`), '404.html', 'robots.txt', 'sitemap.xml', 'build.json'].sort();

const attributes = (tag) => Object.fromEntries([...tag.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], (m[2] ?? '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')]));
const PRIVATE = [
  [/\/Users\/[A-Za-z]|\/home\/[a-z]|\/private\/(?:tmp|var)\//, 'a path from somebody’s computer'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/, 'an e-mail address'],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|hf_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|xox[abpr]-[\w-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY/, 'something that looks like a key'],
];
const WEAKEN = /spctl|xattr|csrutil|quarantine|disable gatekeeper|turn off gatekeeper|allow apps (?:downloaded )?from anywhere/i;
const HYPE = /\b(?:revolutionary|game.changing|cutting.edge|world.class|seamless|blazing|#1|best.in.class)\b|\b\d[\d,.]*\+? (?:downloads|users|customers|stars)\b/i;

/** files: { path: text }. Returns every problem found. */
export function judgeSite({ files, site, claims, approved, base = site.base }) {
  const bad = [], need = (ok, m) => { if (!ok) bad.push(m); };
  const want = expectedFiles(site), have = Object.keys(files).sort();
  for (const f of have) need(want.includes(f), `${f}: not on the list of files to publish`);
  for (const f of want) need(have.includes(f), `${f}: missing`);

  const ids = {}, pages = have.filter((f) => f.endsWith('.html'));
  for (const f of pages) {
    const all = [...files[f].matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
    ids[f] = new Set(all); need(all.length === ids[f].size, `${f}: an id is used twice`);
  }
  const titles = new Map(), descriptions = new Map();
  for (const f of pages) {
    const html = files[f], tags = [...html.matchAll(/<([a-z][a-z0-9]*)((?:\s[a-z-]+(?:="[^"]*")?)*)\s*\/?>/g)].map((m) => ({ name: m[1], ...attributes(m[2]) }));
    const count = (n) => tags.filter((t) => t.name === n).length;
    need(/^<!DOCTYPE html>\n<html lang="en">/.test(html), `${f}: doctype or language`);
    for (const n of ['title', 'h1', 'header', 'main', 'footer']) need(count(n) === 1, `${f}: ${count(n)} <${n}>`);
    need(/<body[^>]*>\s*<a class="skip" href="#content">/.test(html) && ids[f].has('content'), `${f}: skip link`);
    need(tags.filter((t) => t.name === 'nav').every((t) => t['aria-label']), `${f}: a menu without a name`);
    const levels = tags.filter((t) => /^h[1-6]$/.test(t.name)).map((t) => Number(t.name[1]));
    need(levels[0] === 1 && levels.every((l, i) => !i || l - levels[i - 1] <= 1), `${f}: order of headings ${levels.join('')}`);
    const title = /<title>(.*?)<\/title>/.exec(html)?.[1];
    const description = /<meta name="description" content="([^"]*)">/.exec(html)?.[1] ?? '';
    need(title && !titles.has(title), `${f}: title also used by ${titles.get(title)}`); titles.set(title, f);
    need(description.length >= 40 && description.length <= 170 && !descriptions.has(description), `${f}: description (${description.length} characters)`); descriptions.set(description, f);
    need(!/<(?:script|iframe|object|embed|form|input|video|audio|style)\b/i.test(html), `${f}: script, form or embedded content`);
    need(!/\s(?:on[a-z]+|style)="/i.test(html), `${f}: inline style or handler`);
    need(!/\u0001|\u0002|\[[^\]]+\]\((?:page:|https?:)|\*\*|^:::?[a-z]/m.test(html), `${f}: leftover markup`);
    for (const t of tags) {
      if (t.name === 'img') need('alt' in t && t.width && t.height, `${f}: picture without alt text or size`);
      for (const k of ['src', 'srcset', 'poster']) if (t[k]) need(t[k].startsWith(base), `${f}: loads ${t[k]}`);
      if (t.name === 'link' && t.rel !== 'canonical') need(t.href.startsWith(base), `${f}: loads ${t.href}`);
      if (!t.href) { need(t.name !== 'a', `${f}: link without address`); continue; }
      if (/^https:/.test(t.href)) {
        const u = new URL(t.href);
        need(site.linkHosts.includes(u.hostname), `${f}: link to ${u.hostname}`);
        if (/\/releases\/download\//.test(t.href) || /\.(?:dmg|zip|exe|msi|pkg)$/i.test(u.pathname)) {
          const review = approved.find((a) => t.href.startsWith(`${RELEASES_PAGE}/download/${a.tag}/`));
          need(review && html.includes(review.sha256), `${f}: download that is not reviewed, or without its checksum: ${t.href}`);
          if (review && !(review.signed && review.notarized)) { const w = html.indexOf('not notarized by Apple'); need(w > 0 && w < html.indexOf(`href="${t.href}"`), `${f}: no warning before the download`); }
        }
        continue;
      }
      const [where, id] = t.href.split('#');
      need(where === '' || where.startsWith(base), `${f}: address outside the website: ${t.href}`);
      const target = where === '' ? f : where.endsWith('/') ? `${where.slice(base.length)}index.html` : where.slice(base.length);
      need(have.includes(target), `${f}: leads nowhere: ${t.href}`);
      if (id !== undefined && have.includes(target)) need(ids[target]?.has(id), `${f}: no such place: ${t.href}`);
    }
    const words = html.replace(/<[^>]*>/g, ' ');
    need(!HYPE.test(words), `${f}: slogan or count "${HYPE.exec(words)?.[0]}"`);
    need(!WEAKEN.test(words), `${f}: advice about switching off protection "${WEAKEN.exec(words)?.[0]}"`);
    // A planned feature may only appear with its label.
    for (const c of Object.values(claims.claims).filter((x) => x.state === 'planned')) {
      const t = c.text.replace(/&/g, '&amp;').replace(/'/g, '&#39;');
      for (let i = html.indexOf(t); i >= 0; i = html.indexOf(t, i + 1)) need(/state-planned">Planned<\/span><p>$/.test(html.slice(0, i)) || /^[^<]* <span class="fine">Planned\./.test(html.slice(i)), `${f}: planned, but not labelled: ${c.text}`);
    }
    need(words.includes('Windows') ? !/Windows[^.]{0,60}(?:is available|download now|out now)/i.test(words) : true, `${f}: Windows is not available`);
  }
  const map = [...(files['sitemap.xml'] ?? '').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  need(map.join() === site.pages.map((p) => site.origin + base + p.path).join(), 'sitemap.xml: pages');
  for (const f of have) for (const [r, what] of PRIVATE) need(!r.test(files[f]), `${f}: contains ${what}: ${r.exec(files[f])?.[0].slice(0, 40)}`);
  for (const f of have.filter((x) => x.endsWith('.css'))) need(!/url\(|@import/i.test(files[f]), `${f}: loads something`);
  return bad;
}

export function readFolder(folder) {
  const files = {};
  for (const e of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const full = path.join(e.parentPath, e.name);
    if (e.isDirectory()) continue;
    files[path.relative(folder, full).split(path.sep).join('/')] = e.isFile() ? readFileSync(full, 'utf8') : '(not a plain file)';
  }
  return files;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { site, claims, approved, models } = inputs();
  const folder = path.join(process.argv[2] ?? 'build/site', site.base), files = readFolder(folder);
  const bad = [...judgeSite({ files, site, claims, approved }), ...judgeModels(models, claims)];
  const size = Object.keys(files).reduce((n, f) => n + statSync(path.join(folder, f)).size, 0);
  console.log(bad.length ? bad.join('\n') : `OK: ${Object.keys(files).length} files, ${Math.round(size / 1000)} kB. Links, places, structure, download address and private data checked. ${models.models.length} models in the catalog.`);
  process.exitCode = bad.length ? 1 : 0;
}
