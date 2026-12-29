// Inspects a staged site as strangers will get it: files, links, structure, download addresses, private data. Also the model catalog and the reviewed releases.
//   node tools/check.mjs [build/site] [--media test/media]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { judgeMarkup } from './lib/markup.mjs';
import { EMPTY, allScripts, mediaFiles, scriptFiles, policy as rules } from './lib/media.mjs';
import { judgeKinds, judgeModels } from './lib/models.mjs';
import { judgeAbsolutes } from './lib/absolutes.mjs';
import { WORLD, judgeEngine, judgeWorld } from './lib/engine.mjs';
import { differs, sums } from './scene.mjs';
import { RELEASES_PAGE, collect, judgeApproved, judgeButtons, judgeFixed, judgeLinks, judgeNumbers, judgeWording } from './lib/releases.mjs';
import { scriptTag, waitsFor } from './lib/site.mjs';
import { grouped } from './lib/text.mjs';
import { WINDOWS_PAGE, judgeWindows, savedWindows, windowsNames } from './lib/windows.mjs';
import { inputs } from './stage.mjs';

/** Every file that may be published, and nothing else. */
export const expectedFiles = (site, media = EMPTY) => [...new Set([...site.pages.map((p) => `${p.path}index.html`), ...site.assets.map((a) => `assets/${a}`), ...scriptFiles(media).map((n) => `assets/${n}`), ...mediaFiles(media).map((n) => `assets/${n}`), '404.html', 'robots.txt', 'sitemap.xml', 'build.json'])].sort();

