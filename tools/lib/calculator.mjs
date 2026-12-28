// The page "Will it run?": the fields and the empty result for assets/calculator.mjs, and a table of usual cases that needs no script.
import { APP, BITS, LENGTHS, appAllows, estimate } from '../../assets/fit.mjs';
import { escapeHtml, grouped } from './text.mjs';

export const MACS = [8, 16, 18, 24, 32, 36, 48, 64, 96, 128, 192, 256, 512];
/** The sizes of memory to choose with one press. */
const PICKS = [8, 16, 24, 32, 48, 64];
const one = (n) => n.toFixed(1);
/** Two numbers as a range. An upper end nobody knows says so. */
export const range = (low, high) => high === null ? `${one(low)} GB or more` : `${one(low)} to ${one(high)} GB`;

export function calculator(catalog, link) {
  // Everything the arithmetic needs of a model, and what the page says about it.
  const entry = (m) => ({ name: m.name, format: m.format, quantization: m.quantization, weightBytes: m.weightBytes, downloadBytes: m.downloadBytes, architecture: { ...m.architecture, source: undefined }, capabilities: m.capabilities, denbox: { state: m.denbox.state, text: m.denbox.text } });
  const field = (name, label, hint, more = '', wrong = 'Type digits only, for example 16.') => `<label>${label}<input name="${name}" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="12" aria-describedby="hint-${name}"${more}></label><p class="wrong" id="wrong-${name}" hidden>${wrong}</p><p class="hint" id="hint-${name}">${hint}</p>`;
  const radio = (name, value, label, on) => `<label><input type="radio" name="${name}" value="${value}"${on ? ' checked' : ''}>${label}</label>`;
  const part = (id, label) => `<tr id="part-${id}"><th scope="row">${label}</th><td></td></tr>`;
  return `<section class="calculator" id="calculator" aria-label="Calculator" hidden>
<div class="fields">
<div>${field('memory', 'Memory of your Mac, in GB', '<span id="hint-example">Example: 16 GB.</span> You find yours in the Apple menu under About This Mac. This page can’t read it.', ' value="16"')}
<fieldset class="picks"><legend class="unseen">Usual sizes</legend>${PICKS.map((gb) => `<label><input type="radio" name="usual" value="${gb}"${gb === 16 ? ' checked' : ''}><span>${gb}</span></label>`).join('')}</fieldset></div>
<div><label>Model<select name="model">${catalog.models.map((m) => `<option value="${m.id}" data-model="${escapeHtml(JSON.stringify(entry(m)))}">${escapeHtml(`${m.name}, ${m.format}, ${m.quantization.label}`)}</option>`).join('')}<option value="own">Another model: type its numbers</option></select></label></div>
<fieldset class="own" id="own" hidden><legend>Numbers of the model</legend>
<div>${field('files', 'Size of its files, in GB', 'As its page on Hugging Face shows it. If you don’t know it, leave it empty and use the next field.')}</div>
<div>${field('billions', 'Parameters, in billions', 'The number before the B in the name, such as 8 in “8B”.')}</div>
<details><summary>For the conversation</summary><p class="hint">These numbers stand in the file config.json of the model. Without them the memory for the conversation is not known.</p>
<div>${field('layers', 'Layers', 'num_hidden_layers')}</div><div>${field('kvHeads', 'Key-value heads', 'num_key_value_heads')}</div><div>${field('headSize', 'Head size', 'head_dim, or hidden_size divided by num_attention_heads')}</div></details>
<fieldset class="choices"><legend>Format</legend>${radio('format', 'MLX', 'MLX', true)}${radio('format', 'GGUF', 'GGUF')}</fieldset>
</fieldset>
<p class="hint">What you choose and type stays on this page. Nothing is sent or stored.</p>
</div>
<div class="outcome" id="outcome">
<div><p class="verdict"></p><p class="needed"></p><p class="reason"></p></div><p class="unseen" role="status"></p>
<div class="scale"><svg class="bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="all" height="8"/><rect class="weights" height="8"/><rect class="conversation" height="8"/><rect class="work" height="8"/><rect class="limit" width=".9" height="8"/></svg><svg class="scale-row" id="scale-limit" width="0" height="1.4rem" aria-hidden="true" focusable="false"><text x="100%" y="1rem" text-anchor="end"></text></svg><svg class="scale-row" id="scale-all" width="0" height="1.4rem" aria-hidden="true" focusable="false"><text x="100%" y="1rem" text-anchor="end"></text></svg></div>
<section class="change" id="change" aria-label="What would help" hidden><h2></h2><p></p><button type="button" class="button button-quiet"></button></section>
<table><caption>Estimated memory</caption><tbody>${part('weights', 'The model itself')}${part('conversation', 'The conversation')}${part('work', 'Working space')}${part('total', 'Together')}${part('limit', 'The app may use')}</tbody></table>
<ul class="notes"></ul>
<p class="links"><a href="${link('page:downloads')}">Get DENBOX AI</a> <a href="${link('page:start')}">How to set up a model</a> <a href="${link('page:models#compare-models')}">Compare the models</a></p>
</div>
<details class="more tune"><summary>Fine-tune <span class="fine" id="tuned"></span></summary><div class="fields">
<div>${field('ceiling', 'GPU memory limit, GB (optional)', 'Leave it empty if you haven’t set one.', '', 'Type digits only, for example 20, or leave it empty.')}</div>
<fieldset class="choices"><legend>Compression (quantization)</legend>${Object.keys(BITS).map((b) => radio('bits', b, b === '16' ? 'none (16-bit)' : `${b}-bit`, b === '4')).join('')}<p class="hint" id="hint-bits"></p></fieldset>
<div><label>Length of the conversation (context)<input type="range" name="context" min="0" max="${LENGTHS.length - 1}" step="1" value="${LENGTHS.indexOf(APP.context)}" aria-describedby="hint-context"></label><p class="hint" id="hint-context"></p></div>
</div></details></section>
<noscript><p class="note">The calculator needs JavaScript. The table below works without it.</p></noscript>`;
}

