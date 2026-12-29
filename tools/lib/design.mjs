// The design system as data: colours from assets/tokens.css, their measured contrast, and the drawing of the mascot in every state.
import { escapeHtml } from './text.mjs';

/** { light: { name: '#rrggbb' }, dark: {...} } from the style sheet itself, so nothing is written down twice. */
export function palette(css) {
  const read = (s) => Object.fromEntries([...s.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/g)].map((m) => [m[1], m[2]]));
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

// Poses from the shared specification 2.0.0 (moving-parts.json). iris (the name of the part: his upright eye): width, height, light, sideways, down. fan: 1 open, 0 drooped.
const DROOP = { 'mascot-fin-a': [18, 35.3, 37.8], 'mascot-fin-b': [0, 49.7, 37.9], 'mascot-fin-c': [22, 61.5, 38] };
export const STATES = {
  asleep: { words: 'Asleep', about: 'A closed cube. No model is loaded.' },
  awake: { words: 'Ready', about: 'Open, level brow.', brow: [0, 0], iris: [1, 1, 1, 0, 0], fan: 1 },
  listening: { words: 'Listening', about: 'Tall eye.', brow: [-0.8, 0], iris: [1.042, 1.12, 1, 0, 0], fan: 1 },
  thinking: { words: 'Working', about: 'Short eye, looks aside.', brow: [0.6, -4], iris: [0.902, 0.72, 0.9, 2.6, -1], fan: 0.85 },
  waiting: { words: 'Needs your approval', about: 'Tilted brow, eye a little lower.', brow: [-0.5, 7], iris: [0.965, 0.9, 1, 0, 1], fan: 1 },
  done: { words: 'Done and checked', about: 'Open. A check mark and the text say the rest.', brow: [-0.3, 0], iris: [1, 1, 1, 0, 0], fan: 1 },
  problem: { words: 'Something went wrong', about: 'Low brow, drooping fan.', brow: [1.4, -9], iris: [0.93, 0.8, 0.8, 0, 1.2], fan: 0 },
  offline: { words: 'Offline', about: 'Dim eye.', brow: [0.8, 0], iris: [0.948, 0.85, 0.45, 0, 0], fan: 0.45 },
};

/** The drawing for one state as inline SVG, hidden from screen readers: the words beside it say the same. */
export function mascot(state, drawings) {
  const s = STATES[state], set = (id, attributes) => { svg = svg.replace(`<g id="${id}">`, `<g ${attributes}>`); };
  let svg = (s.fan === undefined ? drawings.folded : drawings.awake).trim().replace(/<title>.*?<\/title>/, '').replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"');
  if (s.fan !== undefined) {
    for (const [id, [turn, x, y]] of Object.entries(DROOP)) set(id, `transform="rotate(${+(turn * (1 - s.fan)).toFixed(2)} ${x} ${y})"`);
    set('mascot-brow', `transform="translate(0 ${s.brow[0]}) rotate(${s.brow[1]} 45.3 39.2)"`);
    set('mascot-iris', `opacity="${s.iris[2]}" transform="translate(${s.iris[3]} ${s.iris[4]}) translate(41.8 60.8) scale(${s.iris[0]} ${s.iris[1]}) translate(-41.8 -60.8)"`);
  }
  return svg.replace(/ id="[^"]*"/g, '');
}

// Without the mascot: three plain signs for the same places. Memory that is partly used, a page with a marked line, a check mark.
const SIGNS = [
  ['M5 12H53Q56 12 56 15V27Q56 30 53 30H5Q2 30 2 27V15Q2 12 5 12Z', 'M6 16H33V26H6Z', ''],
  ['M2 2H28L36 10V39H2ZM28 2V10H36M8 12H22M8 32H26', 'M7 18H31V26H7Z', ''],
  ['', 'M18.5 4A16.5 16.5 0 1 1 18.49 4Z', 'M11 21L16.5 26.5L26 15.5'],
];
const sign = (n) => { const [line, on, slot] = SIGNS[n]; return `<svg class="fan" viewBox="0 0 58 41" aria-hidden="true">${line ? `<path d="${line}"/>` : ''}<path class="on" d="${on}"/>${slot ? `<path class="slot" d="${slot}"/>` : ''}</svg>`; };
/** The drawing at the top of the home page without the mascot: a page with one marked sentence and its number, as in the picture for shared links. */
export const SHEET = `<svg class="sheet" viewBox="0 0 400 448" role="img" aria-label="A drawing of a page. One sentence is marked and has a number.">${[
  ['paper', 'M19 3H317A16 16 0 0 1 333 19V429A16 16 0 0 1 317 445H19A16 16 0 0 1 3 429V19A16 16 0 0 1 19 3Z'], ['mark', 'M41 209H295A8 8 0 0 1 303 217V269A8 8 0 0 1 295 277H41A8 8 0 0 1 33 269V217A8 8 0 0 1 41 209Z'],
  ['lines', 'M55 65H209M53 115H283M53 147H267M53 179H283M53 307H283M53 339H239M53 371H267'], ['words', 'M53 231H283M53 255H191'], ['way', 'M303 243H345'], ['dot', 'M371 217A26 26 0 1 1 370.99 217Z'], ['one', 'M365 237L372 232V254']].map(([k, d]) => `<path class="${k}" d="${d}"/>`).join('')}</svg>`;
