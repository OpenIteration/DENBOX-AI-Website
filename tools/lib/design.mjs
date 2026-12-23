// The design system as data: colours from assets/tokens.css, their measured contrast, and the small drawings of the pages.
import { escapeHtml } from './text.mjs';

/** { light: { name: '#rrggbb' }, dark: {...} } from the style sheet itself, so nothing is written down twice. */
export function palette(css) {
  const read = (s) => Object.fromEntries([...s.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})\s*;/g)].map((m) => [m[1], m[2]]));
  const [light, dark] = css.split('@media (prefers-color-scheme: dark)');
  return { light: read(light), dark: read(dark ?? '') };
}

const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Contrast as WCAG 2 defines it, 1 to 21. */
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const on = (inks, grounds, least, use) => grounds.flatMap((ground) => inks.map((ink) => ({ ink, ground, least, use })));
/** Every combination the pages may use. 4.5 for text, 3 for rings and edges. */
export const PAIRS = [
  ...on(['text', 'muted', 'live', 'ok', 'wait', 'problem', 'offline'], ['bg', 'side', 'card'], 4.5, 'text'),
  ...on(['text', 'muted'], ['stage'], 4.5, 'text'), ...on(['text'], ['wait-bg'], 4.5, 'text'), ...on(['bg'], ['text'], 4.5, 'text'),
  ...on(['on-control'], ['control', 'control-hover'], 4.5, 'text'),
  ...on(['focus', 'control-edge'], ['bg', 'side', 'card', 'stage'], 3, 'ring, edge'), ...on(['wait'], ['wait-bg'], 3, 'edge'),
];
export const measure = (css) => Object.entries(palette(css)).flatMap(([theme, c]) => PAIRS.map((p) => ({ theme, ...p, ratio: c[p.ink] && c[p.ground] ? contrast(c[p.ink], c[p.ground]) : 0 })));

// Three plain signs for the tasks and chapters. Memory that is partly used, a page with a marked line, a check mark.
const SIGNS = [
  ['M5 12H53Q56 12 56 15V27Q56 30 53 30H5Q2 30 2 27V15Q2 12 5 12Z', 'M6 16H33V26H6Z', ''],
  ['M2 2H28L36 10V39H2ZM28 2V10H36M8 12H22M8 32H26', 'M7 18H31V26H7Z', ''],
  ['', 'M18.5 4A16.5 16.5 0 1 1 18.49 4Z', 'M11 21L16.5 26.5L26 15.5'],
];
/** The sign of a task or chapter. */
export const sign = (n) => { const [line, on, slot] = SIGNS[n]; return `<svg class="sign" viewBox="0 0 58 41" aria-hidden="true">${line ? `<path d="${line}"/>` : ''}<path class="on" d="${on}"/>${slot ? `<path class="slot" d="${slot}"/>` : ''}</svg>`; };
/** The drawing at the top of the home page: a page with one marked sentence and its number, as in the picture for shared links. */
export const SHEET = `<svg class="sheet" viewBox="0 0 400 448" role="img" aria-label="A drawing of a page. One sentence is marked and has a number.">${[
  ['paper', 'M19 3H317A16 16 0 0 1 333 19V429A16 16 0 0 1 317 445H19A16 16 0 0 1 3 429V19A16 16 0 0 1 19 3Z'], ['mark', 'M41 209H295A8 8 0 0 1 303 217V269A8 8 0 0 1 295 277H41A8 8 0 0 1 33 269V217A8 8 0 0 1 41 209Z'],
  ['lines', 'M55 65H209M53 115H283M53 147H267M53 179H283M53 307H283M53 339H239M53 371H267'], ['words', 'M53 231H283M53 255H191'], ['way', 'M303 243H345'], ['dot', 'M371 217A26 26 0 1 1 370.99 217Z'], ['one', 'M365 237L372 232V254']].map(([k, d]) => `<path class="${k}" d="${d}"/>`).join('')}</svg>`;
/** The parts of the style page. */
export function styleBlock(name, { css }) {
  const both = Object.entries(palette(css)), title = { light: 'Light', dark: 'Dark' };
  switch (name) {
    case 'colours': return both.map(([theme, colours]) => `<h3>${title[theme]}</h3><ul class="swatches">${Object.entries(colours).map(([k, v]) => `<li><svg viewBox="0 0 10 4" preserveAspectRatio="none" aria-hidden="true"><rect width="10" height="4" fill="${v}"/></svg>${k}<code>${v}</code></li>`).join('')}</ul>`).join('');
    case 'contrast': return `<div class="table" role="region" aria-label="Table: Contrast" tabindex="0"><table><thead><tr><th scope="col">Pair</th><th scope="col">Use</th><th scope="col">Needed</th><th scope="col">Light</th><th scope="col">Dark</th></tr></thead><tbody>${PAIRS.map((p) => { const r = both.map(([, c]) => contrast(c[p.ink], c[p.ground]).toFixed(1)); return `<tr><th scope="row">${p.ink} on ${p.ground}</th><td>${p.use}</td><td>${p.least}</td><td>${r[0]}</td><td>${r[1]}</td></tr>`; }).join('')}</tbody></table></div>`;
    case 'rings': return '<div class="rings"><a class="button ring" href="#focus">Main action</a><a class="button button-quiet ring" href="#focus">Second action</a><a class="ring" href="#focus">A link</a></div>';
    default: throw new Error(`unknown part of the style page: ${name}`);
  }
}
