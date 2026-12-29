// Runs inside a page: what somebody would see. For test/audit.mjs and test/layouts.mjs.
/** In the page: what has the focus, what it is called, and whether somebody can see it and its ring. */
export const LOOK = () => {
  const e = document.activeElement; if (!e || e === document.body || e === document.documentElement) return null;
  const color = (s) => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
  const light = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const ground = (n) => { for (; n; n = n.parentElement) { const c = color(getComputedStyle(n).backgroundColor); if (c[3] > 250) return c; } return [255, 255, 255, 255]; };
  const s = getComputedStyle(e), r = e.getBoundingClientRect(), all = [...e.getClientRects()], ring = parseFloat(s.outlineWidth) || 0, name = (e.getAttribute('aria-label') ?? [...e.labels ?? []].map((l) => l.textContent).join(' ')) || (e.getAttribute('aria-labelledby') ?? '').split(' ').map((i) => document.getElementById(i)?.textContent ?? '').join(' ').trim() || e.textContent.trim() || e.title;
  const seen = all.some((b) => [[b.x + b.width / 2, b.y + b.height / 2], [b.x + 3, b.y + 3], [b.right - 3, b.bottom - 3]].some(([x, y]) => { const t = document.elementFromPoint(x, y); return t && (e.contains(t) || t.contains(e) && t.closest('label, summary, pre') || t === e); }));
  // Cut off: a parent that hides what stands over its edge would hide the ring.
  let cut = ''; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p); if (/hidden|clip|auto|scroll/.test(o.overflowX + o.overflowY)) { const b = p.getBoundingClientRect(), far = ring + (parseFloat(s.outlineOffset) || 0); if (r.left - far < b.left - 0.5 || r.right + far > b.right + 0.5 || r.top - far < b.top - 0.5 || r.bottom + far > b.bottom + 0.5) cut = `${p.tagName}.${p.className}`; } }
  // A plain band of one colour directly inside the ring is what the ring stands against: opaque, no blur, not moved, and wide enough to touch the ring.
  const band = /^(rgb\([^)]*\)) 0px 0px 0px ([\d.]+)px$/.exec(s.boxShadow), gap = parseFloat(s.outlineOffset) || 0, against = band && +band[2] >= 2 && +band[2] >= gap ? color(band[1]) : ground(e.parentElement ?? e);
  return { tag: e.tagName.toLowerCase(), type: e.type ?? '', n: [...document.querySelectorAll('*')].indexOf(e), name: name.replace(/\s+/g, ' ').slice(0, 50), ring: s.outlineStyle === 'none' ? 0 : ring, contrast: contrast(color(s.outlineColor), against), y: r.y + scrollY, inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, seen, cut };
};
/** In the page: text that is cut off, overlaps other text, or makes the page wider than the window. */
export const TEXT = () => {
  const w = document.documentElement.clientWidth, bad = []; if (document.documentElement.scrollWidth > w) bad.push(`wider than the window: ${[...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.table, pre, svg, .unseen')).slice(0, 3).map((e) => `${e.tagName}.${e.className}`).join(' ')}`);
  const boxes = [];
  for (const e of document.querySelectorAll('main *, header *, footer *')) {
    if (!e.checkVisibility({ visibilityProperty: true }) || e.closest('svg, .unseen, .skip, .table, noscript, option, select')) continue; const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (/hidden|clip/.test(s.overflowX + s.overflowY) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) && !e.matches('.scene, .world-stage')) bad.push(`cut off: ${e.tagName}.${e.className}`);
    if (/^(?:SELECT|BUTTON)$/.test(e.tagName) || e.matches('.button, .state')) if (e.scrollWidth > e.clientWidth + 2) bad.push(`text over the edge: ${e.tagName} ${e.textContent.slice(0, 30)}`);
    for (const t of e.childNodes) if (t.nodeType === 3 && t.data.trim()) { const g = document.createRange(); g.selectNodeContents(t);
      const lines = new Set([...g.getClientRects()].filter((b) => b.width > 1).map((b) => Math.round(b.top))).size, long = t.data.trim().replace(/\s+/g, ' ').length; if (lines > Math.max(3, t.data.trim().split(/\s+/).length) && long / lines < 4) bad.push(`letter by letter: ${t.data.trim().slice(0, 30)}`);
      const box = e.closest('.outcome, .box, .model, .note, .warning, .calculator, .filter, .change, .button'); if (box) { const b = box.getBoundingClientRect(); if (g.getBoundingClientRect().right > b.right + 1) bad.push(`leaves its box: ${t.data.trim().slice(0, 30)}`); }
      for (const b of g.getClientRects()) if (b.width > 1) { boxes.push([b, e]); if (b.right > w + 1) bad.push(`outside: ${t.data.trim().slice(0, 30)}`); } }
  }
  for (let i = 0; i < boxes.length; i++) for (let k = i + 1; k < Math.min(boxes.length, i + 60); k++) { const [a, x] = boxes[i], [b, y] = boxes[k]; if (x === y || x.contains(y) || y.contains(x)) continue; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.5) bad.push(`overlap: ${x.textContent.trim().slice(0, 25)} / ${y.textContent.trim().slice(0, 25)}`); }
  return [...new Set(bad)].slice(0, 5);
};
/** In the page: ordinary words that are split over two lines without a hyphen. */
export const SPLIT = () => {
  const bad = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), g = document.createRange();
  for (let t = walk.nextNode(); t; t = walk.nextNode()) { const e = t.parentElement; if (!e.checkVisibility({ visibilityProperty: true }) || e.closest('svg, code, .unseen, .skip, option, noscript')) continue;
    for (const m of t.data.matchAll(/[A-Za-z’]{4,16}/g)) { g.setStart(t, m.index); g.setEnd(t, m.index + m[0].length); if (new Set([...g.getClientRects()].filter((b) => b.width > 1).map((b) => Math.round(b.top))).size > 1) bad.add(m[0]); } }
  return [...bad].slice(0, 6);
};

