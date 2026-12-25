// Which files for Windows may the website offer? Everything here is about one repository, OpenIteration/DENBOX-AI-for-Windows.
// The rule is the one of releases.mjs: files are offered only if every check passes, and both or none. Any doubt leaves the link to the official release page.
// Kept apart from the Mac: other repository, other file names, other list of reviews, other saved copy. Nothing here can turn into a download for a Mac, or the other way round.
import { FILE_HOSTS, Unreachable, choose, compareTags, listReleases, readChecksums, readRelease } from './releases.mjs';
import { request } from './net.mjs';

export const WINDOWS_REPO = 'OpenIteration/DENBOX-AI-for-Windows';
export const WINDOWS_PAGE = `https://github.com/${WINDOWS_REPO}/releases`;
const HEX64 = /^[0-9a-f]{64}$/, HEX40 = /^[0-9a-f]{40}$/, PROGRAM = /\.(?:exe|msi|msix|zip)$/i;

/** The two files of a version, as package.ps1 of the app writes them. */
export const windowsNames = (tag) => ({ setup: `DENBOX-AI-${tag.slice(1)}-Windows-x64-Setup.exe`, zip: `DENBOX-AI-${tag.slice(1)}-Windows-x64.zip` });

/** Every reason not to offer this release, or its two files. */
export function offerWindows(rel, approved) {
  const reasons = [], files = {}, names = windowsNames(rel.tag_name), review = approved.find((a) => a.tag === rel.tag_name);
  if (rel.assets.some((a) => PROGRAM.test(a.name) && !Object.values(names).includes(a.name))) reasons.push('a program that this website does not know');
  // The words beside the download say "early preview" and "not signed". For anything else they have to be written anew first.
  if (!rel.prerelease) reasons.push('no longer marked as a preview');
  if (!HEX40.test(rel.commit ?? '')) reasons.push('the tag belongs to no known commit');
  if (!review) reasons.push('not reviewed for this website yet');
  else {
    if (review.commit !== rel.commit) reasons.push('the commit differs from the reviewed one');
    if (review.signed !== false) reasons.push('reviewed as signed, but the words beside the download say that it is not');
  }
  for (const [kind, name] of Object.entries(names)) {
    const a = rel.assets.find((x) => x.name === name), no = (words) => reasons.push(`${name}: ${words}`);
    if (!a) { no('missing'); continue; }
    const digest = a.digest?.slice(7) ?? null, listed = rel.checksums?.[name] ?? null, served = rel.served?.[name], sha256 = digest ?? listed;
    if (!sha256) no('no checksum');
    if (digest && listed && digest !== listed) no('the published checksum differs from the one GitHub reports');
    if (a.size < 1e6 || a.size > 4e9) no(`unlikely size of ${a.size} bytes`);
    if (served !== a.size) no(`the server offers ${served ?? 'no'} bytes instead of ${a.size}`);
    if (review && review.files?.[kind]?.sha256 !== sha256) no('the checksum differs from the reviewed one');
    if (review && review.files?.[kind]?.size !== a.size) no('the size differs from the reviewed one');
    files[kind] = { name, url: a.browser_download_url, size: a.size, sha256 };
  }
  return reasons.length ? { ok: false, reasons } : { ok: true, reasons, files, review };
}

/** The highest version, preview or not. */
const newest = (releases) => Object.values(choose(releases)).filter(Boolean).sort((a, b) => compareTags(b.tag_name, a.tag_name))[0] ?? null;

/** Asks GitHub for the published releases for Windows. Throws Unreachable if any needed answer is missing. */
export async function fetchWindows({ fetch, token, now = Date.now() } = {}) {
  const { api, releases } = await listReleases({ fetch, token, now, repo: WINDOWS_REPO }), rel = newest(releases);
  for (const r of releases) delete r.notes;
  if (rel) {
    const commit = await api(`/commits/${encodeURIComponent(rel.tag_name)}`);
    rel.commit = typeof commit?.sha === 'string' && HEX40.test(commit.sha) ? commit.sha : null; rel.checksums = {}; rel.served = {};
    const ask = async (a, more) => { const r = await request(a.browser_download_url, { fetch, hosts: FILE_HOSTS, ...more }); if (r.status !== 200 && r.status !== 404) throw new Unreachable(`GitHub answered ${r.status}`); return r; };
    const sums = rel.assets.find((a) => a.name === 'SHA256SUMS.txt');
    if (sums) { const r = await ask(sums, { limit: 65_536 }); if (r.status === 200) rel.checksums = readChecksums(r.text); }
    for (const name of Object.values(windowsNames(rel.tag_name))) { const a = rel.assets.find((x) => x.name === name); if (!a) continue; const r = await ask(a, { method: 'HEAD' }); if (r.status === 200) rel.served[name] = r.size; }
  }
  return { schema: 1, repository: WINDOWS_REPO, verifiedAt: new Date(now).toISOString(), releases };
}

