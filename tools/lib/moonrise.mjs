// The page "Moonrise": the empty example for assets/moonrise.mjs, and the same example as plain text and tables that need no script.
import { BRANCH_PRICE, BRIEF, COSTS, ROWS, START, figures, money, shown, why } from '../../assets/moonmath.mjs';
import { escapeHtml } from './text.mjs';

const table = (label, heads, body) => `<div class="table" role="region" aria-label="Table: ${label}" tabindex="0"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
const rows = (cell) => ROWS.map(([key, name]) => `<tr><th scope="row">${name}</th>${cell(key)}</tr>`).join('');
const button = (words, text, more = '') => `<button type="button" class="button button-quiet" id="moon-do-${words}"${more}>${text}</button>`;

function example() {
  const f = figures(START);
  const lines = (all, cited, from) => all.map((l, i) => `<span${cited[i + from] ? ` id="moon-line-${cited[i + from]}"` : ''}>${escapeHtml(l)}</span>`).join('\n');
  return `<section class="moon" id="moonrise" aria-label="Interactive example" hidden>
<p class="moon-label">Interactive example</p>
<div class="moon-plan">
<p class="moon-short">The brief: a supper on a rooftop, ${START} guests at ${money(f.price)} each.</p>
<div class="moon-edit"><label>Guests<input name="guests" type="text" inputmode="numeric" autocomplete="off" value="${START}" aria-describedby="moon-wrong"></label>${button('review', 'Review changes').replace('button-quiet', 'button-quiet button-ink')}${button('try', 'Try 24 guests')}</div>
<p class="wrong" id="moon-wrong" hidden>Type a whole number from 1 to 500.</p>
<p class="moon-says" role="status"></p>
<section class="moon-part" id="moon-review" tabindex="-1" aria-label="Changes to review" hidden><h3>Review changes</h3>
${table('changes to review', ['Figure', 'Now', 'After'], rows((k) => `<td id="moon-was-${k}"></td><td id="moon-will-${k}"></td>`))}
<p class="moon-actions">${button('apply', 'Apply').replace('button-quiet', 'button-quiet button-ink')}${button('cancel', 'Cancel')}</p></section>
<h3 class="moon-budget-name">Budget</h3>
<p class="moon-guests">${START} guests, as in the brief</p>
<dl class="moon-budget">${ROWS.map(([k, name]) => `<div class="moon-${k}"><dt>${name}</dt><dd><button type="button" id="moon-figure-${k}">${shown(k, f)}</button><span class="lamp-was" id="moon-old-${k}" hidden></span></dd></div>`).join('')}</dl>
<section class="moon-part" id="moon-why" tabindex="-1" aria-label="Calculation and evidence" hidden><h3></h3><div></div>${button('close', 'Close the calculation')}</section>
<p class="moon-actions">${button('undo', 'Undo')}${button('redo', 'Redo')}${button('branch', 'What if we charged $15?')}<button type="button" class="button button-quiet button-bare" id="moon-do-download">Download sample budget (CSV)</button></p>
<section class="moon-part" id="moon-branch" tabindex="-1" aria-label="Branch at $15" hidden><h3>Branch: a $15 ticket</h3><p>A separate comparison. Your plan keeps its ${money(f.price)} ticket.</p>
${table('your plan beside the branch', ['Figure', `Your plan, ${money(f.price)}`, `Branch, ${money(BRANCH_PRICE)}`], rows((k) => `<td id="moon-plan-${k}"></td><td id="moon-low-${k}"></td>`))}</section>
</div>
<div class="moon-sources"><h3>The two source files</h3><p class="hint">Choose a figure. The lines it rests on are marked here.</p>
<p>brief.txt</p><pre class="moon-file">${lines(BRIEF, { 3: 'brief' }, 1)}</pre><p>costs.csv</p><pre class="moon-file">${lines(COSTS, { 2: 'dinner', 3: 'roof' }, 1)}</pre></div>
</section>
<noscript><p class="note">The buttons need JavaScript. The whole example is written out below and works without it.</p></noscript>`;
}

function written() {
  const at = [figures(START), figures(24), figures(24, BRANCH_PRICE)];
  return `<h3 id="the-two-files">The two made-up files</h3>
<p>brief.txt</p><pre class="moon-file">${escapeHtml(BRIEF.join('\n'))}</pre>
<p>costs.csv</p><pre class="moon-file">${escapeHtml(COSTS.join('\n'))}</pre>
<h3 id="the-results">The results</h3>
${table('the three plans', ['Figure', `${START} guests, $18`, '24 guests, $18', '24 guests, $15'], rows((k) => at.map((f) => `<td>${shown(k, f)}</td>`).join('')))}
<h3 id="the-calculation">The calculation for 24 guests</h3>
<ul>${ROWS.flatMap(([k, name]) => why(k, at[1]).steps.slice(0, 1).map((s) => `<li>${name}: ${escapeHtml(s)}</li>`)).join('')}</ul>`;
}

export function moonrise(part) {
  if (part === 'example') return example();
  if (part === 'written') return written();
  throw new Error(`unknown part of Moonrise "${part}"`);
}