/** In the page: dots of the mascot that stand behind the headings and sentences beside him, in his still pictures. TEXT below sees only text over text. */
export const BEHIND = async () => {
  let hit = 0;
  for (const scene of document.querySelectorAll('.scene')) {
    const img = scene.querySelector('picture img'); if (!img) continue; img.loading = 'eager'; await img.decode();
    const b = img.getBoundingClientRect(), s = getComputedStyle(img), k = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight), [px, py] = s.objectPosition.split(' ').map((v) => parseFloat(v) / 100), w = img.naturalWidth * k, h = img.naturalHeight * k;
    const c = document.createElement('canvas'); c.width = Math.round(b.width); c.height = Math.round(b.height); if (!c.width || !c.height) continue;
    const pen = c.getContext('2d', { willReadFrequently: true }); pen.drawImage(img, (b.width - w) * px, (b.height - h) * py, w, h);
    const ground = getComputedStyle(scene).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number), walk = document.createTreeWalker(scene.querySelector('.scene-text'), NodeFilter.SHOW_TEXT), g = document.createRange();
    for (let t = walk.nextNode(); t; t = walk.nextNode()) { if (!t.data.trim() || t.parentElement.closest('.actions')) continue; g.selectNodeContents(t);
      for (const r of g.getClientRects()) { const x = Math.max(0, Math.round(r.left - b.left)), y = Math.max(0, Math.round(r.top - b.top)), wide = Math.min(c.width, Math.round(r.right - b.left)) - x, high = Math.min(c.height, Math.round(r.bottom - b.top)) - y; if (wide < 1 || high < 1) continue;
        const d = pen.getImageData(x, y, wide, high).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 250 && Math.max(...[0, 1, 2].map((n) => Math.abs(d[i + n] - ground[n]))) > 40) hit++; } }
  }
  return hit;
};

/** Runs before the page: a weak device. There the living mascot stays away and none of his files is loaded, so the still picture and its rendered unfolding can be tried. test/alive.mjs tries the living one. */
export const WEAK = () => Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => 2 });
