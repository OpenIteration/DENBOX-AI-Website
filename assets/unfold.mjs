import { alone, asked, chosen, does, free, join, pauseAll, resumeAll, simple, stillOnly, whenAway } from './motion.mjs';
// Shows on the home page how the mascot folds up and unfolds. Only an extra: the still picture is complete without it.
// The pictures are loaded when the button is pressed. Nothing moves on its own, and it ends on the still picture.
// If there is a sound, it is off until somebody turns it on. The choice is not stored.
const button = document.getElementById('unfold'), scene = button.closest('.scene'), picture = scene.querySelector('picture');
const dark = matchMedia('(prefers-color-scheme: dark)'), wide = matchMedia('(min-width: 40rem)');
const FRAMES = 36, ROW = 6, FOLD = 520, HOLD = 350, UNFOLD = 900, WHOLE = FOLD + HOLD + UNFOLD; // milliseconds
const VIEW = [800, 600], CUT = [72, 40, 704, 560]; // where the part in the sheet belongs in the whole picture
const stills = document.getElementById('stills');
const label = button.textContent, sheets = new Map(), switcher = document.getElementById('unfold-sound'), sound = scene.querySelector('audio');
let loud = false, silent = !switcher, loading = false, wanted = false;
let run = null; // { image, canvas, pen, ground, at, last, frame, held } while it plays or is paused

async function sheet() {
  const name = `${button.dataset.frames}${dark.matches ? 'dark' : 'light'}-${wide.matches ? 'large' : 'small'}.webp`;
  if (!sheets.has(name)) { const image = new Image(); image.src = name; await image.decode(); sheets.set(name, image); }
  return sheets.get(name);
}
/** Which picture belongs to this moment: from unfolded to folded, a short rest, and back. */
function frame(t) {
  const part = t < FOLD ? 1 - t / FOLD : t < FOLD + HOLD ? 0 : (t - FOLD - HOLD) / UNFOLD;
  return Math.round(Math.min(1, Math.max(0, part)) * (FRAMES - 1));
}
function step(now) {
  if (!run || run.held) return;
  run.at += now - (run.last ?? now); run.last = now;
  if (run.at >= WHOLE) { finish(); return; }
  const { image, canvas, pen } = run, w = image.naturalWidth / ROW, h = image.naturalHeight / (FRAMES / ROW), n = frame(run.at);
  if (n !== run.frame) { run.frame = n; pen.fillStyle = run.ground; pen.fillRect(0, 0, ...VIEW); pen.drawImage(image, (n % ROW) * w, Math.floor(n / ROW) * h, w, h, ...CUT); }
  if (!canvas.isConnected) picture.append(canvas);
  requestAnimationFrame(step);
}
function go() {
  // The shorter words must not make the button smaller while he moves.
  button.style.minWidth ||= `${button.getBoundingClientRect().width}px`;
  run.held = false; run.last = undefined; button.textContent = 'Pause';
  if (loud) { sound.currentTime = run.at / 1000; sound.play().catch(() => {}); }
  requestAnimationFrame(step);
}
function finish(words = label) { run?.canvas.remove(); run = null; button.textContent = words; button.style.minWidth = ''; free(part); }
async function press() {
  if (run) { if (run.held) resumeAll(); else pauseAll(); return; }
  // The living mascot does it himself. The sound belongs to the pictures here.
  if (loading || (!loud && does('unfold'))) return;
  loading = wanted = true; alone(part);
  // On a slow line this takes seconds. The shorter word must not make the button smaller.
  button.style.minWidth ||= `${button.getBoundingClientRect().width}px`; button.textContent = 'Loading…';
  try {
    const image = await sheet(), canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = VIEW; canvas.setAttribute('aria-hidden', 'true');
    // While the pictures were loading, somebody may have left the tab, asked for the simple view or started something else.
    if (wanted && !simple() && !document.hidden) { run = { image, canvas, pen: canvas.getContext('2d'), ground: getComputedStyle(scene).backgroundColor, at: 0, frame: -1 }; go(); } else finish();
  } catch { finish('That didn’t load. Try again'); }
  loading = false;
}
function turn(on) {
  loud = on; switcher.textContent = on ? 'Turn sound off' : 'Turn sound on';
  if (on) sound.load(); else sound.pause();
}
const offer = () => {
  button.hidden = simple(); if (switcher) switcher.hidden = simple() || silent;
  // Where the device already asks for still pictures, there is nothing to switch off. Its room stays, so nothing moves.
  if (stills) { stills.classList.toggle('waiting', asked()); stills.textContent = chosen() ? 'Allow movement' : 'Still pictures only'; }
};
const stop = () => { sound?.pause(); if (run) finish(); };

switcher?.addEventListener('click', () => turn(!loud));
// A sound that does not load takes its switch with it. The motion works without it.
sound?.addEventListener('error', () => { if (document.activeElement === switcher) button.focus(); turn(false); silent = true; offer(); });
button.addEventListener('click', press);
stills?.addEventListener('click', () => stillOnly(!chosen()));
const part = {
  pause() { sound?.pause(); if (run && !run.held) { run.held = true; button.textContent = 'Continue'; } },
  resume() { if (run?.held) go(); },
  change() { if (simple()) stop(); offer(); },
  leave() { wanted = false; stop(); },
};
join(part);
whenAway(scene, stop);
offer();