const attributes = (tag) => Object.fromEntries([...tag.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], (m[2] ?? '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')]));
const PRIVATE = [
  [/\/Users\/[A-Za-z]|\/home\/[a-z]|\/private\/(?:tmp|var)\//, 'a path from somebody’s computer'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/, 'an e-mail address'],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|hf_[A-Za-z0-9]{20,}|AIza[\w-]{30,}|glpat-[\w-]{20,}|npm_[A-Za-z0-9]{30,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|xox[abpr]-[\w-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY/, 'something that looks like a key'],
];
export const WEAKEN = /spctl|xattr|csrutil|quarantine|disable gatekeeper|turn off gatekeeper|allow apps (?:downloaded )?from anywhere|(?:turn|switch)(?:ing|ed)? (?:smart app control |smartscreen |(?:windows |microsoft )?defender |windows security )off|(?:turn|switch)(?:ing|ed)? off (?:smart app control|smartscreen|(?:the |your )?(?:virus|antivirus|protection)|(?:windows |microsoft )?defender|windows security)|disabl\w* (?:smart app control|smartscreen|(?:windows |microsoft )?defender)|leave S mode|unblock-file/i;
/** What has to stand on a page before the first file for Windows, each in these words. */
export const WINDOWS_WARNINGS = ['early preview', 'It is not signed. Windows warns before running it.', 'Smart App Control blocks it.', 'Leave Smart App Control on.', 'tested only on GitHub’s Windows Server 2025, and on no real PC', 'does much less than the Mac app', 'Windows 11, 64 bit', 'Intel or AMD, 64 bit. Not made for ARM', 'you have to accept'];
/** What nobody may say of the Windows version, because its own notes don’t: that it is stable, signed, safe, tried on real PCs, made for other systems, or as good as the one for the Mac. */
export const WINDOWS_TOO_MUCH = /\b(?:stable|final|finished|full|complete|signed|safe) (?:version |release |app |preview |download )?(?:for|on) Windows\b|\bWindows (?:app|version|preview|files?|installer) (?:is|are|has been|was) (?:now )?(?:signed|safe|stable|complete|finished|ready|supported|certified|checked by)\b|\b(?:works|runs|tested|tried|supported) on (?:Windows 10|ARM|(?:a |an |many |several |all )?(?:real |ordinary )?(?:Windows )?PCs?\b)|\bWindows 10\b|\b(?:same|everything|all features)\b[^.]{0,40}\b(?:as|like|of) (?:on )?the Mac app\b|\bno Windows version\b|There is no version to download/i;
export const HYPE = /\b(?:revolutionary|game.changing|cutting.edge|world.class|seamless|blazing|#1|best.in.class)\b|\b\d[\d,.]*\+? (?:downloads|users|customers|stars)\b/i;

/** files: { path: text }. Returns every problem found. */
export function judgeSite({ files, site, claims, approved, windows = { approved: [] }, media = EMPTY, base = site.base }) {
  const bad = [], need = (ok, m) => { if (!ok) bad.push(m); };
  const want = expectedFiles(site, media), have = Object.keys(files).sort();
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
    for (const b of judgeMarkup(html, { base, hosts: site.linkHosts, origin: site.origin })) bad.push(`${f}: ${b}`);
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
    // A page may load the script that data/site.json names for it and those of its filled places. Only a page with a named script may have fields. Never a form, never a script in the page.
    const page = site.pages.find((p) => `${p.path}index.html` === f), script = page?.script, scripts = allScripts(site, media, page);
    let rest = html;
    for (const s of scripts) { const tag = scriptTag(base, s, waitsFor(page, s)); need(rest.includes(tag), `${f}: its script is missing`); rest = rest.replace(tag, ''); }
    // One film and one sound, only where data/media.json fills a place. They never start or load by themselves, and a film starts silent.
    const alive = tags.filter((t) => t.name === 'canvas' || t.class === 'says'), film = tags.filter((t) => t.name === 'video'), sound = tags.filter((t) => t.name === 'audio'), allowed = rules(site, media, page).includes('media-src');
    need(allowed || !(film.length + sound.length), `${f}: film or sound without a place for it`); need(film.length <= 1 && sound.length <= 1, `${f}: more than one film or sound`);
    for (const t of film) need('controls' in t && 'muted' in t && 'playsinline' in t && t.preload === 'none' && t.poster && t['aria-label'] && tags.some((x) => x.name === 'track' && x.kind === 'captions') && /<summary>Read what happens in the film<\/summary>/.test(html), `${f}: film without controls, captions, text or a silent start`);
    // The living mascot: his drawing and his words are unseen until his script shows them, and hidden from screen readers. The buttons for pause and for silence come with him.
    need(alive.length === (scripts.includes('alive.mjs') ? 2 : 0) && alive.every((t) => 'hidden' in t && t['aria-hidden'] === 'true') && (!alive.length || ['alive', 'talk'].every((id) => ids[f].has(id))), `${f}: the living mascot must wait unseen, with a button to pause him and one to stop his talking`);
    for (const t of sound) need(t.preload === 'none' && !('controls' in t), `${f}: the sound loads by itself`);
    need(![...film, ...sound].some((t) => 'autoplay' in t || 'loop' in t), `${f}: plays by itself`);
    need(!/<(?:script|iframe|object|embed|form|style)\b/i.test(rest) && (scripts.length || !/<(?:input|select|textarea)\b/i.test(html)), `${f}: script, form or embedded content`);
    const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)?.[1];
    need(policy === rules(site, media, page), `${f}: content security policy`);
    // Its own address, and what other websites show next to a link. Pages that are closed to search engines have neither.
    const own = page && !page.hidden ? site.origin + base + page.path : null, metas = (k) => tags.filter((t) => t.property === k).map((t) => t.content), closed = (html.match(/<meta name="robots" content="noindex">/g) ?? []).length, canonical = tags.filter((t) => t.name === 'link' && t.rel === 'canonical').map((t) => t.href);
    need(canonical.join() === (own ?? ''), `${f}: its own address is ${canonical.join() || 'missing'}`); need(closed === (own ? 0 : 1), `${f}: open or closed to search engines`);
    const plainly = (s) => (s ?? '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&'), card = { 'og:url': own, 'og:description': plainly(description), 'og:image': site.share ? `${site.origin}${base}assets/${site.share.file}` : undefined };
    if (own) { for (const [k, v] of Object.entries(card)) need(metas(k).join() === (v ?? ''), `${f}: ${k}`); need(plainly(title).startsWith(metas('og:title')[0] ?? '?'), `${f}: og:title`); need(!site.share || have.includes(`assets/${site.share.file}`), `${f}: the picture for links is missing`); } else need(!metas('og:url').length, `${f}: preview data on a closed page`);
    need(!/\s(?:on[a-z]+|style)="/i.test(html), `${f}: inline style or handler`);
    need(!/\u0001|\u0002|\[[^\]]+\]\((?:page:|https?:)|\*\*|^:::?[a-z]|^[?!][a-z]+(?:-[a-z]+)* |\{[a-z]+\}/m.test(html), `${f}: leftover markup`);
    for (const t of tags) {
      if (t.name === 'img') need('alt' in t && t.width && t.height, `${f}: picture without alt text or size`);
      for (const k of ['src', 'srcset', 'poster']) for (const a of (t[k] ?? '').split(',').map((s) => s.trim().split(' ')[0]).filter(Boolean)) {
        need(a.startsWith(base), `${f}: loads ${a}`); need(have.includes(a.slice(base.length)), `${f}: picture is missing: ${a}`);
      }
      // What a script loads after a click stands in data attributes. The sheets for the motion are four files with one beginning.
      for (const [k, v] of Object.entries(t).filter(([n, x]) => n.startsWith('data-') && x.includes('/assets/'))) for (const end of k === 'data-frames' ? ['light-small.webp', 'light-large.webp', 'dark-small.webp', 'dark-large.webp'] : ['']) need(v.startsWith(base) && have.includes((v + end).slice(base.length)), `${f}: ${k}: file is missing: ${v}${end}`);
      if (t.name === 'link' && t.rel !== 'canonical') need(t.href.startsWith(base), `${f}: loads ${t.href}`);
      if (!t.href) { need(t.name !== 'a', `${f}: link without address`); continue; }
      if (/^https:/.test(t.href)) {
        const u = new URL(t.href);
        need(site.linkHosts.includes(u.hostname) || (t.name === 'link' && t.rel === 'canonical' && u.origin === site.origin), `${f}: link to ${u.hostname}`);
        if (t.href.startsWith(`${WINDOWS_PAGE}/download/`)) {
          // One of the two reviewed files, letter for letter, with its own size and checksum. The warnings, the terms and the release page stand before it.
          const file = windows.approved.flatMap((a) => Object.entries(windowsNames(a.tag)).map(([kind, name]) => ({ ...a.files[kind], tag: a.tag, href: `${WINDOWS_PAGE}/download/${a.tag}/${name}` }))).find((x) => x.href === t.href), i = html.indexOf(`href="${t.href}"`), before = html.slice(0, i);
          need(file && before.includes(file.sha256) && before.includes(`${grouped(file.size)} bytes`), `${f}: download for Windows that is not reviewed, or without its size and checksum: ${t.href}`);
          const box = before.slice(Math.max(0, before.lastIndexOf('<section')));
          for (const w of WINDOWS_WARNINGS) need(box.includes(w), `${f}: before the download for Windows it does not say "${w}"`);
          if (file) for (const [to, what] of [[`https://github.com/${claims.windows.repository}/blob/${file.tag}/installer/TERMS.txt`, 'terms'], [`${WINDOWS_PAGE}/tag/${file.tag}`, 'release page']]) need(box.includes(`href="${to}"`), `${f}: no link to the ${what} before the download for Windows`);
          need(/^[^<]* for Windows\b/.test(html.slice(html.indexOf('>', i) + 1)), `${f}: a file for Windows whose link does not say so`);
        } else if (/\/releases\/download\//.test(t.href) || /\.(?:dmg|zip|exe|msi|pkg)$/i.test(u.pathname)) {
          const review = approved.find((a) => t.href.startsWith(`${RELEASES_PAGE}/download/${a.tag}/`));
          need(/^[^<]* for Mac\b/.test(html.slice(html.indexOf('>', html.indexOf(`href="${t.href}"`)) + 1)), `${f}: a file for the Mac whose link does not say so`);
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
    // The Windows version is an early preview. No page says more of it than its own notes, and each one that speaks of it leads to the warnings.
    need(!WINDOWS_TOO_MUCH.test(words), `${f}: says too much about Windows, or that there is nothing: "${WINDOWS_TOO_MUCH.exec(words)?.[0]}"`);
    if (/(?:preview|version|app|files) for Windows|Windows (?:preview|version|app|files)/i.test(html.split('<footer>')[0].replace(/<head>[^]*?<\/head>/, '').replace(/<[^>]*>/g, ' '))) need(ids[f].has('dl-windows') || html.includes(`href="${base}downloads/#dl-windows"`), `${f}: speaks of the Windows version without a link to its warnings`);
  }
  const map = [...(files['sitemap.xml'] ?? '').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  need(map.join() === site.pages.filter((p) => !p.hidden).map((p) => site.origin + base + p.path).join(), 'sitemap.xml: pages');
  const words = have.filter((f) => !/\.(?:webp|png|mp4|webm|m4a|glb)$/.test(f));
  for (const f of have.filter((x) => x.endsWith('.webp') && !x.startsWith('assets/media/'))) {
    const b = Buffer.from(files[f], 'latin1'), at = b.subarray(0, 1 << 20).toString('latin1');
    need(at.startsWith('RIFF') && at.slice(8, 12) === 'WEBP' && b.length < (f.startsWith('assets/mascot-unfold-') ? 340_000 : 80_000), `${f}: not a WebP picture, or too large`);
    need(!/EXIF|XMP |ICCP/.test(at.slice(0, 64)) && !/<x:xmpmeta|Exif\0\0/.test(at), `${f}: carries notes about its origin`);
  }
  for (const f of have.filter((x) => x.endsWith('.png'))) { const text = Buffer.from(files[f], 'latin1').toString('latin1'); need(text.startsWith('\x89PNG') && text.length < 150_000 && !/tEXt|iTXt|zTXt|eXIf|tIME/.test(text), `${f}: not a PNG picture, too large, or with notes about its origin`);
    // The number in the name of an icon is its size, and it is small enough for every page.
    const size = /-icon-(\d+)\.png$/.exec(f); if (size) { const b = Buffer.from(files[f], 'latin1'); need(b.readUInt32BE(16) === Number(size[1]) && b.readUInt32BE(20) === Number(size[1]) && b.length < 20_000, `${f}: another size than its name says, or too large`); } }
  // The large sheets for the motion are loaded by a click only, never by the page itself.
  for (const f of pages) need(!/<(?:img|source|link)\b[^>]*mascot-unfold-/.test(files[f]), `${f}: loads the pictures of the motion at once`);
  for (const p of site.pages.filter((x) => x.hidden)) for (const f of pages) need(!files[f].includes(`href="${base}${p.path}"`) , `${f}: links to the hidden page ${p.path}`);
  // Pictures, film and models are looked through as well. Only the e-mail rule is left out there: chance bytes look like one.
  for (const f of have.filter((x) => !words.includes(x))) { const text = Buffer.from(files[f], 'latin1').toString('latin1'); for (const [r, what] of [PRIVATE[0], PRIVATE[2]]) need(!r.test(text), `${f}: contains ${what}`); }
  for (const f of words) for (const [r, what] of PRIVATE) need(!r.test(files[f]), `${f}: contains ${what}: ${r.exec(files[f])?.[0].slice(0, 40)}`);
  // The 3D engine has rules of its own, see tools/lib/engine.mjs: it may do less than a script of ours, and it draws on a canvas of its own.
  const SCENE = 'assets/scene/', isEngine = (f) => f.startsWith(SCENE) && f.endsWith('.mjs');
  bad.push(...judgeEngine(Object.fromEntries(have.filter(isEngine).map((f) => [f.slice(SCENE.length), files[f]]))).map((m) => `assets/${m}`));
  // The parts of the world on the home page, which are ours, may do even less.
  const PARTS = 'assets/world/', isPart = (f) => f.startsWith(PARTS) && f.endsWith('.mjs');
  bad.push(...judgeWorld(Object.fromEntries(have.filter(isPart).map((f) => [f.slice(PARTS.length), files[f]]))).map((m) => `assets/${m}`));
  for (const f of have.filter((x) => /\.m?js$/.test(x) && !isEngine(x) && !isPart(x))) {
    // alive.mjs may load two scripts of ours later: one so that the first view stays light, and the sounds after a press.
    const ALIVE = 'assets/alive.mjs', later = "import('./living.mjs')", heard = "import('./sounds.mjs')";
    // lamp.mjs loads the stage for the 3D example after a press, and with it the engine.
    const LAMP = 'assets/lamp.mjs', stage = "import('./lampstage.mjs')";
    // world.mjs loads the parts of the world once it knows that things may move, and keeps one word on the device: whether the sound is on.
    const HOME = 'assets/world.mjs', parts = `import('./world/${WORLD.first}')`, keeps = ['localStorage.getItem(KEEP)', "localStorage.setItem(KEEP, want ? 'on' : 'off')"];
    // The first lines of a script may take functions from other files of ours. Nothing else can be loaded, and nothing further down.
    const LINE = /import \{[\w, ]+\} from '\.\/((?:scene\/)?[a-z_]+\.mjs)';\n/g, first = (text) => /^(?:import \{[\w, ]+\} from '\.\/(?:scene\/)?[a-z_]+\.mjs';\n)*/.exec(text)[0], known = (list, name) => { if (!list.has(name) && have.includes(name)) { list.add(name); for (const m of first(files[name]).matchAll(LINE)) known(list, `assets/${m[1]}`); if (name === ALIVE && files[name].includes(later)) known(list, 'assets/living.mjs'); if (name === ALIVE && files[name].includes(heard)) known(list, 'assets/sounds.mjs'); if (name === LAMP && files[name].includes(stage)) known(list, 'assets/lampstage.mjs'); if (name === HOME && files[name].includes(parts)) known(list, `assets/${WORLD.reader.slice(3)}`); } return list; };
    need(site.pages.some((p) => allScripts(site, media, p).some((s) => known(new Set(), `assets/${s}`).has(f))), `${f}: a script that no page names`);
    // The 3D figure and the living mascot may load their model, and he his sounds: these calls and no others, and the page's own rules allow only this website.
    const model = (from, what = 'model') => `fetch(${from}.dataset.${what}, { credentials: 'omit', redirect: 'error' })`, may = { 'assets/figure.mjs': [model('slot'), "document.createElement('canvas')"], [ALIVE]: [model('canvas'), "document.createElement('canvas')", later, model('canvas', 'sounds'), heard], [LAMP]: [stage], [HOME]: ["document.createElement('canvas')", "'http://www.w3.org/2000/svg'", parts, ...keeps], 'assets/lampstage.mjs': ["document.createElement('canvas')"] }[f] ?? [], figure = may.reduce((text, call) => text.replace(call, ''), files[f]);
    const own = first(figure), rest = own.replace(LINE, (l, name) => (have.includes(`assets/${name}`) ? '' : l)) + figure.slice(own.length);
    const code = rest.replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, '');
    need(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|import|eval|Function|localStorage|sessionStorage|indexedDB|cookie|innerHTML|outerHTML|insertAdjacentHTML|write|open|location)\b|https?:/.test(code), `${f}: may send, store or load something`);
    if (f === HOME) need(/ KEEP = 'denbox-sound';/.test(files[f]) && !/\bKEEP\b/.test(code.replace("KEEP = 'denbox-sound'", '')), `${f}: keeps something else than the sound`);
    need(f === 'assets/unfold.mjs' || !/\bImage\b|\.src(?:set)?\b|createElement\((?!'(?:p|li|ul|a|b|strong|span|div|option)')/.test(code), `${f}: only the motion of the robot may load pictures`);
  }
  for (const f of have.filter((x) => x.endsWith('.css'))) need(!/url\(|@import/i.test(files[f]), `${f}: loads something`);
  return bad;
}

export function readFolder(folder) {
  const files = {};
  for (const e of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const full = path.join(e.parentPath, e.name);
    if (e.isDirectory()) continue;
    files[path.relative(folder, full).split(path.sep).join('/')] = e.isFile() ? readFileSync(full, /\.(?:webp|png|mp4|webm|m4a|glb)$/.test(e.name) ? 'latin1' : 'utf8') : '(not a plain file)';
  }
  return files;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), at = args.indexOf('--media'), from = at < 0 ? undefined : args.splice(at, 2)[1];
  const { site, claims, approved, windows, snapshot, models, media, notices, rewrite, sources, absolutes, scripts, engine } = inputs({ media: from });
  const folder = path.join(args[0] ?? 'build/site', site.base), files = readFolder(folder);
  const bad = [...judgeNumbers({ approved, claims, notices, engine: engine.list }), ...judgeWording({ files: { ...Object.fromEntries(Object.entries(sources).map(([id, text]) => [`content/${id}.md`, text])), 'data/claims.json': JSON.stringify(claims.claims, null, 1) }, rewrite, claims, notices }), ...judgeLinks({ sources, claims, notices }), ...judgeButtons({ ...await collect({ snapshot, approved }), windows: savedWindows(windows) }, claims.source.tag), ...judgeAbsolutes({ sources, claims, absolutes }), ...judgeFixed(scripts), ...differs(engine.list.files, sums(engine.files), 'in assets/scene: node tools/scene.mjs copies it from the app'), ...judgeSite({ files, site, claims, approved, windows, media }), ...judgeModels(models, claims), ...judgeKinds(models), ...judgeApproved(snapshot, approved), ...judgeWindows({ windows, claims })];
  const size = Object.keys(files).reduce((n, f) => n + statSync(path.join(folder, f)).size, 0);
  console.log(bad.length ? bad.join('\n') : `OK: ${Object.keys(files).length} files, ${Math.round(size / 1000)} kB. Links, places, structure, download address, release data and private data checked. ${models.models.length} models in the catalog.`);
  process.exitCode = bad.length ? 1 : 0;
}