/** What fits, for a conversation as the app plans it and for a long one. From the same arithmetic as the calculator. */
export function usualCases(catalog, tag) {
  const from = (m, context) => {
    const e = (memory) => estimate({ model: m, memory, context });
    const { low, high } = e(16), smallest = MACS.find((g) => e(g).verdict === 'fits' && appAllows(m, g));
    return `${range(low, high)}<br>${high === null ? 'Not known which Mac is enough' : smallest ? `<span class="unseen">Smallest Mac: </span><strong>${smallest}\u00a0GB+</strong>` : 'More than any Mac has'}`;
  };
  const runs = catalog.models.filter((m) => m.denbox.state !== 'not-supported'), others = catalog.models.filter((m) => !runs.includes(m));
  const long = LENGTHS[4];
  return `<div class="table cases" role="region" aria-label="Table: usual cases" tabindex="0"><table><thead><tr><th scope="col">Model</th><th scope="col">Chat of ${grouped(APP.context)} tokens</th><th scope="col">Long chat, ${grouped(long)} tokens</th></tr></thead><tbody>${
    runs.map((m) => `<tr><th scope="row">${escapeHtml(m.name)}<br><span class="fine">${escapeHtml(`${m.format}, ${m.quantization.label}`)}</span></th><td>${from(m, APP.context)}</td><td>${from(m, long)}</td></tr>`).join('')}</tbody></table></div>
<p class="fine">Not in the table, because version ${escapeHtml(tag.slice(1))} can’t run ${others.length === 1 ? 'it' : 'them'}: ${others.map((m) => escapeHtml(`${m.name} (${m.format})`)).join(', ')}.</p>`;
}

/** The example on the page about GPU memory. Sample numbers, chosen for the page. The results come from the same arithmetic as the calculator. */
export const SAMPLE = { memory: 48, model: 'qwen3-30b-a3b-4bit', ceilings: [20, 24], lengths: [APP.context, LENGTHS[4]] };
const NAMES = { [SAMPLE.lengths[0]]: 'Shorter', [SAMPLE.lengths[1]]: 'Longer' };
/** What each conversation needs, from the lower to the upper end, with the limits as lines. The table below says the same. */
const MOST = 28;
const ranges = (rows) => {
  const x = (gb) => (gb / MOST * 100).toFixed(1);
  return `<div class="ranges" role="img" aria-label="${rows.map((r) => `${r.name}: ${range(r.low, r.high)}`).join('. ')}. Limits at ${SAMPLE.ceilings.join(' and ')} GB.">${rows.map((r) => `<p>${r.name}</p><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="all" width="100" height="8"/><rect class="value" width="${x(r.low)}" height="8"/><rect class="more-value" x="${x(r.low)}" width="${x(r.high - r.low)}" height="8"/>${SAMPLE.ceilings.map((c) => `<rect class="limit" x="${x(c)}" width=".6" height="8"/>`).join('')}</svg>`).join('')}<p class="fine">Dark: needed at least. Pale: up to what the app plans with. Lines: a limit of ${SAMPLE.ceilings.join(' and of ')} GB. The bars end at ${MOST} GB.</p></div>`;
};
const WORDS = { fits: 'Fits', tight: 'Tight', over: 'Doesn’t fit' };

export function ceilingExample(catalog) {
  const m = catalog.models.find((x) => x.id === SAMPLE.model), at = (context, ceiling) => estimate({ model: m, memory: SAMPLE.memory, ceiling, context });
  return `<figure class="sample"><figcaption><strong>Sample numbers.</strong> They were chosen for this page. Nothing was read from your Mac, and nothing here was measured.</figcaption>
<dl class="facts"><div><dt>Memory of the Mac</dt><dd>${SAMPLE.memory} GB</dd></div><div><dt>Model</dt><dd>${escapeHtml(`${m.name}, ${m.format}, ${m.quantization.label}`)}</dd></div><div><dt>GPU memory</dt><dd>${SAMPLE.ceilings.map((c) => `${c} GB`).join(' or ')}</dd></div></dl>
${ranges(SAMPLE.lengths.map((n) => ({ name: `${NAMES[n]}, ${grouped(n)} tokens`, ...at(n) })))}
<div class="table" role="region" aria-label="Table: example with sample numbers" tabindex="0"><table><thead><tr><th scope="col">Conversation</th><th scope="col">The model needs</th>${SAMPLE.ceilings.map((c) => `<th scope="col">Limit ${c} GB</th>`).join('')}</tr></thead><tbody>${
    SAMPLE.lengths.map((n) => { const { low, high } = at(n); return `<tr><th scope="row">${NAMES[n]}, ${grouped(n)} tokens</th><td>${range(low, high)}</td>${SAMPLE.ceilings.map((c) => `<td>${WORDS[at(n, c).verdict]}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></figure>`;
}
