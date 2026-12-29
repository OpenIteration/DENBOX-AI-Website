import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { steps } from '../tools/gate.mjs';
import { QUIET, engines } from './engines.mjs';

const folder = new URL('../.github/workflows/', import.meta.url);
const files = readdirSync(folder).map((f) => [f, readFileSync(new URL(f, folder), 'utf8')]);
const plain = (name) => files.find(([f]) => f === name)[1].replace(/^\s*#.*$/gm, ''), code = plain('pages.yml'), checks = plain('checks.yml');
const triggers = (text) => [.../^on:\n((?: .*\n)+)/m.exec(text)[1].matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]);

test('every action is pinned to a full commit', () => {
  // The one exception is our own file in the same commit.
  for (const [f, text] of files) for (const [, name] of text.matchAll(/uses:\s*(\S+)/g)) if (name !== './.github/workflows/checks.yml') assert.match(name, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${f}: ${name}`);
  assert.deepEqual(files.map(([f]) => f).sort(), ['checks.yml', 'pages.yml']);
});
test('a pull request is checked, and only a person publishes, never a push', () => {
  assert.deepEqual(triggers(checks), ['pull_request', 'workflow_call']); assert.deepEqual(triggers(code), ['workflow_dispatch']);
});
test('the checks of a pull request may only read, need no secret and publish nothing', () => {
  assert.match(checks, /^permissions: \{\}$/m); assert.deepEqual([...checks.matchAll(/^ +permissions:\n((?: {6}.*\n)+)/gm)].map((m) => m[1].trim()), ['contents: read']);
  assert.doesNotMatch(checks, /write|secrets|token|pull_request_target|deploy|upload|environment|--live|continue-on-error|\|\| true/i);
  assert.equal(checks.match(/actions\/checkout@/g).length, checks.match(/persist-credentials: false/g).length);
});
test('the checks of a pull request leave nothing out', () => {
  const run = steps(files.find(([f]) => f === 'checks.yml')[1]).filter((s) => s.run).map((s) => s.run).join('\n');
  const wanted = ['node --test test/*.test.mjs', 'node tools/claims.mjs build/app build/windows', 'node tools/labels.mjs build/app', 'node tools/example.mjs build/app', 'node tools/fit.mjs build/app', 'node tools/stage.mjs', 'node tools/check.mjs', 'node tools/crawl.mjs', 'node test/journey.mjs', 'ENGINES=firefox,edge node test/journey.mjs', 'ENGINES=firefox,edge AXE=off node test/browser.mjs'];
  let at = -1; for (const w of wanted) { const i = run.indexOf(w); assert.ok(i > at, `${w} is missing or in the wrong place`); at = i; }
  assert.throws(() => steps('jobs:\n  a:\n    steps:\n      - name: x\n        run: |\n          node x.mjs\n'), /unexpected line/);
});
test('every browser of the checks is installed first, and a mistyped name stops the test', () => {
  const installed = /cli\.js install --with-deps (.+)$/m.exec(checks)[1].split(' ');
  const asked = steps(files.find(([f]) => f === 'checks.yml')[1]).flatMap((s) => /^ENGINES=(\S+)/.exec(s.run ?? '')?.[1].split(',') ?? []);
  assert.ok(asked.length); for (const n of asked) assert.ok(installed.includes(n === 'edge' ? 'msedge' : n), n);
  const stand = { chromium: 'C', webkit: 'W', firefox: 'F' };
  assert.deepEqual(engines(stand, {}, {}).map((e) => e.slice(0, 2)), [['chromium', 'C'], ['webkit', 'W']]);
  assert.deepEqual(engines(stand, {}, { ENGINES: 'firefox,edge' }), [['firefox', 'F', {}], ['edge', 'C', { args: QUIET, channel: 'msedge' }]]);
  assert.deepEqual(engines(stand, {}, { ONLY: 'webkit' }), [['webkit', 'W', {}]]);
  for (const env of [{ ENGINES: 'firefx' }, { ONLY: 'safari' }, { ENGINES: 'firefox', ONLY: 'webkit' }]) assert.throws(() => engines(stand, {}, env), /unknown browser|no browser left/);
});
test('the tools for the browsers are named with version, address and checksum', () => {
  const lock = JSON.parse(readFileSync(new URL('tools/package-lock.json', import.meta.url))), { '': own, ...rest } = lock.packages, wanted = JSON.parse(readFileSync(new URL('tools/package.json', import.meta.url))).dependencies;
  assert.deepEqual(own.dependencies, wanted); assert.deepEqual(Object.keys(rest), ['node_modules/playwright', 'node_modules/playwright-core']);
  for (const [n, p] of Object.entries(rest)) { assert.match(p.version, /^\d+\.\d+\.\d+$/, n); assert.match(p.integrity, /^sha512-[\w+/]{86}==$/, n); assert.ok(p.resolved.startsWith('https://registry.npmjs.org/') && p.license === 'Apache-2.0', n); }
  assert.match(checks, /npm ci --prefix test\/tools --ignore-scripts /);
});
test('publishing needs a person, main and the checks', () => {
  const publish = code.slice(code.indexOf('\n  publish:'));
  assert.match(publish, /needs: \[check, build\]/); assert.match(publish, /if: github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main'/);
  assert.match(code, /\n  check:\n    name: Checks\n    uses: \.\/\.github\/workflows\/checks\.yml\n    permissions:\n      contents: read\n/); assert.match(code, /\n  build:\n.*\n    needs: check\n    if: github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main'\n/);
  assert.equal(code.match(/: write/g).length, 2); assert.equal(publish.match(/: write/g).length, 2);
  assert.match(code, /^permissions: \{\}$/m); assert.doesNotMatch(code, /secrets\.|pull_request_target/);
  assert.match(code, /upload-pages-artifact@\S+[^]*?path: \$\{\{ steps\.site\.outputs\.folder \}\}\n/); assert.match(code, /id: site\n\s+run: node tools\/stage\.mjs --live && echo "folder=\$\(node tools\/lib\/address\.mjs\)" >> "\$GITHUB_OUTPUT"\n/); assert.match(code, /node tools\/crawl\.mjs\n/);
});
test('the source of the app is the one the statements describe', () => {
  const { source, windows } = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url)));
  for (const [s, at] of [[source, 'app'], [windows, 'windows']]) assert.match(checks, new RegExp(`repository: ${s.repository}\\n\\s+ref: ${s.commit}\\n\\s+path: build/${at}\\n`));
});
