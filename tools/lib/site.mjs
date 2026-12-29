// Turns content/*.md and data/*.json into pages. Pure: takes everything as arguments, returns { path: text }.
import { gzipSync } from 'node:zlib';
import { outside } from './address.mjs';
import { judgeMarkup } from './markup.mjs';
import { escapeHtml, day, megabytes, grouped, cleanText } from './text.mjs';
import { markdown, inline } from './markdown.mjs';
import { ladder, modelCards } from './cards.mjs';
import { calculator, ceilingExample, usualCases } from './calculator.mjs';
import { moonrise } from './moonrise.mjs';
import { approvals, trace } from './example.mjs';
import { lamp, lampTable } from './lamp.mjs';
import { story } from './story.mjs';
import { EMPTY, allScripts, figureParts, filmBlock, aliveParts, judgeMedia, loads, mediaFiles, policy, screenshot, scriptFiles, soundCue } from './media.mjs';
import { world, worldPart } from './world.mjs';
import { fan, pointing, sketch, styleBlock } from './design.mjs';
import { RELEASES_PAGE, compareTags, officialLink } from './releases.mjs';
import { kindNames } from './models.mjs';
import { WINDOWS_PAGE, savedWindows } from './windows.mjs';

// Pictures of the mascot. Each exists for light and dark and in two sizes.
const SCENES = {
  awake: (name) => `${name}, the DENBOX robot, is small, yellow and shaped like a cube. He hovers with three fins open and looks at you with one upright blue eye in a dark window.`,
  folded: (name) => `${name} folded up: a closed yellow cube with an ivory base and a dark window.`,
};

const STATE = { available: 'Available', preview: 'Preview', planned: 'Planned' };

/**
 * The only script a page may have. Files that load others (.mjs) are modules.
 * early: the script shows a part of the page, such as the calculator. The browser then draws the page once, with that part, and nothing moves.
 */
export const scriptTag = (base, name, early = false) => `<script ${name.endsWith('.mjs') ? 'type="module" ' : ''}src="${base}assets/${name}"${name.endsWith('.mjs') ? '' : ' defer'}${early ? ' blocking="render"' : ''}></script>`;
/** Scripts the browser waits for before it draws: an early one, and the small one that shows the button on the lamp. In Chrome a page that is drawn before its scripts have run often lost the fade from the page before. */
export const waitsFor = (page, script) => script === 'lamp.mjs' || !!page.early && script === page.script;
/** Files that such a script takes functions from. Named in the page, they travel together with it instead of after it. */
export const alongside = (assets, page) => page?.early || page?.lamp ? [...(assets[page.early ? page.script : 'lamp.mjs'] ?? '').matchAll(/^import \{[\w, ]+\} from '\.\/([a-z]+\.mjs)';$/gm)].map((m) => m[1]) : [];

/** Style and script files without the comments on lines of their own and without indents. The full files are in the repository. */
/** What stands between "only with the mascot" and "until here" in a style sheet stays away without him. */
export function lean(name, text, mascot = true) {
  // The tests build the website more than a thousand times with the same files.
  const key = `${name} ${mascot}`, before = made.get(key); if (before?.text === text) return before.lean;
  const lean = shorter(name, text, mascot); made.set(key, { text, lean }); return lean;
}
const made = new Map();
function shorter(name, text, mascot) {
  if (!mascot && name.endsWith('.css')) text = text.replace(/\/\* only with the mascot[^]*?\/\* until here \*\//g, '');
  if (name.endsWith('.css')) return text.replace(/\/\*[^]*?\*\//g, '').replace(/^\s+|[ \t]+$/gm, '');
  if (/\.m?js$/.test(name)) return text.replace(/^[ \t]*\/\*[^]*?\*\/[ \t]*\n/gm, '').replace(/^[ \t]*\/\/.*\n/gm, '');
  return text;
}

/** How much disk space a model takes, from the smallest to the largest download in our list that the app can run. */
export function modelSizes(list) {
  const sizes = list.filter((m) => m.denbox.state !== 'not-supported' && Number.isFinite(m.downloadBytes)).map((m) => Math.max(1, Math.round(m.downloadBytes / 1e9)));
  if (!sizes.length) throw new Error('models.json: no model with a known size');
  return `${Math.min(...sizes)} to ${Math.max(...sizes)} GB`;
}

/** Lines for some cases only: "?name text" stays while the case is given, "!name text" while it is not. {word} is replaced by a value of the case, on every line also by one of values. */
export function pick(source, cases, name, values = {}) {
  source = source.replace(/\{([a-z]+)\}/g, (whole, k) => (Object.hasOwn(values, k) ? values[k] : whole));
  return source.split('\n').flatMap((l) => {
    const m = /^([?!])([a-z]+(?:-[a-z]+)*)(?: (.*))?$/.exec(l);
    if (!m) return [l];
    if (!Object.hasOwn(cases, m[2])) throw new Error(`${name}: unknown case "${m[2]}"`);
    if ((m[1] === '?') !== Boolean(cases[m[2]])) return [];
    return [(m[3] ?? '').replace(/\{([a-z]+)\}/g, (_, k) => { if (cases[m[2]]?.[k] === undefined) throw new Error(`${name}: unknown value {${k}}`); return cases[m[2]][k]; })];
  }).join('\n');
}

export function readPage(source, name) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replace(/\r\n?/g, '\n'));
  if (!m) throw new Error(`${name}: no header between --- lines`);
  const head = {};
  for (const l of m[1].split('\n')) {
    const k = /^([a-z]+):\s*(.*)$/.exec(l);
    if (!k) throw new Error(`${name}: cannot read header line "${l}"`);
    head[k[1]] = k[2].trim();
  }
  for (const k of ['title', 'description']) if (!head[k]) throw new Error(`${name}: ${k} is missing`);
  return { ...head, claims: (head.claims ?? '').split(/[\s,]+/).filter(Boolean), body: m[2] };
}

/** Marks each link that fills its paragraph, list entry or cell. On a touch screen it gets more room (assets/site.css). */
const alone = (html) => html.replace(/<(p|li|td|dd)(?: class="([^"]*)")?>(<a [^>]*>(?:[^<]|<(?!\/a>))*<\/a>)<\/\1>/g, (_, tag, c, link) => `<${tag} class="${c ? `${c} ` : ''}alone">${link}</${tag}>`);