/** The sign of a task or chapter: the mascot's three fins with one of them filled in, or a plain sign. */
export const fan = (n, drawings) => drawings === null ? sign(n) : `<svg class="fan" viewBox="28 1 58 41" aria-hidden="true">${drawings.fins.map(([blade, slot], i) => `<path${i === n ? ' class="on"' : ''} d="${blade}"/>${i === n ? `<path class="slot" d="${slot}"/>` : ''}`).join('')}</svg>`;

// Half way, in the second chapter: he sits on the floor, his fins are partly out and he looks aside. His arms are still folded away.
const HALF = { fins: 0.8, down: 7, brow: STATES.thinking.brow, iris: STATES.thinking.iris };
/**
 * The mascot as a guide. He unfolds as the reader goes on: a closed cube, then half open on the floor, then hovering with all three fins,
 * as he looks when he waits for an approval. Where his fins show, the one of this chapter is in full colour and the other two are pale.
 * Three still drawings, made from the two drawings of the design. Nothing moves and no script is needed.
 */
export function pointing(n, drawings) {
  if (drawings === null) return sign(n);
  let svg = (n === 0 ? drawings.folded : drawings.awake).trim().replace(/<title>.*?<\/title>/, '').replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"');
  const set = (id, attributes) => { svg = svg.replace(`<g id="${id}">`, `<g ${attributes}id="${id}">`); };
  if (n > 0) {
    const pose = n === 1 ? HALF : STATES.waiting;
    Object.entries(DROOP).forEach(([id, [, x, y]], i) => {
      const small = n === 1 ? `transform="translate(${x} ${y}) scale(${HALF.fins}) translate(${-x} ${-y})" ` : '';
      set(id, `${i === n ? '' : 'opacity=".22" '}${small}`);
    });
    set('mascot-brow', `transform="translate(0 ${pose.brow[0]}) rotate(${pose.brow[1]} 45.3 39.2)" `);
    set('mascot-iris', `opacity="${pose.iris[2]}" transform="translate(${pose.iris[3]} ${pose.iris[4]}) translate(41.8 60.8) scale(${pose.iris[0]} ${pose.iris[1]}) translate(-41.8 -60.8)" `);
  }
  if (n === 1) {
    // No group inside these has a group of its own, so each ends at its first closing tag.
    svg = svg.replace(/<g [^>]*id="mascot-(?:arm-l|arm-r|weight)">[^]*?<\/g>/g, '').replace(/^(<svg[^>]*>)([^]*)<\/svg>$/, `$1<g transform="translate(0 ${HALF.down})">$2</g></svg>`);
  }
  return svg.replace(/ id="[^"]*"/g, '');
}

