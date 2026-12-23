// Careful requests to a few named servers.
import { cleanText } from './text.mjs';

/** The server could not be asked, or its answer could not be used. The caller then falls back to the saved copy. */
export class Unreachable extends Error {}

/** GET or HEAD over https to a listed host only, with a time limit and a size limit. Redirects are checked one by one. */
export async function request(address, { fetch = globalThis.fetch, method = 'GET', hosts, limit = 2_000_000, timeout = 15_000, headers = {} }) {
  let url = address;
  const signal = AbortSignal.timeout(timeout);
  try {
    for (let hop = 0; hop < 4; hop++) {
      const u = new URL(url);
      if (u.protocol !== 'https:' || u.port || u.username || u.password || !hosts.includes(u.hostname)) throw new Unreachable(`address not allowed: ${u.protocol}//${u.host}`);
      const r = await fetch(url, { method, redirect: 'manual', signal, headers: { 'user-agent': 'denbox-ai-website-build', ...(u.hostname === 'api.github.com' ? headers : {}) } });
      if ([301, 302, 303, 307, 308].includes(r.status)) {
        const next = r.headers.get('location');
        if (!next) throw new Unreachable('redirect without an address');
        url = new URL(next, url).href; await r.body?.cancel?.(); continue;
      }
      const size = r.headers.get('content-length');
      if (method === 'HEAD') return { status: r.status, size: /^\d+$/.test(size ?? '') ? Number(size) : null, text: '' };
      if (size && Number(size) > limit) throw new Unreachable('answer too large');
      const chunks = []; let n = 0;
      if (r.body) for await (const c of r.body) { n += c.length; if (n > limit) throw new Unreachable('answer too large'); chunks.push(c); }
      return { status: r.status, size: n, text: Buffer.concat(chunks).toString('utf8') };
    }
    throw new Unreachable('too many redirects');
  } catch (e) {
    throw e instanceof Unreachable ? e : new Unreachable(e?.name === 'TimeoutError' ? 'no answer in time' : `no connection (${cleanText(e?.message, 80)})`);
  }
}
