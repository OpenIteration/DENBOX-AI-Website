// A small Markdown reader. It knows headings, paragraphs, lists, tables, code, quotes, bold, emphasis and links.
// HTML in the source is always shown as text, never passed on, so the same code can show text from elsewhere.
import { escapeHtml, slug } from './text.mjs';

/** link(target) returns the address to use, or null to show the words without a link. */
export function inline(source, link) {
  const kept = [];
  const keep = (html) => `\u0001${kept.push(html) - 1}\u0002`;
  let s = source.replace(/[\u0001\u0002]/g, '')
    .replace(/`([^`]+)`/g, (_, c) => keep(`<code>${escapeHtml(c)}</code>`))
    .replace(/\[([^\]]+)\]\(([^()\s]+)\)/g, (_, words, target) => {
      const href = link(target);
      const inner = emphasis(escapeHtml(words));
      if (!href) return keep(inner);
      return keep(`<a href="${escapeHtml(href)}">${inner}</a>`);
    });
  s = emphasis(escapeHtml(s));
  // Code can sit inside the words of a link, so put things back until nothing is left.
  for (let i = 0; i < 3 && /\u0001/.test(s); i++) s = s.replace(/\u0001(\d+)\u0002/g, (_, n) => kept[n]);
  return s;
}
const emphasis = (s) => s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');

const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/**
 * options.link      see inline()
 * options.block     (name, argument, inner) => HTML for the "::name argument" lines of our own pages; leave out for foreign text
 * options.top       level that "#" becomes (foreign text is moved down)
 * options.ids       a Set that keeps ids unique; leave out for no ids
 */
export function markdown(source, options = {}) {
  const { link = () => null, block, top = 1, ids } = options;
  const headings = [];
  const line = (s) => inline(s, link);
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const starts = (s) => /^(#{1,6}\s|```|>\s?|[-*]\s+|\d+\.\s+|\|)/.test(s) || (block && /^:::?[a-z]/.test(s));
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if (!l.trim()) { i++; continue; }
    if (block && (m = /^:::([a-z-]+)\s*(.*)$/.exec(l))) {
      const inner = [];
      for (i++; i < lines.length && lines[i].trim() !== ':::'; i++) inner.push(lines[i]);
      if (i === lines.length) throw new Error(`:::${m[1]} is never closed`);
      i++; out.push(block(m[1], m[2].trim(), inner.join('\n'))); continue;
    }
    if (block && (m = /^::([a-z-]+)\s*(.*)$/.exec(l))) { out.push(block(m[1], m[2].trim())); i++; continue; }
    if (/^```/.test(l)) {
      const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      i++; out.push(`<pre tabindex="0"><code>${escapeHtml(code.join('\n'))}</code></pre>`); continue;
    }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(l))) {
      const level = Math.min(6, m[1].length + top - 1), text = line(m[2]);
      let id = '';
      if (ids) { let n = 1; const base = slug(text); id = base; while (ids.has(id)) id = `${base}-${++n}`; ids.add(id); }
      headings.push({ level, id, text: text.replace(/<[^>]*>/g, '') });
      out.push(`<h${level}${id ? ` id="${id}"` : ''}>${text}</h${level}>`); i++; continue;
    }
    if (/^>\s?/.test(l)) {
      const quote = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]); i++) quote.push(lines[i].replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdown(quote.join('\n'), { link, top }).html}</blockquote>`); continue;
    }
    if (/^\|/.test(l)) {
      const rows = [];
      for (; i < lines.length && /^\|/.test(lines[i]); i++) rows.push(cells(lines[i]));
      if (rows.length > 1 && rows[1].every((c) => /^:?-+:?$/.test(c))) {
        const [head, , ...body] = rows;
        const label = escapeHtml(headings.at(-1)?.text.replace(/&[a-z#0-9]+;/g, '') || head.join(', '));
        out.push(`<div class="table" role="region" aria-label="Table: ${label}" tabindex="0"><table><thead><tr>${head.map((c) => `<th scope="col">${line(c)}</th>`).join('')}</tr></thead><tbody>${
          body.map((r) => `<tr>${head.map((_, k) => k ? `<td>${line(r[k] ?? '')}</td>` : `<th scope="row">${line(r[0] ?? '')}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else out.push(`<p>${rows.map((r) => line(r.join(' '))).join('<br>')}</p>`);
      continue;
    }
    if ((m = /^([-*]|\d+\.)\s+/.exec(l))) {
      const ordered = /\d/.test(m[1]), items = [];
      const mark = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
      while (i < lines.length && (mark.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (mark.test(lines[i])) items.push(lines[i].replace(mark, '')); else items[items.length - 1] += '\n' + lines[i].trim();
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((t) => `<li>${t.split('\n').map(line).join(' ')}</li>`).join('')}</${tag}>`); continue;
    }
    const para = [l.trim()];
    for (i++; i < lines.length && lines[i].trim() && !starts(lines[i]); i++) para.push(lines[i].trim());
    out.push(`<p>${line(para.join(' '))}</p>`);
  }
  return { html: out.join('\n'), headings };
}
