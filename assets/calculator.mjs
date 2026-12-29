import { APP, BITS, LEAST_REST, LENGTHS, amount, capacity, change, compressed, estimate, most, ownModel } from './fit.mjs';
// The calculator on the page "Will it run?". It reads the fields, asks fit.mjs and writes the result.
// It sends nothing, stores nothing and loads nothing but that file. Without it the page shows a table of usual cases.
const box = document.getElementById('calculator'), outcome = document.getElementById('outcome'), own = document.getElementById('own');
const field = (name) => box.querySelector(`[name="${name}"]`), chosen = (name) => box.querySelector(`[name="${name}"]:checked`).value;
const say = (selector, text) => { const e = box.querySelector(selector); if (e.textContent !== text) e.textContent = text; };
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const range = (low, high) => high !== null && low.toFixed(1) === high.toFixed(1) ? `${low.toFixed(1)} GB` : high === null ? `${low.toFixed(1)} GB or more` : `${low.toFixed(1)} to ${high.toFixed(1)} GB`;
const models = new Map([...field('model').options].filter((o) => o.dataset.model).map((o) => [o.value, JSON.parse(o.dataset.model)]));
const MISSING = { weights: 'the size of its files', layers: 'the number of layers', kvHeads: 'the number of key-value heads', headSize: 'the size of a head', compressedCache: 'how it compresses the conversation' };
const VERDICT = { fits: 'Fits', tight: 'Tight', over: 'Doesn’t fit', unknown: 'Not known', stopped: 'Doesn’t run in the app' };

/** A typed number, or null if the field is empty. Marks what cannot be read. */
function typed(name) {
  // Many people type the unit too. It is GB in these three fields anyway.
  const text = field(name).value, a = amount(['memory', 'ceiling', 'files'].includes(name) ? text.replace(/\s*gb\s*$/i, '') : text), wrong = a.state === 'invalid';
  if (wrong) field(name).setAttribute('aria-invalid', 'true'); else field(name).removeAttribute('aria-invalid');
  document.getElementById(`wrong-${name}`).hidden = !wrong; field(name).setAttribute('aria-describedby', `${wrong ? `wrong-${name} ` : ''}hint-${name}`);
  return { value: a.value, wrong };
}

function read() {
  const mine = field('model').value === 'own', bits = Number(chosen('bits')), memory = typed('memory'), ceiling = typed('ceiling');
  const numbers = Object.fromEntries(['files', 'billions', 'layers', 'kvHeads', 'headSize'].map((n) => [n, typed(n)]));
  const wrong = memory.wrong || ceiling.wrong || (mine && Object.values(numbers).some((n) => n.wrong));
  const model = mine ? ownModel({ ...Object.fromEntries(Object.entries(numbers).map(([k, n]) => [k, n.value])), bits, format: chosen('format') }) : compressed(models.get(field('model').value), bits);
  return { mine, bits, wrong, model, memory: memory.value, ceiling: ceiling.value, context: LENGTHS[Number(field('context').value)] };
}

const usual = [...box.querySelectorAll('[name="usual"]')]; let touched = false;
const gigabytes = (n) => `${n.toFixed(1)} GB`;
/** What the field for a GPU memory limit means now. Empty is not zero, and a limit that is not the lower number changes nothing. */
function about(memory, ceiling) {
  if (ceiling === null) return memory === null ? 'Leave it empty if you haven’t set one.' : 'Leave it empty if you haven’t set one. Then the page counts 80% of your memory.';
  if (ceiling === 0) return 'You typed 0: no memory for the model at all. If you haven’t set a limit, leave the field empty.';
  const { notes } = capacity(memory, ceiling);
  if (notes.includes('ceiling-above-memory')) return 'That is more than your Mac has, so it changes nothing.';
  if (notes.includes('ceiling-without-effect')) return 'That is not lower than 80% of your memory, so it changes nothing here. The app, connected to PerfLimiter, can count it differently.';
  return memory === null ? 'Type the memory of your Mac too.' : 'Your limit counts, because it is lower than 80% of your memory.';
}

