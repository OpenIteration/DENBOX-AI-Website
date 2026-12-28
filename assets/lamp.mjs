import { join } from './motion.mjs';
// The 3D example. Until somebody presses the button the page has only a still picture; then the stage and the engine are loaded from this website.
const root = document.getElementById('lamp'), begin = document.getElementById('lamp-start'), size = document.getElementById('lamp-size'), says = document.getElementById('lamp-says'), panel = document.getElementById('lamp-panel'), bar = document.getElementById('lamp-bar'), changes = document.getElementById('lamp-changes'), place = document.getElementById('lamp-stage');
const words = begin.textContent;
let stage = null, loading = false;

/** One short sentence at a time, also for screen readers. */
const say = (text) => { says.textContent = text; };
const offer = (on) => { begin.hidden = size.hidden = !on; begin.parentElement.classList.toggle('done', !on); };

const show = (on) => { panel.hidden = bar.hidden = changes.hidden = !on; };

async function go() {
  if (loading || stage) return;
  loading = true; begin.textContent = 'Loading…'; begin.setAttribute('aria-disabled', 'true'); say('Loading the 3D example.');
  try {
    const { start } = await import('./lampstage.mjs');
    stage = await start(root, { say, ended });
    offer(false); show(true); stage.focus();
    // On a phone the button can be the last thing in view. The picture comes to the top, so the first change is seen.
    const r = place.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) place.scrollIntoView({ block: 'start' });
  } catch (e) {
    console.warn(e); show(false); stage = null;
    say('The 3D example didn’t load. The picture and the words on this page work without it.');
  }
  loading = false; begin.textContent = stage ? words : 'Try again'; begin.removeAttribute('aria-disabled');
}
/** Back to the still picture. Everything the graphics chip held is given back. */
function ended() { stage = null; show(false); offer(true); say('3D closed. This is the still picture again.'); begin.focus(); }

begin.addEventListener('click', go);
join({ pause: () => stage?.pause(), change: () => stage?.change() });
offer(true);
