// Which files for a Mac may the website offer? Everything here is about one repository, OpenIteration/DENBOX-AI. Windows has windows.mjs, which reads its own repository with the functions that take "repo".
// Rule: a download button appears only if every check passes. Any doubt leaves the link to the official release page.
import { cleanText } from './text.mjs';
import { request, Unreachable } from './net.mjs';

export { Unreachable };

export const REPO = 'OpenIteration/DENBOX-AI';
export const FILE_HOSTS = ['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com'];
export const RELEASES_PAGE = `https://github.com/${REPO}/releases`;
const HEX64 = /^[0-9a-f]{64}$/, HEX40 = /^[0-9a-f]{40}$/;
const TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*))?$/;
const PER_PAGE = 100, PAGES = 5;

// ---------- reading, without trusting ----------

const pageOf = (tag, repo) => `https://github.com/${repo}/releases/tag/${tag}`;
const fileOf = (tag, name, repo) => `https://github.com/${repo}/releases/download/${tag}/${name}`;

/** One release as GitHub describes it, reduced to the fields we use. Null for drafts and for anything unexpected. */
export function readRelease(raw, now = Date.now(), repo = REPO) {
  if (!raw || typeof raw !== 'object' || raw.draft !== false || typeof raw.prerelease !== 'boolean') return null;
  const tag = raw.tag_name;
  if (typeof tag !== 'string' || tag.length > 60 || !TAG.test(tag) || raw.html_url !== pageOf(tag, repo)) return null;
  const time = typeof raw.published_at === 'string' ? Date.parse(raw.published_at) : NaN;
  if (!Number.isFinite(time) || time > now + 864e5) return null;
  const assets = (Array.isArray(raw.assets) ? raw.assets : []).slice(0, 100).filter((a) => a && typeof a === 'object'
    && typeof a.name === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/.test(a.name) && a.state === 'uploaded'
    && Number.isSafeInteger(a.size) && a.size > 0 && a.browser_download_url === fileOf(tag, a.name, repo))
    .map((a) => ({ name: a.name, size: a.size, state: 'uploaded', browser_download_url: a.browser_download_url,
      digest: typeof a.digest === 'string' && /^sha256:[0-9a-f]{64}$/.test(a.digest) ? a.digest : null }));
  return { tag_name: tag, name: cleanText(raw.name, 120), draft: false, prerelease: raw.prerelease,
    published_at: new Date(time).toISOString(), html_url: raw.html_url, assets, notes: readNotes(raw.body) };
}

const LINK = /\[([^\]]*)\]\(([^)]*)\)/g;
/** Links in foreign text are kept only if they stay inside the app's own repository. */
export function officialLink(url) {
  return typeof url === 'string' && new RegExp(`^https://github\\.com/${REPO}/[A-Za-z0-9._/#-]+$`).test(url) && !url.includes('..') ? url : null;
}
/** Only two parts of the release notes are repeated on the website, as plain Markdown text. The closing lines about the app (README, licences) belong to neither. */
export function readNotes(body) {
  const text = cleanText(typeof body === 'string' ? body.slice(0, 60_000) : '', 60_000, { lines: true });
  const part = (title) => {
    const m = new RegExp(`^## ${title}[^\\n]*\\n([\\s\\S]*?)(?=^## |^About DENBOX AI:|(?![\\s\\S]))`, 'mi').exec(text);
    return m ? cleanText(m[1].replace(LINK, (all, words, url) => (officialLink(url) ? all : words)), 4000, { lines: true }) : '';
  };
  return { changes: part('What is new'), limits: part('Known limitations') || part('Known faults') };
}

/** Lines of a checksum file: "<64 hex digits>  <name>". A name listed twice with different values counts as missing. */
export function readChecksums(text) {
  const sums = {}, clash = new Set();
  for (const l of String(text).slice(0, 65_536).split(/\r?\n/)) {
    const m = /^([0-9a-f]{64})\s+\*?([A-Za-z0-9][A-Za-z0-9._-]{0,120})$/i.exec(l.trim());
    if (!m) continue;
    const value = m[1].toLowerCase();
    if (Object.hasOwn(sums, m[2]) && sums[m[2]] !== value) clash.add(m[2]);
    sums[m[2]] = value;
  }
  for (const n of clash) delete sums[n];
  return sums;
}

