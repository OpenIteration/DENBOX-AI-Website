// Turns content/*.md and data/*.json into pages. Pure: takes everything as arguments, returns { path: text }.
import { escapeHtml, day, megabytes, grouped, cleanText } from './text.mjs';
import { markdown, inline } from './markdown.mjs';
import { RELEASES_PAGE, officialLink } from './releases.mjs';

const STATE = { available: 'Available', preview: 'Preview', planned: 'Planned' };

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

export function buildSite({ site, claims, releases, sources, assets, base = site.base, build = {} }) {
  if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(base)) throw new Error(`The base path must start and end with "/": ${base}`);
  const byId = new Map(site.pages.map((p) => [p.id, p]));
  const files = {};

  const address = (target, page) => {
    const m = /^page:([a-z]+)(#[a-z0-9-]+)?$/.exec(target);
    if (m) {
      if (!byId.has(m[1])) throw new Error(`${page}: link to unknown page "${m[1]}"`);
      return base + byId.get(m[1]).path + (m[2] ?? '');
    }
    if (/^#[a-z0-9-]+$/.test(target)) return target;
    const u = new URL(target);          // throws on anything that is not a full address
    if (u.protocol !== 'https:' || !site.linkHosts.includes(u.hostname)) throw new Error(`${page}: address not allowed: ${target}`);
    return target;
  };

  const evidenceLink = (e) => {
    const { repository, tag } = claims.source;
    return e.asset ? { words: `${e.asset} in ${tag}`, href: `https://github.com/${repository}/releases/tag/${tag}` }
      : { words: e.file, href: `https://github.com/${repository}/blob/${tag}/${e.file}` };
  };
  const claimOf = (id, page) => { const c = claims.claims[id]; if (!c) throw new Error(`${page}: unknown statement "${id}"`); return c; };
  const badge = (state, label) => `<span class="state state-${label ? 'record' : state}">${escapeHtml(label ?? STATE[state])}</span>`;

  // ---------- release blocks ----------
  const official = `<a href="${RELEASES_PAGE}">the official release page on GitHub</a>`;
  const checked = () => releases.state === 'none' ? ''
    : releases.state === 'live' ? `<p class="fine">Checked against GitHub on ${day(releases.verifiedAt)}.</p>`
      : `<p class="fine">From our saved copy, last checked against GitHub on ${day(releases.verifiedAt)}. There may be something newer on ${official}.</p>`;

  function download(channel) {
    const r = releases[channel];
    if (channel === 'windows') return `<section class="box" aria-labelledby="dl-windows"><h2 id="dl-windows">Windows</h2><p>In development, nothing to download.</p></section>`;
    const name = channel === 'stable' ? 'Stable version for Mac' : 'Developer preview for Mac';
    const open = `<section class="box${r?.offer?.ok ? ' box-main' : ''}" aria-labelledby="dl-${channel}"><h2 id="dl-${channel}">${name}</h2>`;
    if (releases.state === 'none') return `${open}<p>We can’t show verified release data right now. You can look at ${official}.</p></section>`;
    if (!r) return `${open}<p>${channel === 'stable' ? 'There is no stable version yet.' : 'There is no preview at the moment.'}</p>${channel === 'stable' ? '<p>A stable version has to be signed with an Apple Developer ID and notarized by Apple first.</p>' : ''}</section>`;
    const version = escapeHtml(r.tag_name.slice(1));
    if (!r.offer.ok) return `${open}<p>Version ${version} was published on ${day(r.published_at)}. We haven’t been able to match its file with its checksum and our own review, so there is no download button here.</p><p>You can read about it on <a href="${escapeHtml(r.html_url)}">its release page on GitHub</a>.</p>${checked()}</section>`;
    const { file, review } = r.offer;
    const warning = review.signed && review.notarized ? '' : `<div class="warning" role="note"><p><strong>Read this first.</strong> This file is ${review.signed ? 'signed but' : 'not signed with an Apple Developer ID, and it is'} not notarized by Apple. Apple has not checked it. macOS will probably refuse to open it at first.</p><p>It is meant for developers and technical testers. If you are not sure, wait for a stable version.</p></div>`;
    const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `${open}<p>Version ${version}, published on ${day(r.published_at)}.</p>${warning}
<dl class="facts">${fact('Needs', `Mac with ${escapeHtml(review.chip)} and macOS ${escapeHtml(review.minimumMacOS)} or later`)}${fact('Tested on', escapeHtml(review.testedOn))}${fact('File', `<code>${escapeHtml(file.name)}</code>`)}${fact('Size', `${megabytes(file.size)} (${grouped(file.size)} bytes)`)}${fact('SHA-256', `<code>${file.sha256}</code>`)}${fact('Source', `<a href="https://github.com/${claims.source.repository}/tree/${r.commit}">${escapeHtml(r.tag_name)}, commit ${r.commit.slice(0, 7)}</a>`)}</dl>
<p class="actions"><a class="button" href="${escapeHtml(file.url)}">Download ${channel === 'stable' ? 'DENBOX AI' : 'the preview'} for Mac (${megabytes(file.size)})</a> <a href="${escapeHtml(r.html_url)}">All files and notes on GitHub</a></p>
${checked()}</section>`;
  }

  function checksum(page) {
    const r = [releases.stable, releases.preview].find((x) => x?.offer.ok);
    if (!r) return `<p>The checksum is listed with each file on ${official}.</p>`;
    const { name, sha256 } = r.offer.file;
    return markdown(`1. Open the Terminal app. It comes with every Mac.\n2. Copy this line, paste it there and press Return:\n\n\`\`\`\nshasum -a 256 ~/Downloads/${name}\n\`\`\`\n\nAfter a moment you see a long row of letters and numbers. It must be exactly this one:\n\n\`\`\`\n${sha256}\n\`\`\`\n\nIf a single character is different, delete the file and don’t open it.`, { link: (t) => address(t, page) }).html;
  }

  function history() {
    if (!releases.history.length) return `<p>The list of versions is on ${official}.</p>`;
    return releases.history.map((r) => {
      const words = (s) => markdown(s, { link: officialLink, top: 4 }).html;
      return `<article class="release"><h3>${escapeHtml(r.tag_name.slice(1))}</h3><p class="fine">${r.prerelease ? 'Developer preview' : 'Stable version'}, published on ${day(r.published_at)}. <a href="${escapeHtml(r.html_url)}">Release page of ${escapeHtml(r.tag_name)}</a></p>${
        r.notes.changes ? `<h4>What is new</h4>${words(r.notes.changes)}` : ''}${r.notes.limits ? `<h4>Known limits</h4>${words(r.notes.limits)}` : ''}</article>`;
    }).join('\n') + checked();
  }

  /** The one line under the main button of the home page. */
  function ready() {
    const s = releases.stable, p = releases.preview, r = s?.offer.ok ? s : p?.offer.ok ? p : null;
    if (!r) return `<p class="fine">See the Downloads page for what is available.</p>`;
    return `<p class="fine">${r === s ? 'Version' : 'Developer preview'} ${escapeHtml(r.tag_name.slice(1))} for Macs with Apple silicon and macOS ${escapeHtml(r.offer.review.minimumMacOS)} or later.${r.offer.review.notarized ? '' : ' Not signed or notarized by Apple.'}</p>`;
  }

  // ---------- pages ----------
  for (const page of [...site.pages, { id: '404', path: null }]) {
    const doc = readPage(sources[page.id] ?? '', `content/${page.id}.md`);
    const ids = new Set(['content', 'main-menu', 'dl-stable', 'dl-preview', 'dl-windows', 'sources']);
    const link = (t) => address(t, page.id);
    const used = new Set(doc.claims);
    const claimList = (names) => `<ul class="claims">${names.map((id) => {
      const c = claimOf(id, page.id); used.add(id);
      return `<li>${badge(c.state, c.label)}<p>${escapeHtml(c.text)}</p>${c.limit ? `<p class="fine">${escapeHtml(c.limit)}</p>` : ''}</li>`;
    }).join('')}</ul>`;
    const block = (name, argument, inner) => {
      const list = argument.split(/\s+/).filter(Boolean);
      switch (name) {
        case 'claims': return claimList(list);
        case 'download': return download(argument);
        case 'checksum': return checksum(page.id);
        case 'history': return history();
        case 'ready': return ready();
        case 'states': return `<dl class="states">${Object.keys(STATE).map((s) => `<div><dt>${badge(s)}</dt><dd>${escapeHtml(claims.states[s])}</dd></div>`).join('')}</dl>`;
        case 'actions': return `<p class="actions">${argument.split(' | ').map((a, i) => inline(a, link).replace('<a ', i ? '<a class="button button-quiet" ' : '<a class="button" ')).join(' ')}</p>`;
        case 'glance': return `<aside class="glance" aria-label="At a glance"><dl class="facts">${inner.trim().split('\n').map((l) => { const [k, v] = l.split(/:\s+(.*)/); return `<div><dt>${escapeHtml(k)}</dt><dd>${inline(v, link)}</dd></div>`; }).join('')}</dl></aside>`;
        case 'lead': return `<p class="lead">${inline(argument, link)}</p>`;
        case 'cards': return `<div class="cards">${inner.split(/^(?=### )/m).filter((s) => s.trim()).map((s) => `<section class="card">${render(s)}</section>`).join('')}</div>`;
        case 'note': return `<div class="note">${render(inner)}</div>`;
        default: throw new Error(`${page.id}: unknown block "${name}"`);
      }
    };
    const headings = [];
    const render = (s) => { const r = markdown(s, { link, block, ids }); headings.push(...r.headings); return r.html; };
    const body = render(doc.body);
    for (const id of used) claimOf(id, page.id);

    const sections = [...body.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map((m) => ({ id: m[1], text: m[2].replace(/<[^>]*>/g, '') }));
    const toc = doc.toc === 'yes' ? `<nav class="toc" aria-label="On this page"><p>On this page</p><ul>${sections.map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join('')}</ul></nav>` : '';
    const proof = used.size ? `<details class="sources" id="sources"><summary>Where these statements come from</summary><p>Each statement about the app was checked against the public source of version ${escapeHtml(claims.source.tag.slice(1))}.</p><ul>${[...used].map((id) => {
      const c = claimOf(id, page.id), links = new Map(c.evidence.map(evidenceLink).map((l) => [l.words, l.href]));
      return `<li>${escapeHtml(c.text)} <span class="fine">${escapeHtml(c.label ?? STATE[c.state])}. ${[...links].map(([w, h]) => `<a href="${escapeHtml(h)}">${escapeHtml(w)}</a>`).join(', ')}</span></li>`;
    }).join('')}</ul></details>` : '';

    const menu = (list, label, id) => `<nav aria-label="${label}"${id ? ` id="${id}"` : ''}><ul>${list.map((p) => `<li><a href="${base + p.path}"${p.id === page.id ? ' aria-current="page"' : ''}>${p.menu}</a></li>`).join('')}</ul></nav>`;
    const canonical = page.path === null ? '' : `<link rel="canonical" href="${site.origin + base + page.path}">\n`;
    const title = page.id === 'home' ? doc.title : `${doc.title} · ${site.name}`;
    files[page.path === null ? '404.html' : `${page.path}index.html`] = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(doc.description)}">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
${page.path === null ? '<meta name="robots" content="noindex">\n' : ''}${canonical}<link rel="icon" href="${base}assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${base}assets/tokens.css">
<link rel="stylesheet" href="${base}assets/site.css">
</head>
<body class="page-${page.id === '404' ? 'missing' : page.id}">
<a class="skip" href="#content">Skip to the content</a>
<header class="top"><div class="wrap"><a class="brand" href="${base}"${page.id === 'home' ? ' aria-current="page"' : ''}><img src="${base}assets/icon.svg" alt="" width="28" height="28">${escapeHtml(site.name)}</a>${menu(site.pages.filter((p) => p.main), 'Main', 'main-menu')}</div></header>
<div class="wrap">
<main id="content" tabindex="-1"${toc ? ' class="with-toc"' : ''}>
${toc ? body.replace(/(<p class="lead">.*?<\/p>)/, (lead) => `${lead}\n${toc}`) : body}
${proof}
</main></div>
<footer><div class="wrap">${menu(site.pages, 'All pages')}
<p>DENBOX AI is open source. <a href="${site.app}">Source of the app</a>, <a href="${site.source}">source of this website</a>, <a href="${site.app}/blob/main/SECURITY.md">report a security problem</a>.</p>
<p class="fine">This website sets no cookies, runs no scripts and counts no visitors. <a href="${base}privacy/#this-website">More about that</a>. Apple, Mac and macOS are trademarks of Apple Inc. DENBOX AI is not made, reviewed or endorsed by Apple.</p></div></footer>
</body>
</html>
`;
  }

  for (const name of site.assets) files[`assets/${name}`] = assets[name];
  files['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${site.origin}${base}sitemap.xml\n`;
  files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${site.pages.map((p) => `<url><loc>${site.origin + base + p.path}</loc></url>`).join('\n')}\n</urlset>\n`;
  files['build.json'] = JSON.stringify({ commit: cleanText(build.commit ?? 'unknown', 60), base, releases: { state: releases.state, checked: releases.verifiedAt } }, null, 1) + '\n';
  return files;
}
