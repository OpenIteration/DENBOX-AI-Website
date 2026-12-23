// What everything that plays has in common. Every part joins here, so one pause stops them all. Today that is the film.
const still = matchMedia('(prefers-reduced-motion: reduce)'), little = matchMedia('(prefers-reduced-data: reduce)'), line = navigator.connection, parts = new Set();
let busy = false;

/** The simple view: still pictures and text. For people who asked their device for less motion or less data. */
export const simple = () => still.matches || little.matches || line?.saveData === true;

/** part: { pause, resume, change }. pause holds what is running, resume goes on with what was held, change is called when the simple view begins or ends. */
export function join(part) { parts.add(part); }
function all(what) {
  // A film that is paused says so itself. That must not start the round again.
  if (busy) return;
  busy = true;
  try { for (const p of parts) p[what]?.(); } finally { busy = false; }
}
export const pauseAll = () => all('pause');
export const resumeAll = () => all('resume');

// Behind another tab nothing is drawn and nothing is heard. It stays paused until somebody goes on.
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAll(); });
const changed = () => { if (simple()) pauseAll(); all('change'); };
for (const source of [still, little, line]) source?.addEventListener?.('change', changed);
