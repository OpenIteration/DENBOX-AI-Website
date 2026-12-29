// Lets words come out of a tumble of letters. The words themselves stay in the page, unseen for that moment, so a screen reader and a search find them as always.
const SIGNS = 'ABCDEFGHIKLMNOPRSTUVXYZ0123456789/*+-[]<>';
const running = new WeakMap();
/** element: something with plain words or links in it. Every glyph finds its form a little after the one before. */
export function scramble(element, { delay = 0, speed = 1 } = {}) {
  running.get(element)?.(); const real = element.textContent; if (!real.trim() || !element.animate) return;
  const over = document.createElement('span'); over.className = 'tumble'; over.setAttribute('aria-hidden', 'true'); element.classList.add('tumbling'); element.append(over);
  const letters = [...real], each = Math.min(26, 620 / letters.length) / speed, whole = letters.length * each + 380; let from = null, beat = -1, frame = 0;
  const end = () => { cancelAnimationFrame(frame); over.remove(); element.classList.remove('tumbling'); running.delete(element); };
  const step = (now) => {
    from ??= now + delay; const t = now - from, b = Math.floor(t / 45);
    if (t > whole) { end(); return; }
    if (b !== beat) { beat = b; over.textContent = letters.map((l, i) => { const own = t - i * each; return /\s/.test(l) || own > 330 ? l : own < 0 ? '\u00a0' : SIGNS[(i * 7 + b * 13 + (i ^ b)) % SIGNS.length]; }).join(''); }
    frame = requestAnimationFrame(step);
  };
  over.textContent = ''; running.set(element, end); frame = requestAnimationFrame(step);
}
