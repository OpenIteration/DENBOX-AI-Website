import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const folder = new URL('../.github/workflows/', import.meta.url);
const files = readdirSync(folder).map((f) => [f, readFileSync(new URL(f, folder), 'utf8')]);
const code = files.find(([f]) => f === 'pages.yml')[1].replace(/^\s*#.*$/gm, '');

test('every action is pinned to a full commit', () => {
  for (const [f, text] of files) for (const [, name] of text.matchAll(/uses:\s*(\S+)/g)) assert.match(name, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${f}: ${name}`);
});
test('starts on pull requests and by hand, never on a push', () => {
  const on = /^on:\n((?: .*\n)+)/m.exec(code)[1];
  assert.deepEqual([...on.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]), ['pull_request', 'workflow_dispatch']);
});
test('publishing needs a person, main and the checks', () => {
  const publish = code.slice(code.indexOf('\n  publish:'));
  assert.match(publish, /needs: check/); assert.match(publish, /if: github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main'/);
  assert.equal(code.match(/: write/g).length, 2); assert.equal(publish.match(/: write/g).length, 2);
  assert.match(code, /^permissions: \{\}$/m); assert.doesNotMatch(code, /secrets\.|pull_request_target/);
  assert.match(code, /upload-pages-artifact@\S+[^]*?path: build\/site\/DENBOX-AI-Website\n/);
});
test('the source of the app is the one the statements describe', () => {
  const { source } = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url)));
  assert.ok(code.includes(`repository: ${source.repository}`) && code.includes(`ref: ${source.commit}`));
});
