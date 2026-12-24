import { join, pauseAll, resumeAll, simple } from './motion.mjs';
// The mascot at the top of the home page comes to life. Only an extra: the still picture is complete without him.
// He is the one thing here that starts by itself: when the page is ready and at least half of him is in view.
// Not with Reduce Motion, not when data should be saved, not without WebGL 2, not on a weak device. Until then none of his files is loaded.
// His small sounds are off until somebody presses the button, and only then are they loaded.
// "Pause", "Stop talking" and "Sounds on" hold until the page is left. Nothing is stored.
let canvas = document.querySelector('canvas.alive');
const says = document.querySelector('.says'), hold = document.getElementById('alive'), talk = document.getElementById('talk'), hum = document.getElementById('sounds'), picture = hold.closest('.scene').querySelector('picture');
const FADE = 400; // milliseconds, the same as in site.css
const WATCH = 3000, LEAST = 45; // he draws 30 pictures a second. A device that cannot do half of it keeps the still picture
// Known at once, so on a weak device his buttons are never there and nothing moves when they go.
const weak = (navigator.deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4;
let him = null, loading = false, lost = weak; // he himself
let ready = false, near = false, wanted = true, away = false, loud = true; // why he moves or not
let moving = false, wait = 0, watch = 0, watched = false;
let bytes = null, drops = 0, resting = false; const told = new Set(); // what outlives a lost drawing: his model and what he has said
let noise = false, player = null, sounds = null; // his sounds

const may = () => ready && near && wanted && !away && !lost && !resting && !simple() && !document.hidden;
function able() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext(); return Boolean(gl);
}
/** Everything that changes comes here. It compares what should be with what is. */
function settle() {
  if (may() && !him) load(); else if (him && may() !== moving) { if (moving) rest(); else go(); }
  hold.hidden = talk.hidden = lost || simple(); hold.textContent = wanted ? 'Pause' : 'Continue'; talk.textContent = loud ? 'Stop talking' : 'Let him talk';
  if (hum) { hum.hidden = lost || simple(); hum.textContent = noise ? 'Sounds off' : 'Sounds on'; }
  if (simple() || lost) leave();
}
async function load() {
  if (loading) return;
  loading = true;
  try {
    if (!able()) throw new Error('no WebGL 2');
    const [{ live }, model] = await Promise.all([import('./living.mjs'), bytes ?? fetch(canvas.dataset.model, { credentials: 'omit', redirect: 'error' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })]);
    bytes = model; picture.append(canvas, says);
    him = live(canvas, bytes, { talk: loud, told, onLine: speak, onLost: (wrong) => (wrong ? gone() : dropped()), onAct: (name, speed, asked) => { if (asked) play(name, speed); }, onEvent: (name) => play(name) }); if (!him) throw new Error('no WebGL 2');
  } catch { gone(); }
  loading = false; settle();
}
/** The still picture stays, and his buttons go. Nobody asked for him, so nobody is told. */
function gone() {
  const had = [hold, talk, hum].includes(document.activeElement); lost = true; if (moving) quiet(); him = null; moving = false; clearTimeout(wait); clearTimeout(watch); settle();
  if (had) document.getElementById('unfold').focus();
}
/** The browser took his drawing away, as it may do behind another tab or when the graphics chip starts anew. The still picture is there at once. A moment later, when somebody looks, he comes back on a new canvas. Not for ever: a device that does it again and again keeps the still picture. */
function dropped() {
  if (moving) quiet();
  him = null; moving = false; clearTimeout(wait); clearTimeout(watch); leave();
  const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); canvas = fresh;
  if (++drops > 4) { gone(); return; }
  resting = true; setTimeout(() => { resting = false; settle(); }, 1000);
}
function go() {
  moving = true;
  if (!canvas.hidden) { begin(); return; }
  // His first picture is the still one. So he fades in without a jump, and moves when the fading is over.
  canvas.hidden = false; him.frame(0); canvas.getBoundingClientRect(); canvas.classList.add('here'); wait = setTimeout(begin, FADE);
}
let greeted = false;
function begin() {
  if (!him || !moving) return;
  him.start(); if (noise) player.resume(); if (!greeted) { greeted = true; him.hello(false); }
  if (watched) return;
  // Once, while he moves without a break: is this device quick enough for him?
  const from = him.pictures();
  watch = setTimeout(() => { watched = true; if (him.pictures() - from < LEAST) { him.stop(); gone(); } }, WATCH);
}
function rest() { moving = false; clearTimeout(wait); clearTimeout(watch); him.pause(); quiet(); }
function leave() { canvas.hidden = true; canvas.classList.remove('here'); speak(null); }
/** Seen, but not read out: a sentence that comes by itself would interrupt people who listen to the page. */
function speak(line) { says.hidden = !line || !loud; says.textContent = line?.text ?? ''; }

/** Only what a person caused makes a sound, and only while he moves. */
function play(name, speed) { if (noise && moving) sounds?.play(name, speed); }
function quiet() { sounds?.quiet(); player?.suspend(); }
async function listen() {
  noise = !noise; settle();
  if (!noise) { quiet(); return; }
  // A browser lets a page make sounds only from inside a press.
  player ??= new AudioContext(); player.resume();
  if (sounds) return;
  try {
    const [{ createSounds }, bytes] = await Promise.all([import('./sounds.mjs'), fetch(canvas.dataset.sounds, { credentials: 'omit', redirect: 'error' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })]);
    sounds ??= await createSounds(player, bytes); if (noise) sounds.play('boop');
  } catch { noise = false; settle(); }
}

hum?.addEventListener('click', listen);
hold.addEventListener('click', () => { if (wanted) pauseAll(); else { wanted = true; resumeAll(); settle(); } });
talk.addEventListener('click', () => { loud = !loud; him?.set({ talk: loud }); if (!loud) speak(null); settle(); });
join({
  // Behind another tab he only rests, and goes on when somebody comes back.
  pause() { if (!document.hidden && !simple()) { wanted = false; settle(); } },
  change: settle,
  leave() { away = true; settle(); leave(); },
  back() { away = false; settle(); },
  /** He does it himself while he is alive. Asked again while he is at it, he goes on: the pictures must not take over halfway through. */
  unfold() { if (!moving || !him.running()) return false; him.unfold(); return true; },
});
document.addEventListener('visibilitychange', settle);
// Back and forward in the history can bring back this page as it was left.
addEventListener('pageshow', settle);
new IntersectionObserver((all) => { const { isIntersecting, intersectionRatio } = all.at(-1); near = isIntersecting && (near || intersectionRatio >= 0.5); settle(); }, { threshold: [0, 0.5] }).observe(picture);
const calm = () => (window.requestIdleCallback ?? setTimeout)(() => { ready = true; settle(); });
if (document.readyState === 'complete') calm(); else addEventListener('load', calm, { once: true });
settle();
