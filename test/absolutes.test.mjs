import test from 'node:test';
import assert from 'node:assert/strict';
import { ABSOLUTE, absolutes, judgeAbsolutes } from '../tools/lib/absolutes.mjs';
import { judgeFixed } from '../tools/lib/releases.mjs';
import { inputs } from '../tools/stage.mjs';

const claims = { claims: { a: { text: 'It never asks. It is small.', limit: 'Tried once only.' } } };
const list = (...sentences) => ({ sentences }), evidence = [{ file: 'a.py', says: 'x' }];
const good = [{ file: 'claim a', text: 'It never asks.', evidence }, { file: 'claim a', text: 'Tried once only.', evidence }];
const judge = (sources, ...more) => judgeAbsolutes({ sources, claims, absolutes: list(...good, ...more) }).join('\n');

test('words that allow no exception are found, others are not', () => {
  for (const s of ['It never asks', 'You can’t', "It can't", 'It cannot', 'It won’t', 'Only here', 'always', 'every file', 'Nobody', 'nothing', 'none', 'not yet']) assert.ok(ABSOLUTE.test(s), s);
  for (const s of ['It can', 'everyday work', 'commonly', 'nevertheless']) assert.ok(!ABSOLUTE.test(s), s);
  const found = absolutes({ p: '# Title\n::also never always\n- **It** [never](page:x) asks. Two files.\n| It can’t | Only `x` |' }, { claims: {} }).map((s) => s.text);
  assert.deepEqual(found, ['It never asks.', 'It can’t', 'Only x']);
});
test('a sentence without evidence is refused, and so is an entry that rests on nothing', () => {
  const p = { p: 'The app always asks.' }, at = { file: 'content/p.md', text: 'The app always asks.' };
  assert.equal(judge({}), ''); assert.equal(judge(p, { ...at, evidence }), ''); assert.equal(judge(p, { ...at, claim: 'a' }), ''); assert.equal(judge(p, { ...at, ground: 'advice' }), '');
  assert.match(judge(p), /no evidence in data\/absolutes\.json for "The app always asks\."/);
  assert.match(judge({}, { ...at, evidence }), /no longer stands/); assert.match(judge(p, { ...at, evidence }, { ...at, evidence }), /twice/);
  assert.match(judge(p, at), /needs one of/); assert.match(judge(p, { ...at, evidence, claim: 'a' }), /needs one of/); assert.match(judge(p, { ...at, evidence: [] }), /without words/); assert.match(judge(p, { ...at, evidence: [{ file: 'a.py' }] }), /without words/);
  assert.match(judge(p, { ...at, claim: 'b' }), /not in data\/claims/); assert.match(judge(p, { ...at, claim: 'toString' }), /not in data\/claims/); assert.match(judge(p, { ...at, ground: 'because' }), /unknown ground/); assert.match(judge(p, { ...at, ground: 'outside' }), /how we know/);
  assert.match(judgeAbsolutes({ sources: {}, claims, absolutes: list({ ...good[0], evidence: undefined, claim: 'a' }, good[1]) }).join(), /stands in a statement itself/);
});
test('every such sentence of this website has an entry, and no script has a version of the app in it', () => {
  const given = inputs(), late = (s) => given.rewrite.sentences.some((r) => s.includes(r.says));
  assert.deepEqual(judgeAbsolutes(given).filter((s) => !late(s)), []); assert.deepEqual(judgeFixed(given.scripts), []);
  assert.match(judgeFixed({ 'assets/x.mjs': "const a = 'v0.16.3';" })[0], /assets\/x\.mjs: has the version v0\.16\.3/); assert.deepEqual(judgeFixed({ x: "'127.0.0.1' 0.25 1.0.16.3" }), []);
});
