// What the living mascot says on this website. The sentences come from his own module; here they are checked once more by the rules of this website.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { HYPE, WEAKEN } from '../tools/check.mjs';

const at = new URL('../assets/lines.mjs', import.meta.url);
test('his sentences: short, no slogan, no promise, no claim about the person', { skip: !existsSync(at) && 'he is not alive here' }, async () => {
  const { lines } = await import(at), said = lines.filter((l) => l.where !== 'app').map((l) => l.text); assert.ok(said.length > 30); assert.equal(new Set(said).size, said.length);
  for (const s of said) {
    assert.ok(s.length <= 60, `${s.length}: ${s}`); assert.doesNotMatch(s, HYPE, s); assert.doesNotMatch(s, WEAKEN, s); assert.doesNotMatch(s, /[<>{}\[\]]|https?:|www\.|@/, s);
    // The website may not claim more about the app in a joke than anywhere else, and he knows nothing about anybody.
    assert.doesNotMatch(s, /\b(?:Windows|Mac|iPhone|version|download|free|private|secure|safe|soon|I (?:see|saw|hear|heard|know) you|your name)\b/i, s);
  }
  // Every sentence for an occasion of the app only stays there.
  assert.ok(lines.every((l) => ['app', 'website', 'both'].includes(l.where))); assert.ok(lines.filter((l) => l.where !== 'app').every((l) => !l.ask), 'a question for the message box makes no sense here');
});
