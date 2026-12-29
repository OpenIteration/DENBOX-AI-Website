// Reads a finished page strictly: only elements and attributes that this website uses. Anything else is reported,
// also what a browser would still understand although it is written oddly.
import { outside } from './address.mjs';

const EVERYWHERE = 'aria-controls aria-current aria-describedby aria-hidden aria-label aria-labelledby aria-live class hidden id role tabindex'.split(' ');
const OWN = Object.fromEntries(Object.entries({
  a: 'href', article: 'data-format data-memory data-size data-state data-use data-words', aside: '', audio: 'preload src', blockquote: '', body: '', br: '', button: 'data-frames popovertarget type', canvas: 'data-model data-sounds height width', caption: '',
  circle: 'cx cy fill r stroke stroke-width', code: '', dd: '', details: '', div: 'data-fin data-model', dl: '', dt: '', em: '', fieldset: '', figcaption: '', figure: '', footer: '', g: 'opacity transform',
  h1: '', h2: '', h3: '', h4: '', h5: '', h6: '', head: '', header: '', html: 'lang', img: 'alt fetchpriority height loading sizes src srcset width',
  input: 'autocomplete checked inputmode max maxlength min name placeholder spellcheck step type value', label: 'for', legend: '', li: '', link: 'href rel type', main: '', mark: '', meta: 'charset content http-equiv name property',
  nav: 'popover', noscript: '', ol: '', option: 'data-model value', output: '', p: '', path: 'd fill stroke stroke-linecap stroke-linejoin stroke-width', picture: '', pre: '', rect: 'fill height width x y', script: 'blocking defer src type', section: '',
  select: 'name', source: 'data-look height media sizes src srcset type width', span: 'data-also', strong: '', summary: '', svg: 'focusable height preserveAspectRatio viewBox width xmlns', table: '', tbody: '', td: '', text: 'text-anchor x y', th: 'scope', thead: '', time: 'datetime', title: '', tr: '',
  track: 'default kind label src srclang', ul: '', video: 'controls height muted playsinline poster preload width',
}).map(([k, v]) => [k, new Set([...EVERYWHERE, ...v.split(' ').filter(Boolean)])]));
const TAG = /^<([a-zA-Z][a-zA-Z0-9]*)((?: [a-zA-Z][a-zA-Z-]*(?:="[^"<>]*")?)*) ?\/?>/, plain = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Every problem in one page, as short sentences. */
export function judgeMarkup(html, { base, hosts, origin }) {
  const bad = [], show = (s) => JSON.stringify(s.slice(0, 50));
  if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(html)) bad.push('control or direction-changing characters');
  for (let at = html.indexOf('<'); at >= 0; at = html.indexOf('<', at + 1)) {
    const rest = html.slice(at, at + 6000);
    if (at === 0 && rest.startsWith('<!DOCTYPE html>')) continue;
    const end = /^<\/([a-zA-Z][a-zA-Z0-9]*)>/.exec(rest); if (end) { if (!Object.hasOwn(OWN, end[1])) bad.push(`unknown element ${show(rest)}`); continue; }
    const m = TAG.exec(rest); if (!m || !Object.hasOwn(OWN, m[1])) { bad.push(`unknown element ${show(rest)}`); continue; }
    const have = new Map();
    for (const [, k, v] of m[2].matchAll(/ ([a-zA-Z-]+)(?:="([^"]*)")?/g)) { if (have.has(k) || !OWN[m[1]].has(k)) bad.push(`attribute ${k} in ${show(rest)}`); have.set(k, plain(v ?? '')); }
    const rel = have.get('rel'), equiv = have.get('http-equiv');
    if (m[1] === 'link' && !['apple-touch-icon', 'canonical', 'icon', 'modulepreload', 'stylesheet'].includes(rel)) bad.push(`link of the kind ${rel}`);
    if (m[1] === 'meta' && equiv !== undefined && equiv !== 'Content-Security-Policy') bad.push(`meta ${equiv}`);
    const loads = ['src', 'poster', 'data-frames', ...m[1] === 'option' ? [] : ['data-model']].map((k) => have.get(k)).filter((v) => v !== undefined).concat((have.get('srcset') ?? '').split(',').map((s) => s.trim().split(' ')[0]).filter(Boolean), m[1] === 'link' && rel !== 'canonical' ? [have.get('href') ?? ''] : []);
    for (const a of loads) if (!inside(a, base)) bad.push(`loads ${show(a)}`);
    const to = m[1] === 'link' && rel !== 'canonical' ? undefined : have.get('href');
    if (to !== undefined && !/^#[a-z0-9-]+$/.test(to) && !inside(to, base) && !outside(to, rel === 'canonical' ? [new URL(origin).hostname] : hosts)) bad.push(`address ${show(to)}`);
  }
  return [...new Set(bad)];
}
/** An address of this website: plain characters, no way up, no second slash that would lead to another host. */
const inside = (a, base) => a.startsWith(base) && /^\/(?:[A-Za-z0-9._~-]+\/)*(?:[A-Za-z0-9._~-]+)?(?:#[a-z0-9-]+)?$/.test(a) && !/(?:^|\/)\.{1,2}(?:\/|$)/.test(a);