// ---------- choosing ----------

function parts(tag) {
  const m = TAG.exec(tag);
  return { numbers: [m[1], m[2], m[3]].map(Number), suffix: m[4] ? m[4].split('.') : null };
}
/** Order of versions: v1.9.0 < v1.10.0-beta.2 < v1.10.0-beta.10 < v1.10.0 */
export function compareTags(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < 3; i++) if (x.numbers[i] !== y.numbers[i]) return x.numbers[i] - y.numbers[i];
  if (!x.suffix || !y.suffix) return (x.suffix ? 0 : 1) - (y.suffix ? 0 : 1);
  for (let i = 0; i < Math.max(x.suffix.length, y.suffix.length); i++) {
    const p = x.suffix[i], q = y.suffix[i];
    if (p === undefined || q === undefined) return p === undefined ? -1 : 1;
    if (p === q) continue;
    const n = /^\d+$/.test(p), k = /^\d+$/.test(q);
    if (n && k) return Number(p) - Number(q);
    return n !== k ? (n ? -1 : 1) : p < q ? -1 : 1;
  }
  return 0;
}
/** Highest version of each channel. The order GitHub lists them in, and publishing an old version late, change nothing. */
export function choose(releases) {
  const best = (list) => list.reduce((a, r) => (!a || compareTags(r.tag_name, a.tag_name) > 0 ? r : a), null);
  const published = releases.filter((r) => r && r.draft === false);
  // A version with a suffix is never a stable release, even if the pre-release mark was forgotten.
  const stable = (r) => !r.prerelease && !r.tag_name.includes('-');
  return { stable: best(published.filter(stable)), preview: best(published.filter((r) => !stable(r))) };
}

/** Name of the disk image for a tag, as the app's release workflow writes it. */
export const dmgName = (rel) => `DENBOX-AI-${rel.tag_name}-macOS-arm64${rel.prerelease ? '-Developer-Preview' : ''}.dmg`;

/** Every reason not to offer this release's disk image, or the file itself. */
export function offer(rel, approved) {
  const reasons = [], want = dmgName(rel);
  const images = rel.assets.filter((a) => /\.dmg$/i.test(a.name));
  const dmg = images.find((a) => a.name === want);
  if (!dmg) return { ok: false, reasons: [`no file named ${want}`] };
  if (images.length > 1) reasons.push('more than one disk image');
  const digest = dmg.digest?.slice(7) ?? null, listed = rel.checksums?.[want] ?? null;
  if (listed !== null && !HEX64.test(listed)) reasons.push('the published checksum is not a SHA-256');
  if (!digest && !listed) reasons.push('no checksum');
  if (digest && listed && digest !== listed) reasons.push('the published checksum differs from the one GitHub reports');
  if (dmg.size < 1e6 || dmg.size > 4e9) reasons.push(`unlikely size of ${dmg.size} bytes`);
  if (rel.servedSize !== dmg.size) reasons.push(`the server offers ${rel.servedSize ?? 'no'} bytes instead of ${dmg.size}`);
  if (!HEX40.test(rel.commit ?? '')) reasons.push('the tag belongs to no known commit');
  const review = approved.find((a) => a.tag === rel.tag_name);
  const sha256 = digest ?? listed;
  if (!review) reasons.push('not reviewed for this website yet');
  else {
    if (review.sha256 !== sha256) reasons.push('the checksum differs from the reviewed one');
    if (review.size !== dmg.size) reasons.push('the size differs from the reviewed one');
    if (review.commit !== rel.commit) reasons.push('the commit differs from the reviewed one');
    if (!rel.prerelease && !(review.signed === true && review.notarized === true)) reasons.push('a stable release must be signed and notarized');
  }
  if (reasons.length) return { ok: false, reasons };
  return { ok: true, reasons, file: { name: want, url: dmg.browser_download_url, size: dmg.size, sha256 }, review };
}

