// The places for film, sound, the 3D figure and screenshots. data/media.json fills them. An empty place leaves no trace on a page:
// no element, no script and no permission in the page's own rules.
import { finOf, read } from '../../assets/glb.mjs';
import { escapeHtml } from './text.mjs';

/** Which page a place is on. */
export const PLACES = { film: 'home', alive: 'robot', sound: 'robot', world: 'home', figure: 'tour', screenshots: { models: 'models', answer: 'tour', approval: 'tour' } };
export const EMPTY = { film: null, alive: null, sound: null, figure: null, screenshots: {} };

/** Bytes. The sounds of the living mascot are one file with all of them, and it is loaded only after a press. */
const HIS_SOUNDS = 125_000;
const LIMITS = { mp4: 15_000_000, webm: 15_000_000, m4a: 120_000, glb: 1_500_000, webp: 300_000, vtt: 40_000, md: 40_000 };
const HEAD = { mp4: (b) => b.toString('latin1', 4, 8) === 'ftyp', m4a: (b) => b.toString('latin1', 4, 8) === 'ftyp', webm: (b) => b.readUInt32BE(0) === 0x1a45dfa3, webp: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP', vtt: (b) => /^WEBVTT\r?\n/.test(b.toString('latin1', 0, 9)), md: () => true, glb: (b) => b.toString('latin1', 0, 4) === 'glTF' };
const kind = (name) => /\.([a-z0-9]+)$/.exec(name)?.[1];

const shots = (media) => Object.values(media.screenshots ?? {});
/** Files that are read. The transcript becomes part of the page and is not published as a file. */
export const readList = (media) => [...media.film ? [...media.film.video ?? [], media.film.poster, media.film.captions, media.film.transcript] : [], media.alive?.file, media.alive?.sounds, media.sound?.file, media.figure?.file, ...shots(media).flatMap((s) => [s.light, s.dark])].filter(Boolean);
export const mediaFiles = (media) => [...new Set(readList(media).filter((n) => !n.endsWith('.md')))].map((n) => `media/${n}`);
/** Scripts that a page needs because one of its places is filled. */
export const extraScripts = (media, id) => [media.alive && PLACES.alive === id && 'alive.mjs', media.film && PLACES.film === id && 'film.mjs', media.figure && PLACES.figure === id && 'figure.mjs'].filter(Boolean);
/** Their files, with the arithmetic that figure.mjs takes from glb.mjs, and with what alive.mjs loads later. */
export const scriptFiles = (media) => [...new Set([...media.film || media.alive || media.figure ? ['motion.mjs'] : [], ...media.alive ? ['alive.mjs', 'living.mjs', ...media.alive.scripts ?? [], 'model.mjs', ...media.alive.sounds ? ['sounds.mjs'] : []] : [], ...media.film ? ['film.mjs'] : [], ...media.figure ? ['figure.mjs', 'glb.mjs'] : []])];
export const allScripts = (site, media, page) => [page?.script, ...extraScripts(media, page?.id), page?.lamp && 'lamp.mjs'].filter(Boolean);
const plays = (media, id) => (media.film && PLACES.film === id) || (media.sound && PLACES.sound === id);
/** The page's own rules: what it may load. Every permission is there only if this page needs it. */
export const policy = (site, media, page) => `default-src 'none'; ${allScripts(site, media, page).length ? "script-src 'self'; " : ''}style-src 'self'; img-src 'self'; ${plays(media, page?.id) ? "media-src 'self'; " : ''}${(media.figure && PLACES.figure === page?.id) || (media.alive && [PLACES.alive, PLACES.world].includes(page?.id)) ? "connect-src 'self'; " : ''}base-uri 'none'; form-action 'none'`;

/** files: { name: Buffer }. An entry is complete or it is refused. */
export function judgeMedia(media, files, tag) {
  const bad = [], need = (ok, m) => { if (!ok) bad.push(m); }, text = (o, where, keys) => { for (const k of keys) need(typeof o[k] === 'string' && o[k].trim(), `${where}: ${k} is missing`); };
  const size = (o, where) => need(Number.isInteger(o.width) && Number.isInteger(o.height) && o.width > 0 && o.height > 0, `${where}: width and height are missing`);
  if (media.film) {
    const f = media.film; text(f, 'film', ['title', 'text', 'poster', 'captions', 'transcript']); size(f, 'film');
    need(Array.isArray(f.video) && f.video.some((v) => v.endsWith('.mp4')) && f.video.every((v) => /\.(?:mp4|webm)$/.test(v)), 'film: an MP4 file is needed, WebM can come with it');
    need(/\.vtt$/.test(f.captions ?? ''), 'film: captions must be a .vtt file'); need(/\.md$/.test(f.transcript ?? ''), 'film: the transcript must be a .md file'); need(f.seconds > 0, 'film: its length is missing'); need(typeof f.tone === 'boolean', 'film: say whether it has sound (tone)');
    need(f.version === tag, `film: shows ${f.version}, the website describes ${tag}`);
  }
  if (media.alive) {
    const a = media.alive, scripts = Array.isArray(a.scripts) ? a.scripts : []; text(a, 'alive', ['file']); need(/\.glb$/.test(a.file ?? ''), 'alive: must be a .glb file');
    need(scripts.includes('lines.mjs') && scripts.every((n) => /^[a-z]+\.mjs$/.test(n)), 'alive: its scripts are missing, or have a name of another kind'); need(a.sounds === undefined || /\.m4a$/.test(a.sounds), 'alive: its sounds must be an .m4a file');
  }
  if (media.sound) { text(media.sound, 'sound', ['file', 'describes']); need(/\.m4a$/.test(media.sound.file ?? ''), 'sound: must be an .m4a file'); }
  if (media.figure) {
    text(media.figure, 'figure', ['file']); need(/\.glb$/.test(media.figure.file ?? ''), 'figure: must be a .glb file');
    const b = files[media.figure.file];
    // The same reader as in the browser. What it refuses here would never be shown there.
    if (b) try { const m = read(new Uint8Array(b).buffer); for (const f of 'abc') need(m.nodes.some((_, i) => finOf(m, i) === 'abc'.indexOf(f)), `figure: no part with "fin-${f}" in its name`); } catch (e) { bad.push(`figure: ${e.message}`); }
  }
  for (const [id, s] of Object.entries(media.screenshots ?? {})) {
    need(id in PLACES.screenshots, `screenshot ${id}: there is no such place`); text(s, `screenshot ${id}`, ['light', 'alt', 'caption']); size(s, `screenshot ${id}`);
    need([s.light, s.dark].filter(Boolean).every((n) => n.endsWith('.webp')), `screenshot ${id}: must be WebP`); need(s.version === tag, `screenshot ${id}: shows ${s.version}, the website describes ${tag}`);
  }
  for (const n of readList(media)) {
    const b = files[n], k = kind(n);
    if (!/^[a-z0-9-]+\.[a-z0-9]+$/.test(n) || !LIMITS[k]) { bad.push(`${n}: name or kind of file`); continue; }
    if (!b) { bad.push(`${n}: the file is missing`); continue; }
    need(b.length > 12 && HEAD[k](b), `${n}: is not a .${k} file`); const most = n === media.alive?.sounds && n !== media.sound?.file ? HIS_SOUNDS : LIMITS[k]; need(b.length <= most, `${n}: ${Math.round(b.length / 1000)} kB, at most ${most / 1000}`);
    need(!/\/Users\/[A-Za-z]|\/home\/[a-z]|\/private\/(?:tmp|var)\/|<x:xmpmeta|Exif\0\0/.test(b.toString('latin1')), `${n}: carries notes about its origin`);
  }
  return bad;
}

const bytes = (n) => (n < 1e6 ? `${Math.ceil(n / 1000)} kB` : `${(n / 1e6).toFixed(1)} MB`);
const length = (s) => (s < 60 ? `${s} seconds` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')} minutes`);
/** The film with its poster, captions and transcript. Silent at first, never by itself, complete without a script. */
export function filmBlock({ media, base, files, render, words }) {
  const f = media.film, at = (n) => `${base}assets/media/${n}`, type = { mp4: 'video/mp4', webm: 'video/webm' };
  if (!f) return '';
  return `<section class="film">${render(`## ${f.title}\n\n${f.text}`)}
<video controls muted playsinline preload="none" width="${f.width}" height="${f.height}" poster="${at(f.poster)}" aria-label="${escapeHtml(f.title)}, ${length(f.seconds)}">${f.video.map((v) => `<source src="${at(v)}" type="${type[kind(v)]}">`).join('')}<track kind="captions" srclang="en" label="English" src="${at(f.captions)}" default></video>
<div class="film-more"><p>${length(f.seconds)[0].toUpperCase()}${length(f.seconds).slice(1)}, with captions.${f.tone ? ' It starts without sound.' : ' It has no sound.'}</p>${f.tone ? '<button type="button" class="button button-quiet film-sound" hidden>Turn sound on</button>' : ''}<button type="button" class="button button-quiet film-ask" hidden>Show the film (${bytes(files[f.video[0]].length)})</button></div>
<p class="film-lost" role="status"></p>
<details><summary>Read what happens in the film</summary><div>${words(files[f.transcript].toString('utf8'))}</div></details></section>`;
}
/** The mascot comes to life in the first picture. His drawing and his words wait behind it, unseen and empty. Both are only for the eye: the picture has its description. */
export const aliveParts = ({ media, base, name }) => (media.alive ? { wake: `<button type="button" class="button button-quiet" id="alive" hidden>Wake ${escapeHtml(name)}</button>`, more: '<button type="button" class="button button-quiet" id="talk" hidden>Stop talking</button>' + (media.alive.sounds ? '<button type="button" class="button button-quiet" id="sounds" hidden>Sounds on</button>' : ''),
  drawing: `<canvas class="alive" width="800" height="600" data-model="${base}assets/media/${media.alive.file}"${media.alive.sounds ? ` data-sounds="${base}assets/media/${media.alive.sounds}"` : ''} aria-hidden="true" hidden></canvas><p class="says" aria-hidden="true" hidden></p>` } : { wake: '', more: '', drawing: '' });
/** Off until somebody turns it on. Belongs to the button that lets the mascot unfold. */
export const soundCue = ({ media, base }) => (media.sound ? `<button type="button" class="button button-quiet" id="unfold-sound" hidden>Turn sound on</button><audio preload="none" src="${base}assets/media/${media.sound.file}"></audio>` : '');
export function screenshot(id, { media, base, page }) {
  if (PLACES.screenshots[id] !== page) throw new Error(`${page}: no place for a screenshot called "${id}"`);
  const s = media.screenshots?.[id]; if (!s) return '';
  const at = (n) => `${base}assets/media/${n}`;
  return `<figure class="shot"><picture>${s.dark ? `<source media="(prefers-color-scheme: dark)" srcset="${at(s.dark)}">` : ''}<img src="${at(s.light)}" width="${s.width}" height="${s.height}" alt="${escapeHtml(s.alt)}" loading="lazy"></picture><figcaption>${escapeHtml(s.caption)} <span class="fine">DENBOX AI ${escapeHtml(s.version.slice(1))}</span></figcaption></figure>`;
}
/** What belongs to the drawing at a chapter: a button beside it, and below it the stage for the 3D view. The button is there but not seen until the script knows that 3D works, so nothing shifts. The stage takes no room until it opens. */
export const figureParts = ({ media, base }, n) => (media.figure ? { slot: ` data-model="${base}assets/media/${media.figure.file}" data-fin="${n}"`, controls: '<div class="turn"><button type="button" class="button button-quiet waiting">Show in 3D</button></div>',
  view: '<div class="view" hidden><div><div class="look"></div><div class="knobs"><label>Fold and unfold <input type="range" min="0" max="100" value="100"></label><label>Turn <input type="range" min="-180" max="180" step="5" value="0"></label></div></div></div>' } : { slot: '', controls: '', view: '' });
/** What the page about the privacy of this website says about everything that moves. weight: bytes of the world on the home page, with his model. */
export function loads(media, name, weight) {
  const what = [media.film && 'a film', media.sound && 'a sound'].filter(Boolean), him = escapeHtml(name), list = (id, title, rows) => `<h3 id="${id}">${title}</h3><dl class="facts notes-list">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const world = media.alive && [['When it loads', `The home page draws a 3D world on your device. Its scripts and the 3D model of ${him}, the DENBOX robot, come from this website, about ${bytes(weight)}, and they load by themselves when you open the page. If your device asks for less motion or your browser asks for less data, they don’t load, and the page has still pictures instead.`],
    ['What it notices', `How far you scroll, where your pointer is, and at the end of the way the arrow keys and swipes. The picture is drawn on your device. No picture and no reading of your graphics chip goes anywhere.`],
    ['Its sound', 'It is off until you turn it on. Your browser makes it itself, so no sound file is loaded, and no microphone is used.'],
    ['What is kept', 'If you turn the sound on or off, your browser keeps that one word on your device, under the name denbox-sound, for your next visit. It is not sent to us. It goes when you delete the data of this website in your browser. “Still pictures only” adds ?still to the address of the page, so that a reload or a bookmark of that address stays still too.']];
  const his = media.alive && [['When it loads', `The same 3D model, and other scripts for it, come from this website too, and only after you press “Wake ${him}”. The button is not there if your device asks for less motion or your browser asks for less data.`],
    ['What he notices', 'He looks where your pointer is and notices clicks and key presses. He can tell the space bar, Return and Delete from other keys, but not which letter or digit it was. Nothing about that leaves your browser.'],
    ...media.alive.sounds ? [['His sounds', 'They are off, and they are loaded only when you turn them on.']] : [],
    ['What is kept', 'Nothing is stored on your device by this page. What you press for him lasts until you leave it.']];
  return `${world ? list('the-3d-world', 'The 3D world on the home page', world) + list('the-moving-robot', `${him} on his own page`, his) : ''}${media.figure ? `<p>The tour can show ${him} in 3D. The model for it comes from this website too, and only when you press the button for it.</p>` : ''}${media.film && media.sound ? '<p>The home page also has a film, and the page of the robot a sound. They come from this website too, and only when you press the button for them.</p>' : what.length ? `<p>${media.film ? 'The home page' : 'The page of the robot'} also has ${what[0]}. It comes from this website too, and only when you press the button for it.</p>` : ''}`;
}
