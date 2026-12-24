import { createDenbo } from './denbo.mjs';
import { lines } from './lines.mjs';
// Ties the living mascot to this page: the camera of the still picture, the size of the drawing, the pointer and the keys. alive.mjs loads this file when he may start.
// The camera is the one of the rendered picture (90 mm, 31.8 degrees from the side, 17 degrees from above). test/alive.mjs lays the two over each other.
const CAMERA = { high: 16.94, mid: 2.94, side: 0.38, far: 56, down: 0.297 }, STILL = -31.8, WIDEST = 1600;

export function live(canvas, bytes, options) {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  // The drawing always has the shape of the still picture, 4 to 3. The style sheet cuts both in the same way.
  const whole = (b) => Math.max(b.width / 4, b.height / 3);
  const size = () => { const w = Math.min(WIDEST, Math.ceil(whole(canvas.getBoundingClientRect()) * Math.min(devicePixelRatio, 2)) * 4); if (w && w !== canvas.width) { canvas.width = w; canvas.height = w * 3 / 4; return true; } return false; };
  // If his drawing is lost, nothing on the page may go on calling him.
  const over = new AbortController(), { signal } = over;
  const him = createDenbo(canvas, bytes, { place: 'website', lines, lively: 1, night: dark.matches, camera: CAMERA, still: STILL, ...options, onLost: (wrong) => { over.abort(); options.onLost(wrong); } }); if (!him) return null;
  // Called at once when he is shown, and again whenever the page changes its size.
  const sized = new ResizeObserver(() => { if (size()) him.frame(0); }); sized.observe(canvas); signal.addEventListener('abort', () => sized.disconnect());
  dark.addEventListener('change', () => { him.set({ night: dark.matches }); if (!him.running()) him.frame(0); }, { signal });

  /** Where something happens, from 0 to 1 in the whole drawing, also where the page cuts it off or beside it. 0.48 is object-position in site.css. */
  const at = (e) => { const b = canvas.getBoundingClientRect(), s = whole(b); return [(e.clientX - b.left - (b.width - s * 4) * 0.48) / (s * 4), (e.clientY - b.top - (b.height - s * 3) / 2) / (s * 3)]; };
  const on = (name, does) => addEventListener(name, (e) => { if (him.running()) does(e); }, { passive: true, signal });
  let last = null, y = scrollY, down = false, hand = false, where = null;
  // Many moves come between two pictures. Only the last one counts.
  on('pointermove', (e) => { where = e; if (!last) requestAnimationFrame(() => { const m = last; last = null; if (m) him.pointer(...at(m), m.timeStamp); }); last = e; });
  on('pointerdown', (e) => { if (e.button || !e.isPrimary) return; const p = at(e); where = e; hand = e.target === canvas && Boolean(him.press(...p)); if (hand) { down = true; him.pointer(...p, e.timeStamp); } else him.elsewhere(...p); });
  for (const name of ['pointerup', 'pointercancel']) on(name, (e) => { if (down) { down = false; him.release(); } if (e.pointerType === 'touch') { last = null; him.leave(); } });
  document.documentElement.addEventListener('pointerleave', () => { last = null; if (!down) him.leave(); }, { signal });
  on('scroll', () => { him.scroll(scrollY - y); y = scrollY; });
  // He learns the kind of the key and never which letter or digit it was: a letter or the like, the space bar, delete or return. Keys that move around on the page are none of his business.
  // The space bar scrolls the page as always, and he hops. Only after a click on him, with the pointer still there, it is for him alone.
  addEventListener('keydown', (e) => {
    if (!him.running() || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('button, a, summary, input, select, textarea, video')) return;
    if (e.key === ' ') { if (hand && where?.pointerType === 'mouse' && him.touches(...at(where))) e.preventDefault(); if (!e.repeat) him.key('space', false); return; }
    const kind = e.key === 'Backspace' || e.key === 'Delete' ? 'delete' : e.key === 'Enter' ? 'return' : e.key.length === 1 ? 'key' : '';
    if (kind) him.key(kind, true);
  }, { signal });
  return him;
}
