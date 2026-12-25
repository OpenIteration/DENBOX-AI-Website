// What movement, sound, film and the 3D figure have in common. Every part joins here, so one pause stops them all.
const still = matchMedia('(prefers-reduced-motion: reduce)'), little = matchMedia('(prefers-reduced-data: reduce)'), line = navigator.connection, parts = new Set();
let busy = false;

// "Still pictures only", for people whose browser can't say that they want to save data. Nothing is stored: the choice is in the address
// of the page, so a reload or a bookmark keeps it, and then nothing that moves is loaded in the first place.
let byHand = new URL(document.URL).searchParams.has('still');
/** Whether the device or the browser asks for less motion or less data. */
export const asked = () => still.matches || little.matches || line?.saveData === true;
/** Whether the person pressed the button for still pictures, on this page or in its address. */
export const chosen = () => byHand;
/** The simple view: still pictures and text. For people who asked their device for less motion or less data, or this page for it. */
export const simple = () => byHand || asked();
export function stillOnly(on) {
  byHand = on;
  const to = new URL(document.URL); to.search = on ? 'still' : ''; history.replaceState(history.state, '', to);
  changed();
}

/** part: { pause, resume, change, leave, back, unfold }. pause holds what is running, resume goes on with what was held, change is called when the simple view begins or ends, leave when another part wants the same picture, back when it is free again. */
export function join(part) { parts.add(part); }
function all(what) {
  // A film that is paused says so itself. That must not start the round again.
  if (busy) return;
  busy = true;
  try { for (const p of parts) p[what]?.(); } finally { busy = false; }
}
export const pauseAll = () => all('pause');
export const resumeAll = () => all('resume');

/** Only one part at a time moves in the picture of the mascot. Whoever starts there sends the others away, and calls them back at the end. */
export function alone(part) { for (const p of parts) if (p !== part) p.leave?.(); }
export function free(part) { for (const p of parts) if (p !== part) p.back?.(); }
/** Asks whether a part can do something itself, and lets it. */
export const does = (what) => [...parts].some((p) => p[what]?.());

/** Calls gone() when the element is scrolled out of sight. */
export function whenAway(element, gone) { new IntersectionObserver((seen) => { if (!seen.at(-1).isIntersecting) gone(); }).observe(element); }

// Behind another tab nothing is drawn and nothing is heard. It stays paused until somebody goes on.
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAll(); });
const changed = () => { if (simple()) pauseAll(); all('change'); };
for (const source of [still, little, line]) source?.addEventListener?.('change', changed);
