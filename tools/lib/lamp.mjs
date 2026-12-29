// The 3D example with the desk lamp: a still picture and words that need no script, and the controls that wait for assets/lamp.mjs.
import { FEWEST, LINES, MOST, START, budget, shown } from '../../assets/supper.mjs';

const ALT = 'A desk lamp with a cut-out ivory base, one thin dark arm that bends in a curve, and a round ivory shade with a coloured glass edge. It stands on a round wooden table beside an invitation, Supper for 16, and the sheet with its budget.';
/** Where the two kinds of light meet at first: across the coloured rim and the papers. */
const SPLIT = 62;
const button = (name, text, more = '') => `<button type="button" class="button button-quiet" id="lamp-${name}"${more}>${text}</button>`;
// Drawn for this page: thin lines on 24 by 24.
const SIGNS = {
  left: 'M5.5 7.4A8 8 0 1 1 4 12M5.5 3.4v4h4', right: 'M18.5 7.4A8 8 0 1 0 20 12M18.5 3.4v4h-4', near: 'M12 5v14M5 12h14', far: 'M5 12h14',
  reset: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M12 11.9v.2', undo: 'M4 9.5h10a5.5 5.5 0 0 1 0 11H9M8 5.5l-4 4 4 4', redo: 'M20 9.5H10a5.5 5.5 0 0 0 0 11h5M16 5.5l4 4-4 4',
};
const sign = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
const icon = (name, text) => button(name, `${sign(SIGNS[name])}<span class="lamp-tip">${text}</span>`);
const slider = (name, text, min, max, step, value, says) => `<label for="lamp-${name}">${text} <output id="lamp-${name}-now">${says}</output></label><input type="range" id="lamp-${name}" min="${min}" max="${max}" step="${step}" value="${value}">`;

/** The picture, the stage and the controls. One of them on a page. first: it opens the page, so the picture is loaded at once. */
export function lamp(base, size, first = false) {
  const file = (look) => [800, 1600].map((w) => `${base}assets/lamp-${look}-${w}.webp ${w}w`).join(', '), // A phone has three dots to the pixel. The small picture is sharp enough there and weighs less than half.
    sizes = first ? '(min-width: 64rem) 58vw, (min-width: 40rem) 100vw, 16rem' : '(min-width: 64rem) 52rem, (min-width: 40rem) 100vw, 16rem', plan = budget(START);
  return `<section class="lamp" id="lamp" aria-label="3D example"><div class="lamp-box" id="lamp-box">
<p class="lamp-label"><strong>A sample, not the app.</strong> The 3D workspace is in the preview for Mac.</p>
<div class="lamp-stage" id="lamp-stage"><picture><source media="(prefers-color-scheme: dark)" srcset="${file('dark')}" sizes="${sizes}"><img src="${base}assets/lamp-light-800.webp" srcset="${file('light')}" sizes="${sizes}" width="1600" height="1200" alt="${ALT}"${first ? ' fetchpriority="high"' : ' loading="lazy"'}></picture></div>
<div class="lamp-start"><p class="lamp-title">Change the guests. The paper follows.</p>${button('start', 'Try it in 3D', ' hidden')}<p class="hint" id="lamp-size" hidden>Loads about ${size} kB. Drawn on your device.</p></div>
<div class="lamp-now"><p class="lamp-says" id="lamp-says" role="status"></p><p class="lamp-row" id="lamp-changes" role="group" aria-label="Changes" hidden>${icon('undo', 'Undo')}${icon('redo', 'Redo')}${button('stop', 'Close 3D')}</p></div>
<div class="lamp-bar" id="lamp-bar" hidden><p class="lamp-tools" id="lamp-view" role="group" aria-label="View">${icon('left', 'Turn left')}${icon('right', 'Turn right')}${icon('near', 'Closer')}${icon('far', 'Farther')}${icon('reset', 'Reset view')}</p>
<p class="hint" id="lamp-keys">Drag the picture to look around.<span class="lamp-typed"> On the keyboard, arrow keys turn, plus and minus zoom, comma and period roll.</span></p></div>
<div class="lamp-panel" id="lamp-panel" hidden>
<div class="lamp-group" id="lamp-paper" role="group" aria-label="Guests on the invitation"><div class="lamp-line"><p><strong>Guests</strong></p><p class="lamp-count">${button('fewer', '−')}<input type="number" name="guests" aria-label="Number of guests" inputmode="numeric" min="${FEWEST}" max="${MOST}" step="1" value="${START}">${button('more', '+')}</p></div>
<dl class="lamp-budget">${LINES.map(([key, name]) => `<div><dt>${name}</dt><dd id="lamp-sum-${key}">${shown(key, plan)}</dd></div>`).join('')}</dl><p class="lamp-row">${button('look', 'Look at the paper')}</p></div>
<div class="lamp-group" id="lamp-hinge" role="group" aria-label="Hinge">${slider('time', 'Shade', 0, 2, 0.01, 2, 'spread out')}<p class="lamp-row">${button('play', 'Play the hinge')}</p></div>
<div class="lamp-group" id="lamp-arm" role="group" aria-label="Arm">${slider('bend', 'Bend the arm', -100, 100, 1, 0, 'original shape')}</div>
<fieldset class="lamp-group" id="lamp-light"><legend>Light</legend><p class="lamp-choices"><label><input type="radio" name="light" value="fast" checked><span>Quick</span></label><label><input type="radio" name="light" value="traced"><span>Ray-traced</span></label><label><input type="radio" name="light" value="both"><span>Half and half</span></label></p><div id="lamp-split-part" hidden>${slider('split', 'Where the halves meet', 5, 95, 1, SPLIT, `${SPLIT} %`)}<p class="hint">Look at the coloured rim and at the shadows on the paper.</p></div><p class="hint" id="lamp-samples">Quick light is drawn again as you move. Ray-traced light follows single rays and gets clearer while the picture stands still.</p></fieldset>
</div>
<noscript><p class="note">The controls need JavaScript. The picture and the words on this page work without it.</p></noscript>
</div></section>`;
}

/** The same example as a table, for everybody who does not start the 3D view. */
export function lampTable() {
  const plans = [START, 24, 40].map(budget);
  return `<div class="table" role="region" aria-label="Table: the budget on the paper" tabindex="0"><table><thead><tr><th scope="col">On the paper</th>${plans.map((p) => `<th scope="col">${p.guests} guests</th>`).join('')}</tr></thead><tbody>${LINES.map(([key, name]) => `<tr><th scope="row">${name}</th>${plans.map((p) => `<td>${shown(key, p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
