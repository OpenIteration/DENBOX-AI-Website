// The concept page "Moonrise": its arithmetic in whole cents, what it says without scripts, and that it says it is not the app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs } from '../tools/stage.mjs';
import { BRANCH_PRICE, DINNER, ROOF, ROWS, csv, figures, guestsFrom, money, shown, why } from '../assets/moonmath.mjs';

const of = (f) => ROWS.map(([k]) => shown(k, f));
test('the figures of the brief, exact in cents', () => {
  assert.deepEqual(of(figures(16)), ['$288', '$202', '$86', '9']);
  assert.deepEqual(of(figures(24)), ['$432', '$258', '$174', '9']);
  assert.deepEqual(of(figures(24, BRANCH_PRICE)), ['$360', '$258', '$102', '12']);
  for (let g = 1; g <= 500; g++) for (const v of Object.values(figures(g, BRANCH_PRICE))) assert.ok(Number.isSafeInteger(v));
});
test('no break-even at or below the dinner cost, and the smallest whole ticket count above it', () => {
  for (const price of [DINNER, DINNER - 1]) { assert.equal(figures(24, price).tickets, null); assert.match(why('tickets', figures(24, price)).steps[0], /no number of tickets/); }
  for (const price of [DINNER + 1, 1150, 1700, 100000]) { const t = figures(24, price).tickets; assert.ok(t * (price - DINNER) >= ROOF && (t - 1) * (price - DINNER) < ROOF, `${price}`); }
});
test('typed numbers, money, evidence and the sample budget', () => {
  assert.deepEqual(['24', ' 500 ', '0', '501', '2.5', '-1', '1e2', ''].map(guestsFrom), [24, 500, null, null, null, null, null, null]);
  assert.deepEqual([money(5), money(-250), money(123456700)], ['$0.05', '-$2.50', '$1,234,567']);
  const w = why('surplus', figures(24));
  assert.match(w.steps[0], /\$432 revenue − \$258 cost = \$174/); assert.match(w.set[0], /You set the guests to 24\. The brief says 16\./); assert.equal(w.lines.length, 3);
  const file = csv(figures(24));
  assert.match(file, /Ticket revenue,432\.00\r\n/); assert.match(file, /Projected surplus,174\.00\r\n/); assert.match(file, /made-up sample/);
  assert.match(csv(figures(1)), /Projected surplus,-79\.00\r\n/);
});
test('the page says it is an example, works as text without scripts and stands under the path of the website', async () => {
  const given = inputs(), files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }), page = files['moonrise/index.html'];
  const seen = page.replace(/<section class="moon" id="moonrise"[^]*?<noscript>/, '').replace(/<[^>]*>/g, ' ');
  for (const words of ['This is an example, not the app', 'The Mac app can make an invitation, a budget and slides from your files', 'How it works in the app', '16 guests at $18 each', 'Roof rental,event,90', '$174', '$102', 'need JavaScript']) assert.ok(seen.includes(words), words);
  assert.match(page, /<section class="moon" id="moonrise"[^>]* hidden>/);
  assert.match(page, /src="\/DENBOX-AI-Website\/assets\/moonrise\.mjs" blocking="render"/); assert.match(page, /modulepreload" href="\/DENBOX-AI-Website\/assets\/moonmath\.mjs"/);
  for (const f of ['index.html', 'tour/index.html']) assert.ok(files[f].includes('href="/DENBOX-AI-Website/moonrise/"'), f);
});
const site = async () => { const given = inputs(); return buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }); };
test('the guest field does not cut what is typed, so a wrong number is named and not shortened', async () => {
  const field = (await site())['moonrise/index.html'].match(/<input name="guests"[^>]*>/)[0];
  assert.doesNotMatch(field, /maxlength/);
  assert.deepEqual(['1000', ' 500 '].map(guestsFrom), [null, 500]);
});
test('one guest is one guest', () => {
  const f = figures(1);
  for (const [k] of ROWS) assert.doesNotMatch(why(k, f).steps.join(' '), /\b1 guests/, k);
  assert.match(why('revenue', f).steps[0], /^1 guest × \$18 = \$18$/);
  assert.match(why('total', f).steps[0], /\+ 1 guest × \$7 for dinner/);
  assert.match(why('revenue', figures(2)).steps[0], /^2 guests × /);
});
test('the home page says that the 3D example and the Moonrise example are not the app itself', async () => {
  const made = await site(), of = (f) => made[f].replace(/<[^>]*>/g, ' '), text = of('index.html');
  assert.ok(of('scene/index.html').includes('A made-up example of what the Mac app can do.') && of('scene/index.html').includes('A sample, not the app.'));
  assert.match(text, /the features above and below are in the Mac version[^.]*, unless they are marked as planned\. The 3D example and the Moonrise example on this website are samples, not the app itself\./i);
});
