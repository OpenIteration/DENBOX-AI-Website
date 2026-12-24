import { alone, join, pauseAll, resumeAll, simple, whenAway } from './motion.mjs';
// The mascot hovers in the first picture of the home page. Only an extra: the still picture is complete without it.
// It starts when somebody presses the button, and never by itself. Then it repeats until somebody pauses it or it is out of sight.
const button = document.getElementById('hover'), scene = button.closest('.scene'), picture = scene.querySelector('picture'), video = scene.querySelector('video');
const dark = matchMedia('(prefers-color-scheme: dark)'), wide = matchMedia('(min-width: 40rem)'), files = [...video.children], label = button.textContent;
let state = ''; // '' is the still picture, then 'loading', 'moving' or 'held'

/** The still picture again. Without its files the player keeps nothing in memory and loads nothing further. */
function end(words = label) {
  if (!state) return;
  state = ''; video.pause(); video.hidden = true; video.replaceChildren(); video.load(); button.textContent = words; button.style.minWidth = '';
}
const lost = () => end('That didn’t load. Try again');
const go = () => { video.play().catch(() => { if (state && video.error) lost(); }); };
function start() {
  alone(part); state = 'loading';
  // The shorter words must not make the button smaller.
  button.style.minWidth = `${button.getBoundingClientRect().width}px`; button.textContent = 'Loading…';
  video.replaceChildren(...files.filter((f) => f.dataset.look === `${wide.matches ? 'large' : 'small'} ${dark.matches ? 'dark' : 'light'}`)); picture.append(video);
  // Until its first picture is there the player is empty, and the still picture is seen through it.
  video.muted = video.loop = video.disablePictureInPicture = true; video.hidden = false; video.load(); go();
}
const part = {
  pause() { if (state === 'loading') end(); if (state === 'moving') { state = 'held'; video.pause(); button.textContent = 'Continue'; } },
  resume() { if (state === 'held') go(); },
  leave() { end(); },
  change() { if (simple()) end(); button.hidden = simple(); },
};
button.addEventListener('click', () => { if (!state) start(); else if (state === 'loading') end(); else if (state === 'held') resumeAll(); else pauseAll(); });
video.addEventListener('playing', () => { if (state) { state = 'moving'; button.textContent = 'Pause'; } });
// The browser may stop it too, to save power for example. Then the button says so.
video.addEventListener('pause', () => { if (state === 'moving' && video.paused) part.pause(); });
video.addEventListener('error', () => { if (state) lost(); });
// Browsers try one file after the other and report each one. After the last one there is no loop.
for (const f of files) f.addEventListener('error', () => { if (state && f === video.lastElementChild) lost(); });
dark.addEventListener('change', () => end());
join(part); whenAway(picture, () => end()); part.change();
