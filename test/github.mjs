// A made-up GitHub for the tests. Nothing here touches the network.
import { REPO, RELEASES_PAGE } from '../tools/lib/releases.mjs';

export const NOW = Date.parse('2027-02-01T12:00:00Z');
export const HASH = 'a'.repeat(64), OTHER = 'b'.repeat(64), COMMIT = 'c'.repeat(40), SIZE = 330_000_000;

export function release(tag, { prerelease = true, draft = false, at = '2027-01-10T10:00:00Z', name, size = SIZE, digest = `sha256:${HASH}`, repo = REPO, body = '', sums = 'SHA256SUMS.txt', assets } = {}) {
  const dmg = name ?? `DENBOX-AI-${tag}-macOS-arm64${prerelease ? '-Developer-Preview' : ''}.dmg`;
  const asset = (n, s, d) => ({ name: n, size: s, state: 'uploaded', digest: d, browser_download_url: `https://github.com/${repo}/releases/download/${tag}/${n}` });
  return { tag_name: tag, name: `DENBOX AI ${tag}`, draft, prerelease, published_at: at, body, html_url: `https://github.com/${repo}/releases/tag/${tag}`,
    assets: assets ?? [asset(dmg, size, digest), ...(sums ? [asset(sums, 100, null)] : [])] };
}
export const review = (tag, more = {}) => ({ tag, commit: COMMIT, sha256: HASH, size: SIZE, signed: false, notarized: false, chip: 'Apple silicon', minimumMacOS: '14', testedOn: 'a test Mac', ...more });

const answer = (status, body, headers = {}) => new Response(status === 204 || body === null ? null : body, { status, headers });

/** pages: list of releases, or a function (page) => Response. Everything asked is noted in fetch.asked. */
export function github(pages, { sums, commit = COMMIT, served = SIZE, override = () => undefined } = {}) {
  const asked = [];
  const fetch = async (url, options = {}) => {
    asked.push({ url, method: options.method, headers: options.headers });
    const special = await override(url, options);
    if (special) return special;
    const u = new URL(url);
    if (u.hostname === 'api.github.com') {
      if (u.pathname === `/repos/${REPO}/releases`) {
        const page = Number(u.searchParams.get('page')), per = Number(u.searchParams.get('per_page'));
        return answer(200, JSON.stringify(pages.slice((page - 1) * per, page * per)));
      }
      if (u.pathname.startsWith(`/repos/${REPO}/commits/`)) return commit ? answer(200, JSON.stringify({ sha: commit })) : answer(404, '{}');
      return answer(404, '{}');
    }
    if (url.startsWith(`${RELEASES_PAGE}/download/`)) return answer(302, null, { location: `https://release-assets.githubusercontent.com/${u.pathname.split('/').slice(-2).join('/')}` });
    if (u.hostname === 'release-assets.githubusercontent.com') {
      const [tag, file] = u.pathname.slice(1).split('/');
      if (options.method === 'HEAD') return served === null ? answer(404, null) : answer(200, null, { 'content-length': String(served) });
      const rel = pages.find((r) => r.tag_name === tag);
      return answer(200, sums ?? rel.assets.filter((a) => a.name.endsWith('.dmg')).map((a) => `${HASH}  ${a.name}\n`).join(''), { 'x-file': file });
    }
    throw new TypeError('fetch failed');
  };
  fetch.asked = asked;
  return fetch;
}
export { answer };
