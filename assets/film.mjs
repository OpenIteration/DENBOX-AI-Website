import { join, pauseAll, resumeAll, simple } from './motion.mjs';
// The film on the home page. It plays with the browser's own controls and starts without sound.
// This adds a plain button for the sound, the text if the film does not load, and the simple view: the text first, the film only if somebody asks for it.
for (const part of document.querySelectorAll('.film')) {
  const video = part.querySelector('video'), bar = part.querySelector('.film-more'), [button, ask] = ['.film-sound', '.film-ask'].map((s) => part.querySelector(s)), status = part.querySelector('.film-lost'), more = part.querySelector('details');
  let gone = false, held = false, wanted = false;
  const view = () => {
    if (gone) return;
    const less = simple() && !wanted; video.hidden = less; ask.hidden = !less; if (button) button.hidden = less;
  };
  if (button) {
    const say = () => { button.textContent = video.muted || !video.volume ? 'Turn sound on' : 'Turn sound off'; };
    button.addEventListener('click', () => { video.muted = !video.muted; if (!video.muted && !video.volume) video.volume = 1; });
    video.addEventListener('volumechange', say); say();
  }
  ask.addEventListener('click', () => { wanted = true; view(); video.focus(); });
  // The film starts without sound, so its words are shown. Safari leaves them out otherwise. The controls can switch them off.
  video.addEventListener('play', () => { if (video.textTracks[0]) video.textTracks[0].mode = 'showing'; }, { once: true });
  // Its own controls pause and continue everything on the page, like the button at the picture of the mascot.
  video.addEventListener('pause', () => { if (!video.ended && !video.seeking && !held) { held = true; pauseAll(); } });
  video.addEventListener('play', () => { if (held) { held = false; resumeAll(); } });
  join({
    pause() { if (!video.paused) { held = true; video.pause(); } },
    resume() { if (held && !video.hidden) { held = false; video.play().catch(() => {}); } },
    change() { if (simple()) wanted = false; view(); },
  });
  const lost = () => {
    if (gone) return;
    gone = true;
    const here = part.contains(document.activeElement);
    // What the film shows stays on the page as text. Controls that do nothing go away.
    video.remove(); bar.remove();
    status.textContent = 'The film didn’t load. This is what it shows:'; status.tabIndex = -1;
    more.replaceWith(...[...more.children].slice(1));
    if (here) status.focus();
  };
  // Browsers try one file after the other and report each one. After the last one there is no film.
  [...video.querySelectorAll('source')].at(-1).addEventListener('error', lost);
  video.addEventListener('error', lost);
  view();
}
