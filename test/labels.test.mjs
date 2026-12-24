import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { strangers } from '../tools/labels.mjs';

const app = `btn(b,'check','Use this model');el(p,'It\\'s ready');<button>Task in Mac apps</button>;el(t,'span',' · Suggested');'%s does not match the checksum'`;
test('a label has to begin a text of the app', () => {
  assert.deepEqual(strangers('Press **Use this model**, then **Task in Mac apps**. **Suggested** and **It’s ready**, in **Applications**.', app), []);
  assert.deepEqual(strangers('Press **Use the model**, **In Mac apps** or **this model**.', app), ['Use the model', 'In Mac apps', 'this model']);
  assert.deepEqual(strangers('It “does not match the checksum” and “is broken”.', app, { quotations: true }), ['is broken']); assert.deepEqual(strangers('“is broken”', app), []);
});
test('the first-run guide has both ways, the requirements and the way out when something stops', () => {
  const text = readFileSync(new URL('../content/start.md', import.meta.url), 'utf8');
  for (const s of ['## Just write', '## Use a model folder you already have', '## See that it runs on your Mac', '## If something stops', 'M1 or later', 'macOS 14 or later', 'not notarized by Apple', '**Send**', '**Download and start chatting**', '**More choices**', '**Pause**', '**Cancel**', '**Go on**', 'After that nothing is downloaded by itself anymore', '**Check a model folder…**']) assert.ok(text.includes(s), s);
  for (const word of [/xattr/i, /spctl/i, /disable gatekeeper/i, /right-click/i]) assert.doesNotMatch(text, word);
});
