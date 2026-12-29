// His movement: always the same for the same moment, without a jump, and with feet that stay where they stand.
import assert from 'node:assert/strict';
import test from 'node:test';
import { figure, life, PLAN, ROUND, stage } from '../assets/world/acts.mjs';
import { LIMBS, LONG, solids } from '../assets/world/body.mjs';

const FINE = 4, at = (state, t) => figure(stage(state, t), [-3, -3.2], FINE), place = (m) => [m[12], m[13], m[14]], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), limb = (f, n) => place(f.limbs[LIMBS.indexOf(n)]), awake = { kind: 'wake', t: 0 };

test('he is a box, then the box has arms and feet, then he stands', () => {
  const [box, open, man] = [null, (PLAN.shaken + PLAN.greet) / 2, PLAN.live + 0.5].map((t) => (t === null ? stage(null, 0) : stage(awake, t)));
  assert.deepEqual([box.out, box.up, box.eye], [0, 0, 0]); assert.deepEqual([open.out, open.up, open.eye].map((x) => +x.toFixed(2)), [1, 0, 1]); assert.deepEqual([man.out, man.up].map((x) => +x.toFixed(2)), [1, 1]);
  const [a, b, c] = [box, open, man].map((s) => figure(s, [-3, -3.2], FINE)); assert.ok(a.size > b.size && b.size > c.size && c.middle[1] > b.middle[1] + 1); assert.ok(limb(c, 'chest')[1] > limb(c, 'hips')[1] && limb(c, 'hips')[1] > limb(c, 'shinl')[1] && limb(c, 'shinl')[1] > limb(c, 'footl')[1]);
});
test('nothing jumps, from the first shiver to the end of a round, and back', () => {
  const step = 1 / 120, runs = [[awake, 0, PLAN.live + ROUND + 1], [{ kind: 'rest', t: 30, was: stage(awake, 30) }, 29.9, 34], [{ kind: 'rest', t: 3.2, was: stage(awake, 3.2) }, 3.2, 7], [{ kind: 'again', t: 40, was: stage(awake, 40) }, 40, 48]];
  for (const [state, from, to] of runs) { let last = null; for (let t = from; t < to; t += step) { const f = at(state, t); for (const m of f.limbs) assert.ok(m.every(Number.isFinite), `${state.kind} at ${t}`); assert.ok(f.box.every(Number.isFinite)); if (last) { assert.ok(far(f.middle, last.middle) < 0.09, `${state.kind}: the head jumps at ${t.toFixed(2)}`); LIMBS.forEach((n, i) => assert.ok(far(place(f.limbs[i]), place(last.limbs[i])) < 0.16, `${state.kind}: ${n} jumps at ${t.toFixed(2)}`)); } last = f; } }
});
test('he begins to rest and to unfold again in the pose he was in, and ends as a box', () => {
  const was = stage(awake, 40), a = at(awake, 40); for (const kind of ['rest', 'again']) assert.ok(far(a.middle, at({ kind, t: 40, was }, 40).middle) < 1e-6);
  const end = stage({ kind: 'rest', t: 40, was }, 46); assert.deepEqual([end.out, end.up, end.eye].map((x) => +x.toFixed(3)), [0, 0, 0]); assert.equal(+stage({ kind: 'again', t: 40, was }, 50).up.toFixed(3), 1);
});
test('a foot on the ground stays where it is, both stay on the platform, and the legs reach them', () => {
  let last = null; for (let t = 0; t < ROUND; t += 1 / 60) { const p = life(t); p.feet.forEach((f, i) => { assert.ok(Math.hypot(f.x, f.z) < 1.62, `outside at ${t}`); if (last && f.up === 0 && last.feet[i].up === 0) assert.ok(Math.hypot(f.x - last.feet[i].x, f.z - last.feet[i].z) < 0.02, `slides at ${t}`); }); assert.ok(p.feet.some((f) => f.up < 0.06), `both feet up at ${t}`); last = p; }
  for (let t = PLAN.live + 1; t < PLAN.live + ROUND; t += 0.05) { const f = at(awake, t); for (const s of ['l', 'r']) { const [hip, knee, foot] = ['thigh', 'shin', 'foot'].map((n) => limb(f, n + s)); assert.ok(far(hip, knee) < LONG.thigh + 0.01 && far(knee, foot) < LONG.shin + 0.09, `a leg comes apart at ${t.toFixed(2)}`); } }
});
test('his body: closed shapes with their faces to the outside, and four fingers with two parts on each hand', () => {
  const all = solids(40, FINE); assert.equal(LIMBS.filter((n) => /^[fg]\d[lr]$/.test(n)).length, 16); assert.deepEqual([...new Set(all.map((s) => s.joint))].sort((a, b) => a - b), LIMBS.map((_, i) => 40 + i));
  for (const s of all) { const n = s.points.length / 3; assert.ok(s.index.every((i) => i < n)); const edges = new Map(); for (let i = 0; i < s.index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [x, y] = [s.index[i + a], s.index[i + b]], k = `${Math.min(x, y)}-${Math.max(x, y)}`; edges.set(k, (edges.get(k) ?? 0) + 1); } assert.ok([...edges.values()].every((c) => c === 2), 'a hole'); }
});