/** What is still empty or impossible in the list of reviewed releases. A new version is prepared before its image is built, and its numbers come last. */
export const missingNumbers = (approved) => approved.flatMap((a) => [[HEX40.test(a.commit ?? '') && !/^0+$/.test(a.commit), 'commit'], [HEX64.test(a.sha256 ?? ''), 'sha256'], [Number.isSafeInteger(a.size) && a.size > 1e6, 'size'], [/^\d{4}-\d{2}-\d{2}$/.test(a.reviewed ?? ''), 'reviewed'], [!!a.testedOn?.trim(), 'testedOn']]
  .filter(([ok]) => !ok).map(([, k]) => `data/approved-releases.json: ${a.tag}: ${k} is empty or wrong`));
/** The pages must describe the version they offer, and no sentence may stand without its source. */
export function judgeNumbers({ approved, claims, notices, engine }) {
  const [newest] = approved, { tag, commit } = claims.source, bad = missingNumbers(approved);
  if (!newest) return ['data/approved-releases.json: no release'];
  if (newest.tag !== tag) bad.push(`data/claims.json: describes ${tag}, but ${newest.tag} is offered`);
  if (!HEX40.test(commit) || /^0+$/.test(commit) || newest.commit !== commit) bad.push('data/claims.json: not the commit of the offered version, see tools/enter.mjs');
  if (engine && engine.commit !== newest.commit) bad.push('data/scene.json: the 3D engine was not copied from the commit of the offered version, see tools/scene.mjs');
  for (const p of notices.news[tag] ?? []) for (const c of p.changes) if (!c.evidence?.length || c.evidence.some((e) => !e.file || !e.says)) bad.push(`data/notices.json: no source yet for "${c.text}"`);
  // The Versions page has nothing but this about a version that is no longer public.
  for (const [t, r] of Object.entries(notices.replaced ?? {})) if (!Number.isFinite(Date.parse(r.published)) || !notices.news[t]?.length) bad.push(`data/notices.json: ${t} was replaced and needs its day in "published" and an entry in "news"`);
  if (notices.fix && notices.fix.by !== tag) bad.push(`data/notices.json: "fix" belongs to ${notices.fix.by}`);
  return bad;
}

