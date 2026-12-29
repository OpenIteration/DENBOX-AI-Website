// The opening of the home page: one 3D world with a few short texts on it. Here are only the words, the links and the still pictures.
// assets/world.mjs draws the world over them. Without it, or for people who want no motion, the pictures stand below each other and everything can be read.
import { escapeHtml } from './text.mjs';

/** The parts, in the order of the way, with the words for people who don't see the picture. */
const PARTS = {
  mountains: () => 'A round hut of rough ice blocks on a snowy crest. Cold white light falls out of its arched entrance. Peaks fade into the fog behind it.',
  chat: () => 'A large clear crystal with cloudy layers and cracks floats in gray space.',
  documents: () => 'A tall dark crystal with long bright streaks floats in gray space.',
  rings: () => 'Looking down through thick broken rings of pale stone. Their inner edges glow, and far below a bright cloud turns.',
  robot: (name) => `${name}, the DENBOX robot, stands on a round stage and waves. His head is a yellow box with three fins and one upright blue eye in a dark window. Below it he has a body with arms, hands, legs and feet.`,
};
const HIS = 'robot';
/** Where the center of the last part can lead. */
const DOORS = [['models', 'Models'], ['downloads', 'Downloads'], ['help', 'Help']];
const sign = (d, more = '') => `<svg viewBox="0 0 ${more || '24 24'}" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
const ARROW = { back: 'M56 9H2L13 2', on: 'M0 9H54L43 2' };

/** The file with the still picture of a part. Those that show the mascot have his word in front, like all his files. */
export const pictureOf = (id, cut) => (id === HIS ? `mascot-world-${cut}.webp` : `world-${id}-${cut}.webp`);

/** One part: its picture and its words. render turns the text into HTML. */
export function worldPart(id, { base, name, words, first, address }) {
  if (!Object.hasOwn(PARTS, id)) throw new Error(`unknown part of the world "${id}"`);
  const file = (cut) => `${base}assets/${pictureOf(id, cut)}`;
  const doors = id === HIS ? `<div class="doors" role="group" aria-label="Where to go next">
<button type="button" class="turn-back" aria-label="Previous" hidden>${sign(ARROW.back, '56 12')}</button><ul>${DOORS.map(([to, text]) => `<li><a href="${address(to)}">${text}</a></li>`).join('')}</ul><button type="button" class="turn-on" aria-label="Next" hidden>${sign(ARROW.on, '56 12')}</button></div>
<p class="his"><button type="button" id="wake" hidden>Wake ${escapeHtml(name)}</button><button type="button" id="spread" hidden>Watch ${escapeHtml(name)} unfold</button></p>` : '';
  return `<section class="part part-${id === HIS ? 'last' : id}" id="part-${id}"><picture><source media="(max-aspect-ratio: 4/5)" srcset="${file('tall')}" width="780" height="1200"><img src="${file('wide')}" alt="${escapeHtml(PARTS[id](name))}" width="1600" height="900"${first ? ' fetchpriority="high"' : ' loading="lazy"'}></picture>
<div class="part-words">${words}</div>${doors}</section>`;
}
/** The whole world. label: the state of the release, under the name. model: his 3D model. Without it nothing moves, and there is nothing to switch. */
export function world(parts, { base, model, label, address, below }) {
  return `<div class="world" id="world"${model ? ` data-model="${base}assets/media/${model}"` : ''}><div class="world-stage" id="world-stage">
<div class="world-release"><p class="slashed">${escapeHtml(label)}</p><p><a href="${address('downloads')}">Get DENBOX AI</a></p></div>
${parts}
${model ? `<div class="world-tools"><button type="button" id="world-sound" hidden>${sign('M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500ZM15.500 9v6M18.500 7v10')}<span>Sound: Off</span></button><button type="button" id="world-still" hidden>Still pictures only</button></div>` : ''}
<p class="world-down"><a href="${below}">Scroll, or read it in plain words</a></p>
</div></div>`;
}
