// The story on the home page: one fact changes, and three documents say so. Plain HTML with both values, complete without scrolling, script or colour.
// Every changed number ends its line: the new one needs no gap in a sentence before it is written.
// The style sheet draws the change along the scroll position where the browser can do that. The sums come from the same file as those of the 3D example.
import { START, budget, shown } from '../../assets/supper.mjs';

const THEN = 24, UNSEEN = (text) => `<span class="unseen">${text}</span>`;
/** The old value, struck through, and the new one. Heard as "was 16, now 24". */
const turn = (was, now) => `<span class="turned"><span class="was">${UNSEEN('was ')}${was}</span> <span class="now">${UNSEEN('now ')}${now}</span></span>`;

export function story() {
  const [a, b] = [budget(START), budget(THEN)], both = (key) => turn(shown(key, a), shown(key, b)), row = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  return `<div class="tale"><div class="tale-stage">
<p class="tale-fact"><span class="tale-name">Guests</span> ${turn(START, THEN)}</p>
<p class="tale-rule">What follows from the number is written again. What is still true is left alone.</p>
<ul class="papers">
<li class="paper paper-1"><h3>The invitation</h3><p class="paper-title">Supper for ${turn(START, THEN)}</p><p>Friday at seven, on the roof. $18 each. Chairs at the long table: ${turn(START, THEN)}</p></li>
<li class="paper paper-2"><h3>The budget</h3><dl>${row('Tickets', both('tickets'))}${row('Costs', both('costs'))}${row('Left over', both('left'))}</dl></li>
<li class="paper paper-3"><h3>The slide</h3><p class="paper-title">Guests ${turn(START, THEN)}<br>Left over ${both('left')}</p><p>${shown('least', b)} tickets cover the costs. That is still true, so it stays as it was.</p></li>
</ul>
</div></div>`;
}