/** Sentences about an older version. files: { name: text }. data/rewrite.json lists those that name no version. The part of the Help page for people with an older version may name them all. */
export function judgeWording({ files, rewrite, claims, notices }) {
  const [before] = Object.keys(notices.replaced).sort((a, b) => compareTags(b, a)), bad = [];
  for (const { file, says } of rewrite.sentences) { if (files[file] === undefined) bad.push(`data/rewrite.json: there is no ${file}`); else if (files[file].includes(says)) bad.push(`${file}: still describes an older version than ${claims.source.tag}: "${says}"`); }
  const named = before && new RegExp(`(?<![\\d.])${before.slice(1).replaceAll('.', '\\.')}(?![\\d.]*\\d)`);
  if (named) for (const [name, text] of Object.entries(files)) for (const line of text.replace(/^### I still have an older version$[^]*?(?=^##)/m, '').split('\n')) if (named.test(line)) bad.push(`${name}: still speaks of ${before.slice(1)}: "${line.trim().slice(0, 100)}"`);
  return bad;
}

/** Links on the pages to an older version of the app or of its Windows edition. A page writes {mac} or {windows} instead of a number. The Versions page tells the history and may lead to old versions. */
export function judgeLinks({ sources, claims, notices }) {
  const LINK = /github\.com\/(OpenIteration\/DENBOX-AI(?:-for-Windows)?)\/(?:blob|tree|raw|releases\/(?:tag|download))\/(v\d[\w.-]*)/g, tags = { [claims.source.repository]: claims.source.tag, [claims.windows.repository]: claims.windows.tag };
  // The reasons why a version was replaced stand on the Downloads page too.
  const texts = { ...Object.fromEntries(Object.entries(sources).filter(([id]) => id !== 'versions').map(([id, text]) => [`content/${id}.md`, text])), 'data/notices.json, replaced': JSON.stringify(notices.replaced) };
  return Object.entries(texts).flatMap(([name, text]) => [...text.matchAll(LINK)].filter(([, repo, tag]) => tag !== tags[repo]).map((m) => `${name}: leads to ${m[2]}, but the website describes ${tags[m[1]]}: ${m[0]}`));
}

/** A version of the app that a script carries itself is forgotten at the next release. It takes the tag from data/claims.json instead. scripts: { name: text }. */
export const judgeFixed = (scripts) => Object.entries(scripts).flatMap(([name, text]) => [...text.matchAll(/(?<![\d.])v?0\.\d+\.\d+(?![\d.]*\d)/g)].map((m) => `${name}: has the version ${m[0]} in it. Take claims.source.tag`));

/** Every reviewed release has to match the saved copy. Otherwise its button would vanish without a word. A release that nobody has reviewed yet is no problem here; judgeButtons looks at that. */
export function judgeApproved(data, approved, now = Date.now()) {
  const saved = readSnapshot(data, now);
  if (!saved) return ['data/releases.json: the saved copy cannot be used'];
  const current = Object.values(choose(saved.releases)).filter(Boolean);
  return approved.flatMap((review) => {
    const rel = saved.releases.find((r) => r.tag_name === review.tag);
    if (!rel) return [`data/releases.json: ${review.tag} is reviewed but not in the saved copy`];
    // Only the newest release of a channel is asked for its commit and for what the server offers.
    const file = rel.assets.find((a) => a.name === dmgName(rel)), reasons = current.includes(rel) ? offer(rel, approved).reasons : !file ? [`no file named ${dmgName(rel)}`]
      : [file.digest !== null && file.digest !== `sha256:${review.sha256}` && 'the checksum differs from the reviewed one', file.size !== review.size && 'the size differs from the reviewed one'].filter(Boolean);
    return reasons.length ? [`data/releases.json: ${review.tag}: ${reasons.join('; ')}`] : [];
  });
}

/** A published release whose file cannot be offered. Its button would vanish without a word, so nothing is published then. The first argument is what collect() returns, with the answer for Windows under "windows". described: the tag of the Mac version that the texts are about. It must be public. */
export function judgeButtons({ stable, preview, windows, history }, described) {
  const bad = [], say = (name, r) => bad.push(`${name}: ${r.tag_name} is published, but there would be no download button: ${r.offer.reasons.join('; ')}`), mac = [stable, preview].filter(Boolean);
  if (mac.length && !mac.some((r) => r.offer.ok)) say('Mac', mac[0]);
  if (windows?.release && !windows.release.offer.ok) say('Windows', windows.release);
  if (described && !history?.some((r) => r.tag_name === described)) bad.push(`Mac: the texts describe ${described}, but it is not among the published releases`);
  return bad;
}

// ---------- network ----------

/** The published releases of one repository, newest version first, and the function that asked for them. Throws Unreachable if an answer is missing. */
export async function listReleases({ fetch, token, now = Date.now(), repo = REPO } = {}) {
  // Only the API address gets the headers, and with them the token. A moved repository would redirect: not followed.
  const headers = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const api = async (path) => {
    const r = await request(`https://api.github.com/repos/${repo}${path}`, { fetch, hosts: ['api.github.com'], headers });
    if (r.status === 404) return null;
    if (r.status !== 200) throw new Unreachable(`GitHub answered ${r.status}`);
    try { return JSON.parse(r.text); } catch { throw new Unreachable('GitHub sent something that is not JSON'); }
  };
  const raw = [];
  for (let page = 1; page <= PAGES; page++) {
    const list = await api(`/releases?per_page=${PER_PAGE}&page=${page}`);
    if (list === null) break;                       // the repository is not public: nothing to offer
    if (!Array.isArray(list)) throw new Unreachable('GitHub sent no list');
    raw.push(...list);
    if (list.length < PER_PAGE) break;
  }
  return { api, releases: raw.map((r) => readRelease(r, now, repo)).filter(Boolean).sort((a, b) => compareTags(b.tag_name, a.tag_name)) };
}

/** Asks GitHub for the published releases for the Mac. Throws Unreachable if any needed answer is missing. */
export async function fetchReleases({ fetch, token, now = Date.now() } = {}) {
  const { api, releases } = await listReleases({ fetch, token, now });
  const { stable, preview } = choose(releases);
  for (const rel of [stable, preview].filter(Boolean)) {
    const commit = await api(`/commits/${encodeURIComponent(rel.tag_name)}`);
    rel.commit = typeof commit?.sha === 'string' && HEX40.test(commit.sha) ? commit.sha : null;
    const dmg = rel.assets.find((a) => a.name === dmgName(rel));
    rel.checksums = {}; rel.servedSize = null;
    if (!dmg) continue;
    const sums = rel.assets.find((a) => a.name === `${dmg.name}.sha256`) ?? rel.assets.find((a) => a.name === 'SHA256SUMS.txt');
    if (sums) {
      const r = await request(sums.browser_download_url, { fetch, hosts: FILE_HOSTS, limit: 65_536 });
      if (r.status !== 200 && r.status !== 404) throw new Unreachable(`GitHub answered ${r.status}`);
      if (r.status === 200) rel.checksums = readChecksums(r.text);
    }
    const head = await request(dmg.browser_download_url, { fetch, hosts: FILE_HOSTS, method: 'HEAD' });
    if (head.status !== 200 && head.status !== 404) throw new Unreachable(`GitHub answered ${head.status}`);
    rel.servedSize = head.status === 200 ? head.size : null;
  }
  return { schema: 1, repository: REPO, verifiedAt: new Date(now).toISOString(), releases };
}

// ---------- the saved copy ----------

/** Reads a saved copy with the same suspicion as an answer from GitHub. Null if it cannot be used. */
export function readSnapshot(data, now = Date.now()) {
  if (!data || data.schema !== 1 || data.repository !== REPO || !Array.isArray(data.releases)) return null;
  const time = Date.parse(data.verifiedAt);
  if (!Number.isFinite(time) || time > now + 864e5) return null;
  const releases = data.releases.map((r) => {
    const rel = readRelease(r, now);
    if (!rel) return null;
    rel.notes = { changes: cleanText(r.notes?.changes, 4000, { lines: true }), limits: cleanText(r.notes?.limits, 4000, { lines: true }) };
    if (HEX40.test(r.commit ?? '')) rel.commit = r.commit;
    if (Number.isSafeInteger(r.servedSize)) rel.servedSize = r.servedSize;
    rel.checksums = Object.fromEntries(Object.entries(r.checksums ?? {}).filter(([, v]) => typeof v === 'string' && HEX64.test(v)));
    return rel;
  }).filter(Boolean);
  return { schema: 1, repository: REPO, verifiedAt: new Date(time).toISOString(), releases };
}

/** What the pages show. state: live (asked just now), saved (from the copy in Git), none (nothing usable). */
export function summary(data, approved, state) {
  if (!data) return { state: 'none', verifiedAt: null, stable: null, preview: null, history: [] };
  const { stable, preview } = choose(data.releases);
  const show = (rel) => rel && { ...rel, offer: offer(rel, approved) };
  return { state, verifiedAt: data.verifiedAt, history: data.releases, stable: show(stable),
    // A preview older than the stable release is history, not an offer.
    preview: show(preview && stable && compareTags(preview.tag_name, stable.tag_name) < 0 ? null : preview) };
}

/** Live answer if there is one, else the saved copy, else nothing. Never throws. */
export async function collect({ snapshot, approved, live = false, fetch, token, now = Date.now(), log = () => {} }) {
  if (live) {
    try { return summary(await fetchReleases({ fetch, token, now }), approved, 'live'); }
    catch (e) { if (!(e instanceof Unreachable)) throw e; log(`GitHub could not be used: ${e.message}. Using the saved copy.`); }
  }
  const saved = readSnapshot(snapshot, now);
  if (!saved) log('The saved copy cannot be used. Pages link to the official release page only.');
  return summary(saved, approved, saved ? 'saved' : 'none');
}