/** Fields of our data that become part of an address, a class or an id. They have a fixed form, so nothing else can hide in them. */
function judgeFields({ claims, models, experiments, development }) {
  const bad = [], need = (ok, where, v) => { if (!ok) bad.push(`${where}: ${JSON.stringify(v ?? null).slice(0, 60)}`); }, NAME = /^[A-Za-z0-9._-]+$/, FILE = /^(?!.*\.\.)[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;
  for (const s of [claims.source, claims.windows]) { need(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(s.repository), 'claims.json, repository', s.repository); need(NAME.test(s.tag), 'claims.json, tag', s.tag); }
  for (const [set, list] of [['claims.json', claims.claims], ['experiments.json', experiments.experiments]]) for (const [id, x] of Object.entries(list)) {
    if (set === 'claims.json') need(Object.hasOwn(STATE, x.state), `${set}, state of ${id}`, x.state);
    for (const e of x.evidence ?? []) need(e.asset === undefined ? FILE.test(e.file) : NAME.test(e.asset), `${set}, source of ${id}`, e.file ?? e.asset);
  }
  for (const m of models.models) { need(/^[a-z0-9][a-z0-9.-]*$/.test(m.id), 'models.json, id', m.id); need(NAME.test(m.format), `models.json, format of ${m.id}`, m.format); need(/^[a-z-]+$/.test(m.denbox.state), `models.json, state of ${m.id}`, m.denbox.state); }
  for (const c of development.changes) { need(/^[0-9a-f]{7,40}$/.test(c.commit), 'development.json, commit', c.commit); need(FILE.test(c.file), 'development.json, file', c.file); }
  return bad;
}

export function buildSite({ site, claims, releases, sources, assets, drawings, models, example, experiments, development, project, notices = { news: {}, replaced: {} }, windows, media = EMPTY, mediaContent = {}, base = site.base, build = {} }) {
  if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(base)) throw new Error(`The base path must start and end with "/": ${base}`);
  const byId = new Map(site.pages.map((p) => [p.id, p]));
  // Windows is no channel of the Mac: another repository, other files, other words. Without a fresh answer from GitHub the saved copy counts.
  const win = releases.windows ?? savedWindows(windows);
  const files = {}, wrong = judgeMedia(media, mediaContent, claims.source.tag);
  if (wrong.length) throw new Error(`film, sound, screenshots:\n${wrong.join('\n')}`);
  const odd = judgeFields({ claims, models, experiments, development }); if (odd.length) throw new Error(`data that cannot be used:\n${odd.join('\n')}`);

  // In the tab of the browser stands the icon of the app. Without the mascot it is a neutral drawing.
  const tab = site.mascot.shown ? `<link rel="icon" href="${base}assets/mascot-icon-32.png" type="image/png">\n<link rel="apple-touch-icon" href="${base}assets/mascot-icon-180.png">` : `<link rel="icon" href="${base}assets/icon.svg" type="image/svg+xml">`;
  // Lines of a text that stand only in one case, see pick().
  const cases = { mascot: site.mascot.shown ? { name: site.mascot.name } : null };
  // A version that was replaced is never offered, whatever its review says.
  for (const r of [releases.stable, releases.preview]) if (r?.offer.ok && notices.replaced[r.tag_name]) throw new Error(`${r.tag_name} was replaced by ${notices.replaced[r.tag_name].by} and must not be offered (data/notices.json)`);
  // Nor does a page lead to it if GitHub should show it again.
  releases = Object.fromEntries(Object.entries(releases).map(([k, r]) => [k, r?.tag_name && notices.replaced[r.tag_name] ? null : r]));

  const address = (target, page) => {
    const m = /^page:([a-z]+)(#[a-z0-9-]+)?$/.exec(target);
    if (m) {
      if (!byId.has(m[1])) throw new Error(`${page}: link to unknown page "${m[1]}"`);
      return base + byId.get(m[1]).path + (m[2] ?? '');
    }
    if (/^#[a-z0-9-]+$/.test(target)) return target;
    if (!outside(target, site.linkHosts)) throw new Error(`${page}: address not allowed: ${target}`);
    return target;
  };

  const evidenceLink = (e) => {
    const { repository, tag } = e.in === 'windows' ? claims.windows : claims.source;
    return e.asset ? { words: `${e.asset} in ${tag}`, href: `https://github.com/${repository}/releases/tag/${tag}` }
      : { words: e.in === 'windows' ? `${e.file} (Windows)` : e.file, href: `https://github.com/${repository}/blob/${tag}/${e.file}` };
  };
  /** Large figures with a bar each, on one scale. Every figure has to stand in the words of the statement, so no number lives in two places. */
  function results(x, words, where) {
    if (!x.show) return '';
    const most = Math.max(...x.show.figures.map(([n]) => Number(n)));
    return `<dl class="numbers">${x.show.figures.map(([n, unit, name]) => {
      if (!new RegExp(`(?<![\\d.])${n.replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(words)) throw new Error(`${where}: the figure ${n} is not in its statement`);
      return `<div><dt>${escapeHtml(name)}</dt><dd><strong>${n}</strong> ${escapeHtml(unit)}${x.show.bars ? `<svg class="meter" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="all" width="100" height="4"/><rect class="value" width="${(Number(n) / most * 100).toFixed(1)}" height="4"/></svg>` : ''}</dd></div>`;
    }).join('')}</dl>${x.show.note ? `<p class="fine">${escapeHtml(x.show.note)}</p>` : ''}`;
  }
  /** One experiment: the result comes from the statement in claims.json, so no number stands in two places. */
  function experiment(id, page, used) {
    const x = experiments.experiments[id];
    if (!x) throw new Error(`${page}: unknown experiment "${id}"`);
    const c = claimOf(x.claim, page); used.add(x.claim);
    const records = new Map([...c.evidence, ...x.evidence].map((e) => { const l = evidenceLink(e); return [l.href, `<a href="${escapeHtml(l.href)}">${escapeHtml(l.words)}</a>`]; }));
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `<div class="experiment">${results(x, `${c.text} ${x.also ?? ''} ${c.limit}`, id)}<p>${escapeHtml(c.text)}</p>${x.also ? `<p>${escapeHtml(x.also)}</p>` : ''}
<dl class="facts">${row('When', `<time datetime="${x.date}">${day(x.date)}</time>, version ${escapeHtml(x.version)}`)}${row('How', escapeHtml(x.method))}${row('Mac', escapeHtml(experiments.mac))}${row('Limits', escapeHtml(c.limit))}${row('Public record', [...records.values()].join(', '))}</dl></div>`;
  }
  const claimOf = (id, page) => { const c = claims.claims[id]; if (!c) throw new Error(`${page}: unknown statement "${id}"`); return c; };
  // The versions the pages describe. A page writes {mac} or {windows}, so that no number is forgotten at the next release.
  const numbers = { mac: claims.source.tag.slice(1), windows: claims.windows.tag.slice(1) }, numbered = (s) => s.replace(/\{(mac|windows)\}/g, (_, k) => numbers[k]);
  const kinds = { works: kindNames(models.kinds?.works), gone: kindNames(models.kinds?.gone) };
  const badge = (state, label) => `<span class="state state-${label ? 'record' : state}">${escapeHtml(label ?? STATE[state])}</span>`;

  // ---------- release blocks ----------
  const official = `<a href="${RELEASES_PAGE}">the official release page on GitHub</a>`;
  const officialWindows = `<a href="${WINDOWS_PAGE}">the official release page for Windows on GitHub</a>`;
  const checked = (data = releases, place = official) => data.state === 'none' ? ''
    : data.state === 'live' ? `<p class="fine">Checked against GitHub on ${day(data.verifiedAt)}.</p>`
      : `<p class="fine">From our saved copy, last checked against GitHub on ${day(data.verifiedAt)}. There may be something newer on ${place}.</p>`;

  /** Signature and notarization in words, from the review of the release. */
  const signing = (review) => `${review.signed ? 'Signed with an Apple Developer ID' : 'No Apple Developer ID signature'}, ${review.notarized ? 'notarized by Apple' : 'not notarized'}`;

  /** The two apps side by side. Only a file that passed every check has a chip and a size here. The buttons for the files stand further down, after the warnings. */
  function overview() {
    const twin = (name, r, o, state, facts, target, words) => `<div class="box twin"><p class="twin-name">${name}</p><p><strong>${r ? `Version ${escapeHtml(r.tag_name.slice(1))}` : state}</strong>${r && !o ? ', no verified file' : ''}</p>${o ? `<ul>${facts(o).map((f) => `<li>${f}</li>`).join('')}</ul>` : ''}<p><a href="#${target}">${words}</a></p></div>`;
    const mac = releases.stable?.offer.ok ? ['stable', releases.stable] : ['preview', releases.preview], w = win.release, unknown = 'Not known right now', none = 'Nothing at the moment';
    const sign = (review) => (review.signed && review.notarized ? 'Signed and notarized by Apple' : 'Not signed or notarized by Apple');
    return `${releases.stable?.offer.ok ? '' : `<p class="fine">There is no stable version yet. It has to be signed with an Apple Developer ID and notarized by Apple first.</p>`}<div class="twins">${twin('Mac', mac[1], mac[1]?.offer.ok && mac[1].offer, releases.state === 'none' ? unknown : none, (o) => [mac[0] === 'stable' ? 'Stable version' : 'Developer preview', `Macs with ${escapeHtml(o.review.chip)}, macOS ${escapeHtml(o.review.minimumMacOS)} or later`, sign(o.review), megabytes(o.file.size)], `dl-${mac[0]}`, 'Get the Mac app')}${
      twin('Windows', w, w?.offer.ok && w.offer, win.state === 'none' ? unknown : none, (o) => ['Early preview, does much less', 'Windows 11, Intel or AMD, 64 bit', 'Not signed', `${megabytes(o.files.setup.size)}, as a ZIP ${megabytes(o.files.zip.size)}`], 'dl-windows', 'Get the preview for Windows')}</div>`;
  }

  /** The icon of the app beside its download, so that people recognize it in the Finder. With the mascot only: he is on it. */
  const appIcon = site.mascot.shown ? `<img class="app-icon" src="${base}assets/mascot-icon-144.webp" width="72" height="72" alt="The icon of the app: a yellow robot on a graphite tile">` : '';

  function download(channel) {
    const r = releases[channel];
    if (channel === 'stable' && releases.state !== 'none' && !r) return '';
    const name = channel === 'stable' ? 'Stable version for Mac' : 'Developer preview for Mac';
    const open = `<section class="box${r?.offer?.ok ? ' box-main' : ''}" aria-labelledby="dl-${channel}"><h2 id="dl-${channel}">${name}</h2>`;
    if (releases.state === 'none') return `${open}<p>We can’t show verified release data right now. You can look at ${official}.</p></section>`;
    if (!r) return `${open}<p>${channel === 'stable' ? 'There is no stable version yet.' : 'There is no preview at the moment.'}</p>${channel === 'stable' ? '<p>A stable version has to be signed with an Apple Developer ID and notarized by Apple first.</p>' : ''}</section>`;
    const version = escapeHtml(r.tag_name.slice(1));
    if (!r.offer.ok) return `${open}<p>Version ${version} was published on ${day(r.published_at)}. We haven’t been able to match its file with its checksum and our own review, so there is no download button here.</p><p>You can read about it on <a href="${escapeHtml(r.html_url)}">its release page on GitHub</a>.</p>${checked()}</section>`;
    const { file, review } = r.offer;
    const warning = review.signed && review.notarized ? '' : `<div class="warning" role="note"><p><strong>Read this first.</strong> This file is ${review.signed ? 'signed but' : 'not signed with an Apple Developer ID, and it is'} not notarized by Apple. Apple has not checked it. macOS will probably refuse to open it at first.</p><p>It is meant for developers and technical testers. If you are not sure, wait for a stable version.</p></div>`;
    const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `${open}${appIcon}<p>Version ${version}, published on ${day(r.published_at)}.</p>${warning}
<dl class="facts">${fact('Chip', `${escapeHtml(review.chip)}. It doesn’t run on Macs with an Intel processor`)}${fact('System', `macOS ${escapeHtml(review.minimumMacOS)} or later`)}${r.tag_name === claims.source.tag ? fact('Memory', escapeHtml(claims.claims['free-memory'].short)) : ''}</dl>
<details class="more"><summary>File, size and checksum</summary><div><dl class="facts">${fact('Channel', channel === 'stable' ? 'Stable' : 'Developer preview')}${fact('Signature', signing(review))}${fact('Tested on', escapeHtml(review.testedOn))}${fact('File', `<code>${escapeHtml(file.name)}</code>`)}${fact('Size', `${megabytes(file.size)} (${grouped(file.size)} bytes)`)}${fact('SHA-256', `<code>${file.sha256}</code>`)}${fact('Source', `<a href="https://github.com/${claims.source.repository}/tree/${r.commit}">${escapeHtml(r.tag_name)}, commit ${r.commit.slice(0, 7)}</a>`)}</dl></div></details>
<p class="actions"><a class="button" href="${escapeHtml(file.url)}">Download ${channel === 'stable' ? 'DENBOX AI' : 'the preview'} for Mac (${megabytes(file.size)})</a> <a href="${escapeHtml(r.html_url)}">All files and notes on GitHub</a></p>
<p><a href="#check-the-file-on-a-mac">Check the file before you open it</a></p>
${checked()}</section>`;
  }

  /** The box for Windows. The warning, the terms and the way to the list of what is missing stand before the files. tools/check.mjs looks for each of them. */
  function downloadWindows() {
    const r = win.release, open = `<section class="box" aria-labelledby="dl-windows"><h2 id="dl-windows">Early preview for Windows</h2>`, elsewhere = `<p class="fine">If another website offers DENBOX AI for Windows, don’t open it. The files come only from ${officialWindows}.</p>`;
    if (win.state === 'none') return `${open}<p>We can’t show verified release data right now. You can look at ${officialWindows}.</p></section>`;
    if (!r) return `${open}<p>There is no preview for Windows at the moment.</p>${checked(win, officialWindows)}</section>`;
    const version = escapeHtml(r.tag_name.slice(1)), about = `<a href="${escapeHtml(r.html_url)}">its release page on GitHub</a>`;
    if (!r.offer.ok) return `${open}<p>Version ${version} was published on ${day(r.published_at)}. We haven’t been able to match its files with their checksums and our own review, so there is no download button here.</p><p>You can read about it on ${about}.</p>${checked(win, officialWindows)}</section>`;
    const { files: { setup, zip } } = r.offer, fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`, file = (f) => `<code>${escapeHtml(f.name)}</code><br>${megabytes(f.size)} (${grouped(f.size)} bytes)<br>SHA-256 <code>${f.sha256}</code>`;
    return `${open}<p>Version ${version}, published on ${day(r.published_at)}. For PCs with Windows 11. It doesn’t run on a Mac.</p>
<div class="warning" role="note"><p><strong>Read this first.</strong> This is an early preview, for people who like to try things. Please don’t use it for anything that matters.</p><p>It is not signed. Windows warns before running it.</p><p>Smart App Control blocks it. With Smart App Control on, it can’t run on your PC. Leave Smart App Control on.</p><p>It was tested only on GitHub’s Windows Server 2025, and on no real PC.</p></div>
<p><strong>It does much less than the Mac app.</strong> What it can do and what it can’t do yet is on ${about}.</p>
<p><strong>Terms:</strong> to install, use or pass on this version, you have to accept <a href="https://github.com/${claims.windows.repository}/blob/${escapeHtml(r.tag_name)}/installer/TERMS.txt">the terms for code of Microsoft</a> that is inside it.</p>
<dl class="facts">${fact('System', 'Windows 11, 64 bit. Not Windows 11 in S mode')}${fact('Chip', 'Intel or AMD, 64 bit. Not made for ARM (Snapdragon)')}</dl>
<details class="more"><summary>Files, sizes and checksums</summary><div><dl class="facts">${fact('Channel', 'Early preview')}${fact('Signature', 'None')}${fact('Tested on', 'GitHub’s Windows Server 2025, no real PC')}${fact('Installer', file(setup))}${fact('ZIP', file(zip))}${fact('Source', `<a href="https://github.com/${claims.windows.repository}/tree/${r.commit}">${escapeHtml(r.tag_name)}, commit ${r.commit.slice(0, 7)}</a>`)}</dl></div></details>
<p class="actions"><a class="button button-quiet button-ink" href="${escapeHtml(setup.url)}">Download the installer for Windows (${megabytes(setup.size)})</a> <a href="${escapeHtml(zip.url)}">Download the ZIP for Windows (${megabytes(zip.size)})</a></p>
<p><a href="#check-the-file-on-windows">Check the file before you open it</a></p>
${elsewhere}${checked(win, officialWindows)}</section>`;
  }

  function checksumWindows(page) {
    const r = win.release;
    if (!r?.offer.ok) return `<p>The checksums are listed with the files on ${officialWindows}.</p>`;
    const { setup, zip } = r.offer.files, line = (f) => `\`\`\`\nGet-FileHash "$HOME\\Downloads\\${f.name}"\n\`\`\``, sum = (f) => `\`\`\`\n${f.sha256}\n\`\`\``;
    return markdown(`1. Open the app Terminal. It comes with Windows 11.\n2. Copy the line for your file, paste it there and press Enter. It is for a file in your Downloads folder.\n\nFor the installer:\n\n${line(setup)}\n\nThe number under Hash must be this one:\n\n${sum(setup)}\n\nFor the ZIP:\n\n${line(zip)}\n\nThe number must be this one:\n\n${sum(zip)}\n\nLarge and small letters make no difference. If anything else is different, delete the file and don’t open it.${r.assets.some((a) => a.name === 'SHA256SUMS.txt') ? ` The file \`SHA256SUMS.txt\` on [the release page](${r.html_url}) lists the same numbers.` : ''}`, { link: (t) => address(t, page) }).html;
  }
  /** The versions for Windows, on the Versions page. What each can do stands on its release page. */
  const historyWindows = () => (win.release ? `<article class="release"><h3>${escapeHtml(win.release.tag_name.slice(1))} for Windows</h3><p class="fine">Early preview, not signed, published on ${day(win.release.published_at)}. <a href="${escapeHtml(win.release.html_url)}">Release page of ${escapeHtml(win.release.tag_name)} for Windows</a></p></article>` : `<p>There is no preview for Windows to show at the moment. You can look at ${officialWindows}.</p>`) + checked(win, officialWindows);
  /** What can be downloaded today, in two rows with the way there. */
  const today = (page) => `<dl class="today">${[['Mac', releases.stable?.offer.ok ? releases.stable : releases.preview, 'page:downloads#dl-' + (releases.stable?.offer.ok ? 'stable' : 'preview'), releases.stable?.offer.ok ? 'Stable version' : 'Developer preview'], ['Windows', win.release, 'page:downloads#dl-windows', 'Early preview']].map(([name, r, to, kind]) => `<div><dt>${name}</dt><dd>${r?.offer.ok ? `<strong>${escapeHtml(r.tag_name.slice(1))}</strong> <span>${kind}${r.offer.review?.signed ? '' : ', not signed'}</span>` : '<span>Not known right now</span>'} <a href="${address(to, page)}">Get it<span class="unseen"> for ${name}</span></a></dd></div>`).join('')}</dl>`;
  /** One line on the pages that describe the Mac app only. */
  const macNote = () => `<p class="fine">This page describes the Mac app. The early preview for Windows does much less and is not signed. <a href="${address('page:downloads#dl-windows', 'mac-note')}">About the Windows preview</a></p>`;

  function checksum(page) {
    const r = [releases.stable, releases.preview].find((x) => x?.offer.ok);
    if (!r) return `<p>The checksum is listed with each file on ${official}.</p>`;
    const { name, size, sha256 } = r.offer.file, list = [`${name}.sha256`, 'SHA256SUMS.txt'].find((n) => r.assets.some((a) => a.name === n));
    return markdown(`1. Click the file in Finder and press Command-I. The size must be ${grouped(size)} bytes.\n2. Open the Terminal app. It comes with every Mac.\n3. Copy this line, paste it there and press Return:\n\n\`\`\`\nshasum -a 256 ~/Downloads/${name}\n\`\`\`\n\nAfter a moment you see a long row of letters and numbers. It must be exactly this one:\n\n\`\`\`\n${sha256}\n\`\`\`\n\nIf a single character is different, delete the file and don’t open it.${list ? `\n\nThe file \`${list}\` on [the release page](${r.html_url}) lists the same number.` : ''}`, { link: (t) => address(t, page) }).html;
  }

  function history() {
    // What the page says about a version that was replaced comes from data/notices.json, whatever GitHub shows. Nothing leads to its release page, except to one that may still be public ("public") while GitHub shows it.
    const gone = Object.entries(notices.replaced).map(([tag, r]) => ({ tag_name: tag, published_at: r.published, notes: {}, gone: !r.public || (releases.state !== 'none' && !releases.history.some((x) => x.tag_name === tag)), at: r.public && releases.history.find((x) => x.tag_name === tag)?.html_url }));
    return [...releases.history.filter((r) => !notices.replaced[r.tag_name]), ...gone].sort((a, b) => compareTags(b.tag_name, a.tag_name)).map((r, i) => {
      // An address of one of our own documents, written out in the notes, becomes a link with a short name. It would not fit on a small phone.
      // Notes from GitHub have straight apostrophes in their words, this page has curly ones.
      const words = (s) => markdown(s.replace(/`[^`]*`|https?:\/\/\S+|(?<=[A-Za-z])'(?=[a-z])/g, (x) => (x === "'" ? '’' : x)).replace(/(?<![(<\[\w/])https:\/\/github\.com\/OpenIteration\/DENBOX-AI\/blob\/v[\d.]+\/(?:docs\/)?([A-Z][A-Z_]*)\.md(?![\w#])/g, (url, name) => `[${name.replaceAll('_', ' ').toLowerCase()}](${url})`), { link: officialLink, top: 4 }).html;
      const old = notices.replaced[r.tag_name], news = notices.news[r.tag_name];
      const all = `${news ? news.map((p) => `<h4>${escapeHtml(p.title)}</h4><ul>${p.changes.filter((c) => !c.mascot || site.mascot.shown).map((c) => `<li>${escapeHtml(c.text.replace(/\{(works|gone)\}/g, (_, k) => kinds[k]))}</li>`).join('')}</ul>`).join('') : r.notes.changes ? `<h4>What is new</h4>${words(r.notes.changes)}` : ''}${r.notes.limits ? `<h4>Known limits</h4>${words(r.notes.limits)}` : ''}`;
      // Whoever has an older version reads first that there is a newer one, at the newest version and at each one before it. A replaced version has words of its own.
      const update = !old && !r.tag_name.includes('-') && notices.fix && releases.history.some((x) => x.tag_name === notices.fix.by) && compareTags(r.tag_name, notices.fix.by) <= 0 ? `<p><strong>${escapeHtml(notices.fix.text)}</strong></p><p><a href="${address('page:help#how-do-i-update-the-app', 'versions')}">How to update</a></p>` : '';
      // The newest version is open. The older ones are folded, but their warnings are not.
      return `<article class="release"><h3 id="${r.tag_name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}">${escapeHtml(r.tag_name.slice(1))}</h3><p class="fine">${notices.replaced[r.tag_name] ? `Developer preview, published on ${day(r.published_at)}.${r.gone ? ' It can’t be downloaded any more.' : ''}${r.at ? ` <a href="${escapeHtml(r.at)}">Release page of ${escapeHtml(r.tag_name)}</a>` : ''}` : `${r.prerelease ? 'Developer preview' : 'Stable version'}, published on ${day(r.published_at)}. <a href="${escapeHtml(r.html_url)}">Release page of ${escapeHtml(r.tag_name)}</a>`}</p>${
        old ? `<div class="warning" role="note"><p><strong>Don’t use this version any more.</strong> ${replacedBy(r.tag_name, old)}</p></div>` : ''}${update}${
        all && i ? `<details class="more"><summary>What changed in ${escapeHtml(r.tag_name.slice(1))}</summary><div>${all}</div></details>` : all}</article>`;
    }).join('\n') + checked();
  }

  /** Why a version was replaced, with a link to each public notice. */
  const reasons = (why) => { const all = why.map((w) => `<a href="${escapeHtml(address(w.url, 'notices'))}">${escapeHtml(w.text)}</a>`); return all.length < 3 ? all.join(', and ') : `${all.slice(0, -1).join(', ')}, and ${all.at(-1)}`; };
  const whatToDo = `<a href="${address('page:help#i-still-have-an-older-version', 'notices')}">What to do</a>`;
  /** What a version contains that its successor does not. Not a matter of safety. */
  const contains = (tag, old) => `${escapeHtml(tag.slice(1))} contains ${reasons(old.why)}.`;
  /** The one line about the correction in the newest version. Everybody with an older one reads it first. */
  const fix = (by) => (notices.fix?.by === by ? `${escapeHtml(notices.fix.text)} ` : '');
  const replacedBy = (tag, old) => (old.contains || !old.why.length ? `${fix(old.by)}${old.why.length ? `${contains(tag, old)} ` : ''}${whatToDo}` : `Please replace it with ${escapeHtml(old.by.slice(1))}. In ${escapeHtml(tag.slice(1))}, ${reasons(old.why)}. ${whatToDo}`);
  /** For people who still have a version that was replaced: one note for all versions with the same successor. The correction in the newest version comes first. What the others have in common is said once, and what a version only contains has a line of its own. "short" is for the page about security: it leaves the reasons to the Help page. */
  const outdated = (kind) => [...new Set(Object.values(notices.replaced).map((o) => o.by))].map((by) => {
    const all = Object.entries(notices.replaced).filter(([, o]) => o.by === by).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })), number = (tag) => escapeHtml(tag.slice(1));
    const olds = all.filter(([, o]) => !o.contains && o.why.length), more = all.filter(([, o]) => o.contains), lines = [];
    if (fix(by)) lines.push(`<strong>${fix(by).trim()}</strong>`, `<a href="${address('page:help#how-do-i-update-the-app', 'notices')}">How to update</a>`);
    if (olds.length) {
      const ask = `<strong>Do you still have version ${olds.map(([tag]) => number(tag)).join(' or ')}?</strong> Please replace it with ${number(by)}.`;
      const shared = olds[0][1].why.filter((w) => olds.every(([, o]) => o.why.some((x) => x.url === w.url)));
      const own = olds.map(([tag, o]) => [tag, o.why.filter((w) => !shared.some((x) => x.url === w.url))]).filter(([, why]) => why.length);
      lines.push(kind === 'short' ? `${ask} ${olds.length > 1 ? 'These versions have' : 'It has'} known security problems. ${whatToDo}`
        : `${ask} ${[...(shared.length ? [`In ${olds.map(([tag]) => number(tag)).join(' and ')}, ${reasons(shared)}.`] : []), ...own.map(([tag, why]) => `In ${number(tag)}${shared.length ? ' also' : ''}, ${reasons(why)}.`)].join(' ')} ${whatToDo}`);
    }
    if (kind !== 'short') for (const [tag, o] of more) lines.push(`<strong>Do you have version ${number(tag)}?</strong> ${contains(tag, o)}`);
    return `<div class="note">${lines.map((l) => `<p>${l}</p>`).join('')}</div>`;
  }).join('\n');

  /** The way to report a security problem, as far as GitHub offers one today. data/project.json says what there is. */
  function security(render) {
    const app = project.repositories['OpenIteration/DENBOX-AI'], policy = `[security page of the app](${site.app}/blob/main/SECURITY.md)`;
    if (!app.files['SECURITY.md']) throw new Error('the app has no SECURITY.md: the text about security has to be written again');
    const way = app.privateReporting ? `1. Open the [form for private reports](${site.app}/security/advisories/new) on GitHub. You need a free account. Only the people who look after the app can read what you write.
2. Write the version of the app, what you did and what happened.`
      : `1. Open an [issue of the app](${site.app}/issues) with the title “Security contact”. Write no details, because issues are public. You need a free GitHub account.
2. Wait for the answer. It tells you a private way to send the details. We can’t promise how fast it comes.
3. Send the version of the app, what you did and what happened.`;
    return render(`:::warn\n**Don’t describe a security problem in public.** Others could use it before it is fixed. That goes for issues, comments and proposed changes.\n:::\n\n${way}\n\nLeave out real chats, documents, passwords and tokens. The ${policy} describes the same way.${
      app.privateReporting ? '' : ` It also names a button, “Report a vulnerability”, on the [Security tab](${site.app}/security). The button was not there on ${day(project.checked)}. If you see it, use it instead of the issue.`}\n\n**Is it about this website?** Use the same way, and say that it is about the website.`);
  }
  /** The Windows app is a repository of its own, with a way of its own. */
  function securityWindows(render) {
    const at = `https://github.com/${claims.windows.repository}`, app = project.repositories[claims.windows.repository];
    if (!app.files['SECURITY.md']) throw new Error('the Windows app has no SECURITY.md: the text about security has to be written again');
    return render(`${app.privateReporting ? `Open the [form for private reports about the Windows app](${at}/security/advisories/new) on GitHub. You need a free account. Only the people who look after the app can read what you write.` : `Open an [issue of the Windows app](${at}/issues) with the title “Security contact”. Write no details, because issues are public. The answer tells you a private way to send them.`} The [security page of the Windows app](${at}/blob/main/SECURITY.md) says what to write.`);
  }
  function contributing(render) {
    // Each app by itself: one may have a guide while the other has none.
    const guide = (repository, name) => (project.repositories[repository].files['CONTRIBUTING.md'] ? `[The guide for contributors to the ${name}](https://github.com/${repository}/blob/main/CONTRIBUTING.md) says how to begin.` : `The ${name} has no written guide for contributors yet. Before you put much work into a change, open an issue and ask whether it fits.`);
    return render(`You can report mistakes, propose changes to the source, or try the app on a Mac that nobody has tested yet. [What has been tested](page:compatibility)

**Mac app.** ${guide('OpenIteration/DENBOX-AI', 'Mac app')} [Issues and ideas](${site.app}/issues), [proposed changes](${site.app}/pulls)

**Windows app.** ${guide(claims.windows.repository, 'Windows app')} [Issues of the Windows app](https://github.com/${claims.windows.repository}/issues)

**This website.** Did you find a mistake on a page, or a link that leads nowhere? [Issues of this website](${site.source}/issues)`);
  }

  /** Changes that are in no download. Shown on one page only, and only while the release they come after is the newest one. */
  function underDevelopment() {
    const newest = releases.history.find((r) => !notices.replaced[r.tag_name])?.tag_name;
    if (newest && newest !== development.after) return `<p>Version ${escapeHtml(newest.slice(1))} has just been published. We are going through this list again. Until then, <a href="${RELEASES_PAGE}/tag/${escapeHtml(newest)}">its release page</a> says what is in it.</p>`;
    const list = (stage) => `<ul class="claims">${development.changes.filter((c) => c.stage === stage).map((c) => `<li>${badge('planned')}<p>${escapeHtml(c.text)}</p></li>`).join('')}</ul>`;
    if (!development.changes.length) return `<p>There is no change to name here right now. What is in the published version stands in <a href="https://github.com/${claims.source.repository}/blob/${claims.source.tag}/docs/CHANGELOG.md">its list of changes</a>, written for developers.</p>`;
    return `${development.changes.some((c) => c.stage === 'source') ? `<h3>In the source, not in a download yet</h3>${list('source')}` : ''}
<h3>Drafts</h3><p>Drafts can be read by anyone. They have not been accepted into the app yet.</p>${list('draft')}
<p class="fine">This is a selection, as of ${day(development.checked)}. What is in the published version stands in <a href="https://github.com/${claims.source.repository}/blob/${claims.source.tag}/docs/CHANGELOG.md">its list of changes</a>, written for developers.</p>`;
  }

  /** The one line under the main button of the home page. */
  function ready() {
    const s = releases.stable, p = releases.preview, r = s?.offer.ok ? s : p?.offer.ok ? p : null;
    if (!r) return `<p class="fine">See the Downloads page for what is available.</p>`;
    return `<p class="fine">${r === s ? 'Version' : 'Developer preview'} ${escapeHtml(r.tag_name.slice(1))} for Macs with Apple silicon and macOS ${escapeHtml(r.offer.review.minimumMacOS)} or later.${r.offer.review.notarized ? '' : ' Not signed or notarized by Apple.'}</p>`;
  }

  /** What a press on "Try it in 3D" loads, compressed as on the way, in steps of 10 kB. */
  const engineSize = site.assets.includes('lampstage.mjs') ? Math.ceil(['lampstage.mjs', ...site.assets.filter((a) => a.startsWith('scene/'))].reduce((n, a) => n + gzipSync(lean(a, assets[a])).length, 0) / 10_000) * 10 : 0;

  // ---------- pages ----------
  for (const page of [...site.pages, { id: '404', path: null }]) {
    const doc = readPage(pick(sources[page.id] ?? '', cases, `content/${page.id}.md`, { models: modelSizes(models.models), ...kinds, ...numbers }), `content/${page.id}.md`);
    const ids = new Set(['content', 'main-menu', 'dl-stable', 'dl-preview', 'dl-windows', 'sources']);
    const link = (t) => address(t, page.id);
    const used = new Set(doc.claims);
    const claimList = (names) => `<ul class="claims">${names.map((id) => {
      const c = claimOf(id, page.id); used.add(id);
      return `<li>${badge(c.state, c.label)}<p>${escapeHtml(c.text)}</p>${c.limit ? `<p class="fine">${escapeHtml(c.limit)}</p>` : ''}</li>`;
    }).join('')}</ul>`;
    const chapters = [];
    const block = (name, argument, inner) => {
      const list = argument.split(/\s+/).filter(Boolean);
      switch (name) {
        case 'claims': return claimList(list);
        case 'film': return filmBlock({ media, base, files: mediaContent, render, words: (s) => markdown(s, { link: () => null, top: 3 }).html });
        case 'screenshot': return screenshot(argument, { media, base, page: page.id });
        case 'media-loads': return loads(media, site.mascot.name, Object.entries(assets).filter(([n]) => /^world(?:\/|\.mjs)|^model\.mjs/.test(n)).reduce((n, [, b]) => n + Buffer.byteLength(b), 0) + (media.alive ? mediaContent[media.alive.file].length : 0));
        case 'security': return argument === 'windows' ? securityWindows(render) : security(render);
        case 'contributing': return contributing(render);
        case 'development': return underDevelopment();
        case 'experiment': return experiment(argument, page.id, used);
        // What can be downloaded comes first.
        case 'download': return argument === 'overview' ? overview() : argument === 'mac' ? (releases.stable?.offer.ok ? ['stable', 'preview'] : ['preview', 'stable']).map(download).join('\n') : argument === 'windows' ? downloadWindows() : download(argument);
        case 'checksum': return argument === 'windows' ? checksumWindows(page.id) : checksum(page.id);
        case 'mac-note': return macNote();
        case 'today': return today(page.id);
        case 'warn': return `<div class="warning" role="note">${render(inner)}</div>`;
        // Steps in one line, as a drawing made of words. ::flow says what it is, each line is "Name | text".
        case 'flow': return `<figure class="flow">${argument ? `<figcaption>${inline(argument, link)}</figcaption>` : ''}<ol>${inner.trim().split('\n').map((l) => { const [name, text] = l.split(' | '); return `<li><strong>${inline(name, link)}</strong>${text ? `<span>${inline(text, link)}</span>` : ''}</li>`; }).join('')}</ol></figure>`;
        // Ways on, each with a word about it.
        case 'tiles': return `<ul class="tiles">${inner.trim().split('\n').map((l) => { const [to, text] = l.split(' | '); return `<li>${inline(to, link)} <span>${inline(text, link)}</span></li>`; }).join('')}</ul>`;
        // Two or three lists side by side. Each line is "Title | entry | entry".
        case 'sides': return `<div class="sides">${inner.trim().split('\n').map((l) => { const [name, ...entries] = l.split(' | '); return `<div><p class="sides-name">${inline(name, link)}</p><ul>${entries.map((e) => `<li>${inline(e, link)}</li>`).join('')}</ul></div>`; }).join('')}</div>`;
        // The two forms of the mascot on pages that only need a small drawing.
        case 'drawing': return `<p class="drawing" aria-hidden="true">${pointing(0, drawings)}</p>`;
        case 'history': return argument === 'windows' ? historyWindows() : history();
        case 'outdated': return outdated(argument);
        case 'ready': return ready();
        // Hidden but in its place until the script is there, so that nothing moves when it shows.
        case 'stills': return '<p class="stills"><button type="button" class="button button-quiet waiting" id="stills">Still pictures only</button></p>';
        case 'states': return `<dl class="states">${Object.keys(STATE).map((s) => `<div><dt>${badge(s)}</dt><dd>${escapeHtml(numbered(claims.states[s]))}</dd></div>`).join('')}</dl>`;
        case 'actions': return `<p class="actions">${argument.split(' | ').map((a, i) => inline(a, link).replace('<a ', i ? '<a class="button button-quiet" ' : '<a class="button" ')).join(' ')}</p>`;
        case 'glance': return `<aside class="glance" aria-label="At a glance"><dl class="facts">${inner.trim().split('\n').map((l) => { const [k, v] = l.split(/:\s+(.*)/); return `<div><dt>${escapeHtml(k)}</dt><dd>${inline(v, link)}</dd></div>`; }).join('')}</dl></aside>`;
        case 'fine': return `<p class="fine">${inline(argument, link)}</p>`;
        case 'lead': return `<p class="lead">${inline(argument, link)}</p>`;
        case 'tasks': return `<div class="tasks">${inner.split(/^(?=### )/m).filter((s) => s.trim()).map((s, i) => {
          const [, id, rest] = /^### .*\nstate: ([a-z-]+)\n([^]*)$/.exec(s) ?? [];
          if (!id) throw new Error(`${page.id}: a task without the state of its statement`);
          const c = claimOf(id, page.id); used.add(id);
          return `<section class="task">${sketch(i)}${render(s.slice(0, s.indexOf('\n')))}${badge(c.state)}${render(rest)}</section>`;
        }).join('')}</div>`;
        // A guide in chapters. Its lines are the only place where a caption is written: list, pose and steps all take it from here.
        case 'guide':
          chapters.push(...inner.trim().split('\n').map((l) => { const [, title, href, caption] = /^\[([^\]]+)\]\((#[a-z-]+)\) \| (.+)$/.exec(l) ?? []; if (!title) throw new Error(`${page.id}: a chapter needs [title](#place) | caption`); return { title, href, caption }; }));
          return `<nav class="guide" aria-label="Chapters"><ol>${chapters.map((c, i) => `<li>${fan(i, drawings)}<a href="${c.href}">${escapeHtml(c.title)}</a><p>${escapeHtml(c.caption)}</p></li>`).join('')}</ol></nav>`;
        case 'pose': { const n = argument - 1, { slot, controls, view } = figureParts({ media, base }, n); return `<div class="pose"${slot}>${pointing(n, drawings)}${controls ? '<div>' : ''}<p><span class="fine">${argument} of ${chapters.length}</span> ${escapeHtml(chapters[n].caption)}</p>${controls ? `${controls}</div>` : ''}</div>${view}`; }
        case 'steps': {
          const step = (c, word) => (c ? `<a class="button button-quiet" href="${c.href}">${word}${escapeHtml(c.title)}</a>` : ''), n = argument - 1;
          return `<nav class="steps" aria-label="Chapter ${argument} of ${chapters.length}">${step(chapters[n - 1], 'Back: ')}${step(chapters[+argument], 'Next: ')}</nav>`;
        }
        // Other words for an answer, for the search on the Help page only.
        case 'also': return `<span hidden data-also="${escapeHtml(argument)}"></span>`;
        case 'ask': return `<div class="filter find" id="help-search" role="search" aria-label="Help" hidden><label class="wide">What do you want to know?<input type="search" autocomplete="off" placeholder="For example: download stopped"></label><div class="result"><p class="count"></p><p class="unseen" role="status"></p><button type="button" class="button button-quiet" hidden>Clear</button></div><ol></ol></div>
<nav class="often" aria-label="Often asked"><p>Often asked</p><ul>${inner.trim().split('\n').map((l) => `<li>${inline(l, link)}</li>`).join('')}</ul></nav>`;
        case 'scene': {
          if (!SCENES[argument]) throw new Error(`${page.id}: unknown scene "${argument}"`);
          if (!site.mascot.shown) throw new Error(`${page.id}: a scene shows the mascot, so its page needs "his": true in data/site.json`);
          const play = `<button type="button" class="button button-quiet" id="unfold" data-frames="${base}assets/mascot-unfold-" hidden>Watch ${escapeHtml(site.mascot.name)} unfold</button>`, alive = aliveParts({ media, base, name: site.mascot.name }), unfold = media.sound || media.alive ? `<div class="play">${alive.wake}${play}${alive.more}${soundCue({ media, base })}</div>${alive.drawing}` : play;
          const file = (theme) => [800, 1600].map((w) => `${base}assets/mascot-${argument}-${theme}-${w}.webp ${w}w`).join(', '), sizes = '(min-width: 64rem) 62vw, 130vw';
          return `<section class="scene scene-${argument}"><div class="scene-text">${render(inner)}</div><picture><source media="(prefers-color-scheme: dark)" srcset="${file('dark')}" sizes="${sizes}"><img src="${base}assets/mascot-${argument}-light-800.webp" srcset="${file('light')}" sizes="${sizes}" alt="${escapeHtml(SCENES[argument](site.mascot.name))}" width="1600" height="1200" loading="lazy"></picture>${argument === 'awake' ? unfold : ''}</section>`;
        }
        // The world on the home page: its parts one by one, and what lies over all of them.
        case 'part': return worldPart(argument, { base, name: site.mascot.name, words: render(inner), first: argument === 'mountains', address: (to) => address(`page:${to}`, page.id) });
        case 'world': return world(render(inner), { base, model: media.alive?.file, label: `Developer preview ${numbers.mac}`, address: (to) => address(`page:${to}`, page.id), below: argument });
        case 'story': return story();
        // Folded text. Its heading stays outside, so that every address of a section still leads to something visible.
        case 'more': return `<details class="more"><summary>${inline(argument, link)}</summary><div>${render(inner)}</div></details>`;
        case 'models': return modelCards(models, link, claims.source.tag);
        case 'lamp': if (argument === 'table') return lampTable(); if (!page.lamp) throw new Error(`${page.id}: "lamp": true is missing in data/site.json`); return lamp(base, engineSize, argument === 'first');
        case 'moonrise': return moonrise(argument);
        case 'calculator': return calculator(models, link);
        case 'ladder': return ladder(models, link);
        case 'cases': return usualCases(models, claims.source.tag);
        case 'ceiling': return ceilingExample(models);
        case 'trace': for (const id of ['passage-1', 'passage-2', 'statement-1', 'statement-2']) ids.add(id); return trace(example);
        case 'approvals': return approvals(inner, render, page.id);
        case 'style': return styleBlock(argument, { css: assets['tokens.css'], drawings });
        case 'note': return `<div class="note">${render(inner)}</div>`;
        default: throw new Error(`${page.id}: unknown block "${name}"`);
      }
    };
    const headings = [];
    const render = (s) => { const r = markdown(s, { link, block, ids }); headings.push(...r.headings); return r.html; };
    const body = render(doc.body);
    for (const id of used) claimOf(id, page.id);

    const sections = [...body.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map((m) => ({ id: m[1], text: m[2].replace(/<[^>]*>/g, '') }));
    const entries = `<ul>${sections.map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join('')}</ul>`;
    // Beside the text on a wide screen, folded into one line on a small one. Only one of the two is ever shown.
    const toc = doc.toc === 'yes' ? { wide: `<nav class="toc" aria-label="On this page"><p>On this page</p>${entries}</nav>`, small: `<details class="toc-small"><summary>On this page</summary><nav aria-label="On this page">${entries}</nav></details>` } : null;
    const proof = used.size ? `<details class="sources" id="sources"><summary>Where these statements come from</summary><p>Each statement about the app was checked against the public source of version ${escapeHtml(claims.source.tag.slice(1))} for the Mac${[...used].some((id) => claimOf(id, page.id).evidence.some((e) => e.in === 'windows')) ? `, or of version ${escapeHtml(claims.windows.tag.slice(1))} for Windows` : ''}.</p><ul>${[...used].map((id) => {
      const c = claimOf(id, page.id), links = new Map(c.evidence.map(evidenceLink).map((l) => [l.words, l.href]));
      return `<li>${escapeHtml(c.text)} <span class="fine">${escapeHtml(c.label ?? STATE[c.state])}. ${[...links].map(([w, h]) => `<a href="${escapeHtml(h)}">${escapeHtml(w)}</a>`).join(', ')}</span></li>`;
    }).join('')}</ul></details>` : '';

    // The menu of a phone is a "popover": the browser itself opens it, closes it with Escape and gives the focus back. No script.
    const menu = (label, main) => `<nav aria-label="${label}"${main ? ' id="main-menu" popover' : ''}><ul>${site.pages.filter((p) => !p.hidden).map((p) => { const early = main && page.id === 'home' && p.id === 'compatibility'; return `<li${main && !p.main && !early ? ' class="more"' : ''}><a href="${base + p.path}"${p.id === page.id ? ' aria-current="page"' : ''}>${early ? 'Check your Mac first' : p.menu}</a></li>`; }).join('')}</ul></nav>`;
    const own = site.origin + base + page.path, canonical = page.path === null || page.hidden ? '' : `<link rel="canonical" href="${own}">\n`;
    // What other websites show next to a link to this page.
    const card = canonical && Object.entries({ 'og:type': 'website', 'og:site_name': site.name, 'og:title': doc.title, 'og:description': doc.description, 'og:url': own,
      ...site.share ? { 'og:image': `${site.origin}${base}assets/${site.share.file}`, 'og:image:width': site.share.width, 'og:image:height': site.share.height, 'og:image:alt': site.share.alt } : {} })
      .map(([k, v]) => `<meta property="${k}" content="${escapeHtml(v)}">\n`).join('') + `<meta name="twitter:card" content="${site.share ? 'summary_large_image' : 'summary'}">\n`;
    const title = page.id === 'home' ? doc.title : `${doc.title} · ${site.name}`;
    files[page.path === null ? '404.html' : `${page.path}index.html`] = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(doc.description)}">
<meta http-equiv="Content-Security-Policy" content="${policy(site, media, page)}">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
${page.path === null || page.hidden ? '<meta name="robots" content="noindex">\n' : ''}${canonical}${card}${tab}
<link rel="stylesheet" href="${base}assets/tokens.css">
<link rel="stylesheet" href="${base}assets/site.css">${page.style ? `\n<link rel="stylesheet" href="${base}assets/${page.style}">` : ''}${alongside(assets, page).map((s) => `\n<link rel="modulepreload" href="${base}assets/${s}">`).join('')}${allScripts(site, media, page).map((s) => `\n${scriptTag(base, s, waitsFor(page, s))}`).join('')}
</head>
<body class="page-${page.id === '404' ? 'missing' : page.id}">
<a class="skip" href="#content">Skip to the content</a>
<header class="top"><div class="wrap"><a class="brand" href="${base}"${page.id === 'home' ? ' aria-current="page"' : ''}><img src="${base}assets/icon.svg" alt="" width="28" height="28">${escapeHtml(site.name)}</a><button type="button" class="menu-button" popovertarget="main-menu">Menu</button>${menu('Main', true)}</div></header>
${page.id === 'home' ? '<div>' : '<div class="wrap">'}
<main id="content" tabindex="-1"${toc ? ' class="with-toc"' : ''}>
${alone(toc ? body.replace(body.includes('<nav class="often"') ? /(<nav class="often"[^]*?<\/nav>)/ : /(<p class="lead">.*?<\/p>(?:\n<p class="fine">.*?<\/p>)?(?:\n<p class="actions">.*?<\/p>)?)/, (lead) => `${lead}\n${toc.wide}\n${toc.small}`) : body)}
${proof}
</main></div>
<footer><div class="wrap">${menu('All pages')}
<p>DENBOX AI is open source. <a href="${site.app}">Source of the Mac app</a>, <a href="https://github.com/${claims.windows.repository}">source of the Windows app</a>, <a href="${site.source}">source of this website</a>, <a href="${site.app}/blob/main/LICENSE">MIT License</a>, <a href="${base}project/#report-a-security-problem">report a security problem</a>.</p>
<p class="fine">This website sets no cookies and counts no visitors. <a href="${base}privacy/website/">More about that</a>. Apple, Mac and macOS are trademarks of Apple Inc. Microsoft and Windows are trademarks of Microsoft. DENBOX AI is not made, reviewed or endorsed by Apple or Microsoft.</p></div></footer>
</body>
</html>
`;
  }

  // The last word: a page with anything this website does not use is never written.
  const strange = Object.entries(files).flatMap(([f, html]) => judgeMarkup(html, { base, hosts: site.linkHosts, origin: site.origin }).map((b) => `${f}: ${b}`));
  if (strange.length) throw new Error(`a finished page holds something foreign:\n${strange.join('\n')}`);
  for (const name of site.assets) files[`assets/${name}`] = lean(name, assets[name], site.mascot.shown);
  for (const name of scriptFiles(media)) files[`assets/${name}`] = lean(name, mediaContent[name]);
  for (const name of mediaFiles(media)) files[`assets/${name}`] = mediaContent[name.slice(6)];
  files['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${site.origin}${base}sitemap.xml\n`;
  files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${site.pages.filter((p) => !p.hidden).map((p) => `<url><loc>${site.origin + base + p.path}</loc></url>`).join('\n')}\n</urlset>\n`;
  files['build.json'] = JSON.stringify({ commit: cleanText(build.commit ?? 'unknown', 60), base, releases: { state: releases.state, checked: releases.verifiedAt } }, null, 1) + '\n';
  return files;
}
