// Runs the commands of .github/workflows/checks.yml on this computer, in a fresh copy of the last commit.
// Nothing is published. What is not committed is not in the copy, as on GitHub.
//   WEB_TOOLS=<folder with playwright> node tools/gate.mjs <folder of the app> <folder of the Windows app>
// Some steps differ from GitHub: the source of the two apps comes from your folders, and the browsers from WEB_TOOLS. Without WEB_TOOLS the way to the download
// is left out, and it says so. The steps in other browsers (ENGINES=) run on GitHub only, because they need Firefox and Edge there.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The steps of the one job, in order: { name, run } or { name, uses, with }. It reads only the plain form that our file has, and stops at anything else. */
export function steps(text) {
  const body = text.slice(text.indexOf('\n    steps:\n') + 12).replace(/^\s*#.*\n/gm, '').split(/^ {6}- /m).slice(1);
  if (!text.includes('\n    steps:\n') || text.split('\n    steps:\n').length !== 2) throw new Error('checks.yml: one job with steps expected');
  return body.map((b) => {
    const s = { with: {} };
    for (const l of b.trimEnd().split('\n').filter((x) => x.trim())) {
      const m = /^(?: {8})?(name|run|uses): (.+)$/.exec(l), w = /^ {10}([a-z-]+): (.+)$/.exec(l);
      if (m && !/^[|>]/.test(m[2])) s[m[1]] = m[2].replace(/ #.*$/, ''); else if (w) s.with[w[1]] = w[2]; else if (l !== '        with:') throw new Error(`checks.yml: unexpected line: ${l}`);
    }
    return { ...s, name: s.name ?? s.uses };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [app, windows] = process.argv.slice(2), root = fileURLToPath(new URL('..', import.meta.url)), copy = mkdtempSync(path.join(tmpdir(), 'website-'));
  if (!app || !windows) { console.error('Which folders hold the apps? node tools/gate.mjs ../DENBOX-AI ../DENBOX-AI-for-Windows'); process.exit(2); }
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  let code = 0;
  try {
    git('clone', '--quiet', root, copy); console.log(`Commit ${git('-C', copy, 'rev-parse', 'HEAD')}, in a fresh copy`);
    // No token of this computer reaches the commands.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/TOKEN|SECRET|PASSWORD|_KEY$/.test(k)));
    for (const s of steps(readFileSync(path.join(copy, '.github/workflows/checks.yml'), 'utf8'))) {
      console.log(`\n== ${s.name}`);
      if (s.with.path) { git('clone', '--quiet', '--no-checkout', path.resolve(s.with.repository.endsWith('-for-Windows') ? windows : app), path.join(copy, s.with.path)); git('-C', path.join(copy, s.with.path), 'checkout', '--quiet', '--detach', s.with.ref); console.log(`from your folder, commit ${s.with.ref}`); continue; }
      if (s.uses) { console.log(`left out here (${s.uses.split('@')[0]}). Node.js ${process.version}`); continue; }
      if (/npm ci/.test(s.run)) { console.log(`left out here: ${env.WEB_TOOLS ? 'the browsers come from WEB_TOOLS' : 'WEB_TOOLS is not set'}`); continue; }
      if (/^ENGINES=/.test(s.run)) { console.log(`LEFT OUT here, on GitHub only: ${s.run}`); continue; }
      if (/journey/.test(s.run) && !env.WEB_TOOLS) { console.log('LEFT OUT: this step needs WEB_TOOLS'); continue; }
      console.log(`$ ${s.run}`);
      const r = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', s.run], { cwd: copy, env, stdio: ['ignore', 'inherit', 'inherit'] });
      if (r.status !== 0) { code = r.status ?? 1; console.log(`\nFAILED at "${s.name}" with exit code ${code}. GitHub would stop here too.`); break; }
    }
    if (!code) console.log('\nPASSED. Nothing was published.');
  } finally { rmSync(copy, { recursive: true, force: true }); }
  process.exitCode = code;
}