function reason({ mine, model, memory, ceiling }, e) {
  if (model.denbox.state === 'not-supported') return model.denbox.text;
  if (memory === null) return 'Type how much memory your Mac has.';
  const limited = e.basis === 'ceiling';
  if (limited && ceiling === 0) return 'With a limit of 0 GB no model has room.';
  if (e.verdict === 'fits') return e.app ? 'By this estimate there is room for the model, macOS and your other apps.' : `With a conversation this short there is room. But the app always plans for ${grouped(APP.context)} tokens, and then it is too much. So it doesn’t offer this model.`;
  if (e.verdict === 'tight' && e.high <= e.limit) return `The app asks for about ${e.high.toFixed(1)} GB of free memory before an answer. That leaves only ${e.rest.toFixed(1)} GB for macOS and everything else, which may not be enough.`;
  if (e.verdict === 'tight' && e.high > most(memory)) return 'It may need less than the higher number. But the app plans with that one, and then gives no answer.';
  if (e.verdict === 'tight') return limited ? `It may need more than your limit of ${gigabytes(e.limit)}. The lower number stays within it, the higher one doesn’t.` : 'It might run if little else is on. The app plans more carefully.';
  if (e.verdict === 'over') return limited ? `The model needs more than your limit of ${gigabytes(e.limit)}.` : 'The model needs more memory than the app may use on this Mac.';
  if (mine) return `Still missing: ${e.missing.map((k) => MISSING[k]).join(', ')}.`;
  return e.missing.length ? `Nobody can say. We don’t know ${e.missing.map((k) => MISSING[k]).join(', ')}.` : 'Nobody can say.';
}

function notes({ mine, model, memory }, e) {
  const list = [];
  if (model.denbox.state === 'not-supported') return ['The numbers in the table only say how much memory such a model takes elsewhere, roughly.'];
  // What the person has not typed is not missing in the app, which reads the files of the model.
  const guess = e.high === null && !mine; if (guess) list.push(`When details are missing, the app plans with at least ${APP.unknown} GB.`);
  if (e.basis === 'ceiling') list.push('The app knows your limit only if you connect PerfLimiter in it. Without that it plans with 80% of your memory.');
  // The app decides about a download without your limit, so here its own share of the memory counts.
  if (memory !== null && e.app !== null && e.verdict !== 'fits' && !(mine && e.high === null)) list.push(!e.app ? 'The app doesn’t offer the model for download on this Mac.' : e.high === null || e.high <= memory * APP.share ? `The app does offer the model on this Mac. That doesn’t mean that you get answers${e.high === null ? '.' : `: it gives none while less than about ${e.high.toFixed(1)} GB is free.`}${memory <= 8 ? ' With 8 GB or less, don’t count on them.' : ''}` : 'The app may still offer the model, because it plans with a shorter conversation.');
  if (model.calculated && e.high !== null) list.push('The size with this compression is calculated. We don’t know whether somebody published such a version.');
  if (mine) list.push('Whether the app can run this kind of model is not known here. The app checks that before it downloads anything.');
  if (e.shortened) list.push(`This model can’t look back further than ${grouped(e.context)} tokens, so we count only those.`);
  if (mine && e.high !== null) list.push('For the conversation the app counts only half of the higher number if the file config.json of the model names bfloat16 or float16.');
  if (e.pictures) list.push('One picture is counted, in the working space. Each further picture in a message needs as much again.');
  if (model.format === 'GGUF') list.push(`For a GGUF model the app sets aside the space for the whole conversation at once: ${grouped(APP.ggufContext)} tokens, unless you choose less or less memory is free.`);
  if (mine && model.format === 'GGUF' && model.quantization.bits !== 'unknown') list.push('GGUF files are often a little larger than calculated here. If you know the size of the file, type it.');
  if (mine) list.push('Can the model read pictures? Then the app adds more. That is not counted here.');
  return list;
}

