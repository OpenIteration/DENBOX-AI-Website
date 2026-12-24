import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), releases = await collect({ snapshot: given.snapshot, approved: given.approved });
const build = (more) => buildSite({ ...given, releases, ...more }), page = build()['notebook/index.html'], { experiments } = given.experiments;

test('every experiment has its date, version, method, Mac, limits and public record', () => {
  const shown = page.split('<div class="experiment">').slice(1);
  assert.equal(shown.length, Object.keys(experiments).length);
  for (const x of Object.values(experiments)) {
    const c = given.claims.claims[x.claim]; assert.equal(c.label, 'Measured', x.claim); assert.ok(c.limit && x.method && x.version && x.evidence.length, x.claim); assert.match(x.date, /^2026-\d\d-\d\d$/);
  }
  for (const part of shown) {
    for (const k of ['When', 'How', 'Mac', 'Limits', 'Public record']) assert.ok(part.includes(`<dt>${k}</dt>`), k);
    assert.ok(part.includes(`href="https://github.com/OpenIteration/DENBOX-AI/blob/${given.claims.source.tag}/docs/`));
  }
});
test('questions without a measurement stand apart and promise no result', () => {
  const ideas = given.sources.notebook.match(/## Questions we haven’t measured\n([^]*?)\n## /)[1];
  assert.match(ideas, /These are ideas, not results/);
  // The only numbers are sizes of Macs and versions of macOS.
  assert.deepEqual(ideas.match(/\d+/g), ['8', '16', '24', '32', '14', '15', '26']); assert.doesNotMatch(ideas, /%|tokens?\b|second|faster|::/);
});
test('an unknown experiment stops the build', () => assert.throws(() => build({ sources: { ...given.sources, notebook: given.sources.notebook.replace('::experiment stop', '::experiment nothing') } }), /unknown experiment "nothing"/));