/** Reads a saved copy with the same suspicion as an answer from GitHub. Null if it cannot be used. */
export function readWindows(data, now = Date.now()) {
  if (!data || data.schema !== 1 || data.repository !== WINDOWS_REPO || !Array.isArray(data.releases)) return null;
  const time = Date.parse(data.verifiedAt);
  if (!Number.isFinite(time) || time > now + 864e5) return null;
  const of = (o, ok) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => ok(v)));
  const releases = data.releases.map((r) => {
    const rel = readRelease(r, now, WINDOWS_REPO); if (!rel) return null;
    delete rel.notes; if (HEX40.test(r.commit ?? '')) rel.commit = r.commit;
    return { ...rel, checksums: of(r.checksums, (v) => typeof v === 'string' && HEX64.test(v)), served: of(r.served, Number.isSafeInteger) };
  }).filter(Boolean);
  return { schema: 1, repository: WINDOWS_REPO, verifiedAt: new Date(time).toISOString(), releases };
}

/** What the pages show. state: live, saved or none, as for the Mac. */
export function windowsSummary(data, approved, state) {
  const rel = data && newest(data.releases);
  return data ? { state, verifiedAt: data.verifiedAt, release: rel && { ...rel, offer: offerWindows(rel, approved) } } : { state: 'none', verifiedAt: null, release: null };
}
/** The saved copy, or nothing. */
export const savedWindows = ({ snapshot = null, approved = [] } = {}, now = Date.now()) => { const saved = readWindows(snapshot, now); return windowsSummary(saved, approved, saved ? 'saved' : 'none'); };
/** Live answer if there is one, else the saved copy, else nothing. */
export async function collectWindows({ snapshot, approved, live = false, fetch, token, now = Date.now(), log = () => {} }) {
  if (live) {
    try { return windowsSummary(await fetchWindows({ fetch, token, now }), approved, 'live'); }
    catch (e) { if (!(e instanceof Unreachable)) throw e; log(`GitHub could not be used for Windows: ${e.message}. Using the saved copy.`); }
  }
  return savedWindows({ snapshot, approved }, now);
}

/** Review, saved copy and statements have to be about the same version, with every number there. Otherwise its buttons would vanish without a word. */
export function judgeWindows({ windows, claims }, now = Date.now()) {
  const bad = [], [first] = windows.approved, at = 'data/approved-releases.json: Windows';
  if (!first) return [`${at}: no release`];
  for (const a of windows.approved) {
    if (!HEX40.test(a.commit ?? '') || /^0+$/.test(a.commit)) bad.push(`${at} ${a.tag}: commit is empty or wrong`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.reviewed ?? '')) bad.push(`${at} ${a.tag}: reviewed is empty or wrong`);
    for (const kind of ['setup', 'zip']) if (!HEX64.test(a.files?.[kind]?.sha256 ?? '') || !(Number.isSafeInteger(a.files[kind].size) && a.files[kind].size > 1e6)) bad.push(`${at} ${a.tag}: checksum or size of ${kind} is empty or wrong`);
  }
  if (claims.windows?.repository !== WINDOWS_REPO || claims.windows.tag !== first.tag || claims.windows.commit !== first.commit) bad.push(`data/claims.json: "windows" is not about ${first.tag} and its commit`);
  const saved = readWindows(windows.snapshot, now), rel = saved?.releases.find((r) => r.tag_name === first.tag);
  if (!saved) bad.push('data/releases-windows.json: the saved copy cannot be used'); else if (!rel) bad.push(`data/releases-windows.json: ${first.tag} is reviewed but not in the saved copy`);
  else if (newest(saved.releases) === rel) { const { reasons } = offerWindows(rel, windows.approved); if (reasons.length) bad.push(`data/releases-windows.json: ${first.tag}: ${reasons.join('; ')}`); }
  return bad;
}