/** The parts of the style page. */
export function styleBlock(name, { css, drawings }) {
  const both = Object.entries(palette(css)), title = { light: 'Light', dark: 'Dark' };
  switch (name) {
    case 'colours': { const [[, day], [, night]] = both, chip = (v) => `<rect width="10" height="4" fill="${v}"/>`; return `<ul class="swatches">${Object.entries(day).map(([k, v]) => `<li><svg viewBox="0 0 20 4" preserveAspectRatio="none" aria-hidden="true">${chip(v)}<rect x="10" width="10" height="4" fill="${night[k]}"/></svg><strong>${k}</strong><code>${v}</code><code>${night[k]}</code></li>`).join('')}</ul><p class="fine">Left light, right dark.</p>`; }
    case 'contrast': return `<div class="samples">${[['bg', 'Page'], ['side', 'Side'], ['card', 'Card']].map(([ground, words]) => `<div class="sample-${ground}"><p>${words}</p><p class="fine">Quiet text</p><p><span class="state state-available">Available</span> <span class="state state-preview">Preview</span> <span class="state state-planned">Planned</span></p></div>`).join('')}</div>
<details class="more"><summary>Every measured pair</summary><div><div class="table many" role="region" aria-label="Table: Contrast" tabindex="0"><table role="table"><thead role="rowgroup"><tr role="row">${['Pair', 'Use', 'Needed', 'Light', 'Dark'].map((c) => `<th scope="col" role="columnheader">${c}</th>`).join('')}</tr></thead><tbody role="rowgroup">${PAIRS.map((p) => { const r = both.map(([, c]) => contrast(c[p.ink], c[p.ground]).toFixed(1)); return `<tr role="row"><th scope="row" role="rowheader">${p.ink} on ${p.ground}</th>${[['Use', p.use], ['Needed', p.least], ['Light', r[0]], ['Dark', r[1]]].map(([k, v]) => `<td role="cell"><span class="col" aria-hidden="true">${k}</span><span>${v}</span></td>`).join('')}</tr>`; }).join('')}</tbody></table></div></div></details>`;
    case 'type': return `<dl class="specimen">${[['hero', 'Private AI on your Mac'], ['part', 'One fact changes'], ['h1', 'Choose a model'], ['h2', 'Names and formats'], ['h3', 'A question'], ['lead', 'The model runs on your Mac.'], ['body', 'The answer names the file and the page.'], ['small', 'Checked on one Mac.'], ['code', '5d4976c2 46616541']].map(([k, words]) => `<div><dt>${k}</dt><dd class="type-${k}">${words}</dd></div>`).join('')}</dl>`;
    case 'space': return `<ul class="steps-drawn">${[4, 8, 12, 16, 24, 32, 48, 72, 112].map((n) => `<li><svg width="${n}" height="16" viewBox="0 0 ${n} 16" aria-hidden="true"><rect width="${n}" height="16"/></svg> ${n} px</li>`).join('')}</ul>`;
    case 'edge': return '<p class="edge-drawn" aria-hidden="true"></p>';
    case 'poses': return `<ul class="poses">${Object.entries(STATES).map(([k, s]) => `<li>${mascot(k, drawings)}<strong>${escapeHtml(s.words)}</strong><p class="fine">${escapeHtml(s.about)}</p></li>`).join('')}</ul>`;
    case 'small': return `<div class="rings poses">${mascot('asleep', drawings).replace('<svg ', '<svg class="small" ')}${mascot('awake', drawings).replace('<svg ', '<svg class="small" ')}</div>`;
    case 'rings': return '<div class="rings"><a class="button ring" href="#focus">Main action</a><a class="button button-quiet ring" href="#focus">Second action</a><a class="ring" href="#focus">A link</a></div>';
    default: throw new Error(`unknown part of the style page: ${name}`);
  }
}

/** Three small drawings for the tasks on the home page: a model that fits into the memory, a marked sentence with its source, a question with two answers. */
export const sketch = (i) => `<svg class="sketch" viewBox="0 0 120 72" aria-hidden="true" focusable="false">${[
  '<path class="card" d="M4 22h112v28H4z"/><path class="ink" d="M8 26h30v20H8z"/><path class="soft" d="M38 26h22v20H38z"/><path class="edge" d="M92 14v44"/><path class="line" d="M4 62h112M4 58v8M116 58v8"/>',
  '<path class="card" d="M14 4h64v64H14z"/><path class="line" d="M24 18h44M24 28h30M24 54h36"/><path class="glow" d="M22 36h48v10H22z"/><path class="line" d="M26 41h40M70 41h16"/><circle class="ink" cx="96" cy="41" r="10"/><path class="hole" d="M94 37.500l2.500-1.500v10"/>',
  '<path class="card" d="M8 8h104v56H8z"/><path class="line" d="M20 22h62M20 32h40"/><path class="card" d="M20 42h36v14H20z"/><path class="ink" d="M64 42h36v14H64z"/><path class="hole" d="M77 49l3.500 3.500 6.500-7"/>',
][i]}</svg>`;
