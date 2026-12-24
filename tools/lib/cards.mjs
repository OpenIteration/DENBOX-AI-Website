// The list of models on the Models page, from data/models.json. Unknown things say so; nothing is left out.
import { APP, appAllows, appNeed, estimate } from '../../assets/fit.mjs';
import { day, escapeHtml } from './text.mjs';
import { UNKNOWN } from './models.mjs';

export const STATES = { tested: 'Tested', recommended: 'Suggested, not tested', unknown: 'Not known', 'not-supported': 'Doesn’t run' };
export const SIZES = { small: 'Up to 2 GB', medium: '2 to 10 GB', large: 'More than 10 GB', unknown: 'Not known' };
const WAYS = { tested: 'tested', declared: 'yes, not tested', unknown: 'not known' };
const LICENSES = { 'apache-2.0': 'Apache 2.0', mit: 'MIT', gemma: 'Gemma terms of Google', 'llama3.3': 'Llama 3.3 license of Meta', deepseek: 'DeepSeek license' };
const MACS = [8, 16, 18, 24, 32, 36, 48, 64, 96, 128];

export const sizeOf = (m) => m.downloadBytes === UNKNOWN ? 'unknown' : m.downloadBytes <= 2e9 ? 'small' : m.downloadBytes <= 1e10 ? 'medium' : 'large';

/** The words about memory: the app's own figure, and what is missing in it. For models the app suggests, its sentence already names the Mac. */
export function memory(m) {
  if (m.denbox.state === 'not-supported') return 'Not known. The app has no figure for a model it can’t run.';
  if (m.downloadBytes === UNKNOWN) return 'Not known. The size of its files is not stated.';
  const need = `about ${appNeed(m)} GB`, a = m.architecture;
  if ([a.layers, a.kvHeads].includes(UNKNOWN) || a.compressedCache) return `Not known, because the publisher leaves out details. The app then plans with ${need}.`;
  const smallest = MACS.find((gb) => appAllows(m, gb) && estimate({ model: m, memory: gb }).verdict === 'fits');
  return `${need[0].toUpperCase()}${need.slice(1)} in the app’s estimate. ${m.denbox.state !== 'unknown' ? '' : smallest ? `That needs a Mac with ${smallest} GB or more.` : `Too much for a Mac with ${MACS.at(-1)} GB.`}`.trim();
}

const reads = (m) => ['text', 'pictures', 'tools'].map((k) => {
  const v = m.capabilities[k], name = { text: 'Text', pictures: 'Pictures', tools: 'Tools' }[k];
  return `${name}: ${v === 'no' ? 'no' : WAYS[v]}`;
}).join('<br>');

export function modelCards(catalog, link, tag) {
  const card = (m) => {
    const id = `model-${m.id.replace(/\./g, '-')}`, runs = m.denbox.state !== 'not-supported';
    const uses = ['text', 'pictures'].filter((k) => !['no', UNKNOWN].includes(m.capabilities[k]));
    const words = [m.name, m.publisher, m.original, m.license, LICENSES[m.license] ?? '', m.format, m.quantization.label, m.architecture.type, m.architecture.experts > 0 ? 'mixture of experts' : ''].join(' ').toLowerCase();
    const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    const size = m.downloadBytes === UNKNOWN ? 'Not known' : `${(m.downloadBytes / 1e9).toFixed(1)} GB`;
    // "Just write" downloads only the models marked "first", and which of them depends on the Mac. Any model that runs is found in the app's catalogue, by the name of its repository.
    const first = m.denbox.first === true, guide = !runs ? 'page:help#the-model-is-not-offered-or-says-it-cant-be-used' : first ? 'page:start#just-write' : 'page:help#set-up-a-model';
    return `<article class="model" aria-labelledby="${id}" data-use="${uses.join(' ')}" data-format="${m.format}" data-size="${sizeOf(m)}" data-state="${m.denbox.state}" data-words="${escapeHtml(words)}">
<h3 id="${id}">${escapeHtml(m.name)} <span>${escapeHtml(m.quantization.label === UNKNOWN ? m.format : `${m.format}, ${m.quantization.label}`)}</span></h3>
<span class="state state-model-${m.denbox.state}">${STATES[m.denbox.state]}</span>
<p>${escapeHtml(m.denbox.text)}</p>
<dl class="facts">${fact('Can use', reads(m))}${fact('Download', size)}${fact('Memory', memory(m))}${fact('License', escapeHtml(m.license === UNKNOWN ? 'Not known' : LICENSES[m.license] ?? m.license))}${fact('Published by', escapeHtml(m.publisher === m.original.split('/')[0] ? m.publisher : `${m.publisher}, from ${m.original}`))}${runs ? fact('Search for', `<code>${escapeHtml(m.source.repo.split('/')[1])}</code>`) : ''}</dl>
<p class="links"><a href="${link(guide)}">${runs ? 'How to set it up' : 'Why it doesn’t run'}<span class="unseen">: ${escapeHtml(m.name)}, ${m.format}</span></a> <a href="${escapeHtml(link(m.source.url))}">Model page<span class="unseen"> of ${escapeHtml(m.name)}, ${m.format}, on Hugging Face</span></a></p>
</article>`;
  };
  const choice = (name, label, options) => `<label>${label}<select name="${name}"><option value="">Any</option>${Object.entries(options).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
  const present = (all, of) => Object.fromEntries(Object.entries(all).filter(([k]) => catalog.models.some((m) => of(m) === k)));
  return `<div class="filter" id="model-filter" role="search" aria-label="Models" hidden>
<label class="wide">Search<input type="search" name="search" autocomplete="off" spellcheck="false" placeholder="Name, publisher or license"></label>
${choice('use', 'Use', { text: 'Text', pictures: 'Text and pictures' })}${choice('format', 'Format', { MLX: 'MLX', GGUF: 'GGUF' })}${choice('size', 'Download size', present(SIZES, sizeOf))}${choice('state', 'In DENBOX AI', present(STATES, (m) => m.denbox.state))}
<div class="result"><p class="count"></p><p class="unseen" role="status"></p><button type="button" class="button button-quiet" hidden>Reset</button></div></div>
<div class="models">${catalog.models.map(card).join('\n')}</div>
<div class="empty" id="no-model" hidden><p><strong>No model in this list matches.</strong> Take away a filter, or start again.</p><button type="button" class="button button-quiet">Show all ${catalog.models.length} models</button></div>
<p class="fine">Read from the public model pages on ${day(catalog.version)}. The estimate is the one of app version ${escapeHtml(tag.slice(1))}.</p>`;
}