/** One change that makes the model fit, and what it costs. A shorter conversation comes first, because the model stays the same. */
let offered = null;
function suggest({ mine, wrong, model, memory, ceiling, context }, e) {
  const part = document.getElementById('change'), stuck = !wrong && memory !== null && ['tight', 'over'].includes(e.verdict) && model.denbox.state !== 'not-supported';
  offered = stuck ? change({ model, memory, ceiling, context, others: [...models.values()] }) : null; part.hidden = !stuck;
  if (!stuck) return;
  const press = part.querySelector('button'), words = (n) => grouped(Math.round(n * 0.75 / 500) * 500); press.hidden = !offered;
  let title = 'No model in our list leaves enough room', cost = `Even the smallest model that the app suggests leaves less than ${LEAST_REST} GB for macOS and your other apps on this Mac. Nobody has tried a Mac this small.`, label = '';
  // Without the limit something would work. Then the limit is in the way, not the Mac.
  if (!offered && e.basis === 'ceiling' && (estimate({ model, memory, context }).verdict === 'fits' || change({ model, memory, context, others: [...models.values()] }))) {
    title = 'Your limit is in the way'; cost = `We found no change that stays within ${gigabytes(e.limit)} and still leaves enough for your other apps. A higher limit would help. If you haven’t set one, leave that field empty.`;
  }
  if (offered) {
    const then = offered.kind === 'context' ? { model, context: offered.context } : offered.kind === 'bits' ? { model: mine ? model.with(offered.bits) : compressed(models.get(field('model').value), offered.bits), context } : { model: offered.model, context };
    const total = `It then needs ${range(estimate({ ...then, memory }).low, estimate({ ...then, memory }).high)}.`;
    if (offered.kind === 'context') { title = `A shorter conversation: ${grouped(offered.context)} tokens`; label = 'Use this length'; cost = `${total} What it costs: the model looks back over roughly ${words(offered.context)} words instead of ${words(e.context)}. You split long texts or begin a new chat sooner.`; }
    if (offered.kind === 'bits') { title = `The same model with stronger compression: ${offered.bits}-bit`; label = `Use ${offered.bits}-bit`; cost = `${total} What it costs: answers get less precise, with 3-bit clearly so. The size is calculated, and you have to find out whether somebody published this version.`; }
    if (offered.kind === 'model') { title = `A smaller model: ${offered.model.name}`; label = `Use ${offered.model.name}`; cost = `${total} What it costs: smaller models know less and make more mistakes.${model.capabilities.pictures !== 'no' && offered.model.capabilities.pictures === 'no' ? ' This one can’t read pictures.' : ''}`; }
  }
  say('#change h2', title); say('#change p', cost); say('#change button', label);
}

function draw(e, memory) {
  const parts = Object.fromEntries(e.parts.map((p) => [p.id, p]));
  for (const [id, p] of Object.entries(parts)) say(`#part-${id} td`, id !== 'work' && p.high === null ? (p.low ? range(p.low, null) : 'Not known') : range(p.low, p.high));
  say('#part-total td', range(e.low, e.high));
  say('#part-limit td', e.limit === null ? 'Not known' : e.basis === 'ceiling' ? `${gigabytes(e.limit)}, your limit` : `${gigabytes(e.limit)}, which is 80% of ${memory} GB`);
  const widths = e.parts.map((p) => p.high ?? p.low), all = Math.max(memory ?? 0, widths.reduce((a, b) => a + b, 0), 1), set = (name, k, v) => box.querySelector(`.bar .${name}`).setAttribute(k, v.toFixed(2));
  let x = 0;
  e.parts.forEach((p, i) => { const w = widths[i] / all * 100; set(p.id, 'x', x); set(p.id, 'width', w); x += w; });
  // The numbers below the bar stand where they are on it.
  const limit = document.getElementById('scale-limit'), end = document.getElementById('scale-all'), place = (s, gb, text) => { s.firstElementChild.textContent = gb ? text : ''; const at = (gb ?? 0) / all * 100; s.setAttribute('width', `${at}%`); s.firstElementChild.setAttribute('text-anchor', at < 40 ? 'start' : 'end'); };
  place(limit, e.limit, `limit ${gigabytes(e.limit ?? 0)}`); place(end, memory, `${memory} GB`);
  set('all', 'width', (memory ?? 0) / all * 100); set('limit', 'x', e.limit === null ? -1 : Math.min(99.1, e.limit / all * 100));
}

