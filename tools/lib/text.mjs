// Small text helpers shared by the build, the release reader and the checks.

export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Plain text from somewhere else: no control characters, no invisible or direction-changing characters, limited length. */
export function cleanText(value, limit = 200, { lines = false } = {}) {
  if (typeof value !== 'string') return '';
  let s = value.normalize('NFC').replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, ' ')
    .replace(/[\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g, '');
  if (!lines) s = s.replace(/\s+/g, ' ');
  s = s.trim();
  const points = [...s];
  return points.length > limit ? points.slice(0, limit - 1).join('').trimEnd() + '…' : s;
}

export const slug = (s) => s.toLowerCase().replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const day = (iso) => DAY.format(new Date(iso));
export const megabytes = (n) => `${Math.round(n / 1e6)} MB`;
export const grouped = (n) => n.toLocaleString('en-US');
