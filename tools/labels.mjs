// Checks that the words the guides show in bold are really the words of the released app.
//   node tools/labels.mjs <folder with a clone of OpenIteration/DENBOX-AI>
// Reads the files of the exact commit with "git show", like claims.mjs. A label must begin a text of the app. Quotations count in the
// setup guide only, and may stand anywhere in a text of the app.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const PAGES = ['start', 'tour', 'help', 'models', 'privacy', 'permissions'];
/** Bold words that are not labels of the app: macOS, and terms. A whole sentence in bold is no label either. */
export const OTHERS = new Set(['Applications', 'System Settings', 'Privacy & Security', 'Open Anyway', 'About This Mac', 'Memory',
  'DENBOX Control', 'DENBOX Microphone', '4-bit', 'B', 'MLX', 'GGUF']);

/** The words in bold or in quotation marks of a page that the app does not have. */
export function strangers(markdown, app, { quotations = false } = {}) {
  const flat = app.replace(/\\'/g, "'").replace(/’/g, "'"), plain = (s) => s.replace(/’/g, "'").replace(/ ?…$/, '');
  const begins = (s) => ["'", '"', '`', '>', ' · ', '**'].some((q) => flat.includes(q + plain(s)));
  const bold = [...markdown.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]).filter((s) => !/[.?]$/.test(s) && !OTHERS.has(s) && !begins(s));
  const quoted = quotations ? [...markdown.matchAll(/“([^”]+)”/g)].map((m) => m[1]).filter((s) => !/[.?]$/.test(s) && !flat.includes(plain(s))) : [];
  return [...bold, ...quoted];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2];
  if (!folder) { console.error('Usage: node tools/labels.mjs <clone of OpenIteration/DENBOX-AI>'); process.exit(2); }
  const { source } = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url)));
  const git = (...a) => execFileSync('git', ['-C', folder, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const files = git('ls-tree', '--name-only', source.commit).split('\n').filter((f) => /\.(js|html|py)$/.test(f));
  files.push('scene/ui.mjs'); // the words of the 3D workspace
  const app = files.map((f) => git('show', `${source.commit}:${f}`)).join('\n');
  const bad = PAGES.flatMap((p) => strangers(readFileSync(new URL(`../content/${p}.md`, import.meta.url), 'utf8'), app, { quotations: p === 'start' }).map((s) => `${p}: the app has no "${s}"`));
  console.log(bad.length ? bad.join('\n') : `OK: every label on ${PAGES.join(', ')} is in ${files.length} files of ${source.tag}, commit ${source.commit.slice(0, 7)}.`);
  process.exitCode = bad.length ? 1 : 0;
}