function show() {
  const now = read(), { mine, model, memory, ceiling, context, bits } = now;
  own.hidden = !mine; for (const r of usual) r.checked = Number(r.value) === memory;
  document.getElementById('hint-example').hidden = touched || memory !== 16;
  say('#tuned', `${ceiling === null ? 'No GPU limit' : `GPU limit ${ceiling} GB`}, ${bits === 16 ? 'no compression' : `${bits}-bit`}, ${grouped(context)} tokens`);
  const words = `${grouped(context)} tokens, roughly ${grouped(Math.round(context * 0.75 / 500) * 500)} English words${context === APP.context ? '. The app plans with this' : ''}`;
  say('#hint-context', `${words}.`); field('context').setAttribute('aria-valuetext', words);
  say('#hint-ceiling', about(memory, ceiling));
  const listed = models.get(field('model').value);
  say('#hint-bits', mine ? (field('files').value.trim() ? 'Doesn’t matter here, because you typed the size of the files.' : 'Fewer bits need less memory and make answers less precise.') : bits === listed.quantization.bits ? 'This is the version in our list.' : `The version in our list has ${listed.quantization.bits}-bit.`);
  if (now.wrong) {
    outcome.dataset.verdict = 'unknown'; say('.verdict', 'Not readable'); say('.needed', ''); say('.reason', 'One of the fields has something other than a number. Please type digits only, for example 16.');
    for (const td of box.querySelectorAll('td')) td.textContent = '–';
    box.querySelector('.notes').replaceChildren(); box.querySelector('.bar').classList.add('none'); suggest(now, null); return;
  }
  const e = estimate({ model, memory, ceiling, context }), stopped = model.denbox.state === 'not-supported';
  outcome.dataset.verdict = stopped ? 'over' : e.verdict;
  say('.verdict', VERDICT[stopped ? 'stopped' : memory === null ? 'unknown' : e.verdict]); say('.needed', e.low ? `${range(e.low, e.high)} needed` : ''); say('.reason', reason(now, e));
  box.querySelector('.bar').classList.remove('none'); draw(e, memory);
  suggest(now, e);
  box.querySelector('.notes').replaceChildren(...notes(now, e).map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
}

// Another model of the list starts with the compression it was published with.
field('model').addEventListener('change', () => {
  const m = models.get(field('model').value);
  if (m && BITS[m.quantization.bits]) box.querySelector(`[name="bits"][value="${m.quantization.bits}"]`).checked = true;
  show();
});
// The button puts the change into the fields. It disappears then, so the focus moves to the field that changed.
document.querySelector('#change button').addEventListener('click', () => {
  const { kind } = offered;
  if (kind === 'context') field('context').value = LENGTHS.indexOf(offered.context);
  if (kind === 'model') field('model').value = [...models].find(([, m]) => m === offered.model)[0];
  if (kind !== 'context') box.querySelector(`[name="bits"][value="${kind === 'bits' ? offered.bits : offered.model.quantization.bits}"]`).checked = true;
  show();
  const changed = kind === 'bits' ? box.querySelector('[name="bits"]:checked') : field(kind); changed.focus();
  // The field may be folded away. Then the line that names its new value takes the focus.
  if (document.activeElement !== changed) box.querySelector('.tune summary').focus();
  announce();
});
box.addEventListener('input', (event) => { if (event.target.name === 'usual') field('memory').value = event.target.value; if (['memory', 'usual'].includes(event.target.name)) touched = true; if (event.target.name !== 'model') show(); announce(); });
// Screen readers hear the result in one go when somebody has stopped typing, not every step on the way.
let waiting;
function announce() {
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    const sum = box.querySelector('#part-total td').textContent, words = (s) => box.querySelector(s).textContent;
    say('[role="status"]', `${words('.verdict')}. ${/\d/.test(sum) ? `Needs ${sum}. ` : ''}${words('.reason')}${document.getElementById('change').hidden ? '' : ' A suggestion follows.'}`);
  }, 600);
}
addEventListener('pageshow', show);
box.hidden = false;
show();
