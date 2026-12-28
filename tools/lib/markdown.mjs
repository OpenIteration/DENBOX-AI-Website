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
  const starts = (s) => /^(#{1,6}\s|```|>\s?|[-*]\s+|\d+\.\s+|\|)/.test(s) || (block && /^::{1,3}[a-z]/.test(s));
  // A cell of our own tables that begins with yes, no or preview gets a sign of its own form, so that it is found without reading and without colour.
  const cell = (s) => (block ? line(s).replace(/^(Yes|No|Preview)(?=[,.]|$)/, (w) => `<span class="mark mark-${w.toLowerCase()}">${w}</span>`) : line(s));
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if (!l.trim()) { i++; continue; }
    // A block with four colons can hold blocks with three.
    if (block && (m = /^(::::?)([a-z-]+)\s*(.*)$/.exec(l))) {
      const inner = [], [, colons] = m; m = [m[0], m[2], m[3]];
      for (i++; i < lines.length && lines[i].trim() !== colons; i++) inner.push(lines[i]);
      if (i === lines.length) throw new Error(`${colons}${m[1]} is never closed`);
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
        // Three columns and more stand below each other on a phone (assets/site.css). Then the browser no longer knows that it is a table, so the roles say it, and each cell shows the name of its column.
        const many = head.length > 2, role = (r) => (many ? ` role="${r}"` : ''), name = (k) => (many ? `<span class="col" aria-hidden="true">${line(head[k]).replace(/<\/?a\b[^>]*>/g, '')}</span>` : '');
        out.push(`<div class="table${many ? ' many' : ''}" role="region" aria-label="Table: ${label}" tabindex="0"><table${role('table')}><thead${role('rowgroup')}><tr${role('row')}>${head.map((c) => `<th scope="col"${role('columnheader')}>${line(c)}</th>`).join('')}</tr></thead><tbody${role('rowgroup')}>${
          body.map((r) => `<tr${role('row')}>${head.map((_, k) => k ? `<td${role('cell')}>${name(k)}${many ? `<span${/^<a [^>]*>(?:[^<]|<(?!\/a>))*<\/a>$/.test(cell(r[k] ?? '')) ? ' class="alone"' : ''}>` : ''}${cell(r[k] ?? '')}${many ? '</span>' : ''}</td>` : `<th scope="row"${role('rowheader')}>${line(r[0] ?? '')}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`);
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
