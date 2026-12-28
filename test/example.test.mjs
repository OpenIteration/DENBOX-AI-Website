import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { approvals, trace, written } from '../tools/lib/example.mjs';

const example = JSON.parse(readFileSync(new URL('../data/example.json', import.meta.url))), tour = readFileSync(new URL('../content/tour.md', import.meta.url), 'utf8');
test('every statement of the sample answer is in the passage it names', () => {
  const { sentences, page } = example.passage, all = sentences.join(' ');
  for (const a of example.answer) { assert.ok(sentences[a.from - 1], a.text); for (const n of a.text.match(/\d+/g) ?? []) assert.ok(all.includes(n), `${n} is not in the passage`); }
  assert.match(sentences[example.answer[0].from - 1], /26 March 2027/); assert.match(sentences[example.answer[1].from - 1], /two weeks later than planned/); assert.equal(page, 3);
  assert.equal(written(example), 'The deadline is Friday 26 March 2027 [1]. It moved from 12 March, because the lamp glass arrives two weeks later than planned [1].');
});
test('the example says what it is, and links each statement with its sentence both ways', () => {
  const html = trace(example); assert.match(html, /<strong>Illustration\.<\/strong> The project and the file are invented\. We wrote the answer/); assert.doesNotMatch(html, /<img|<button|screenshot/i);
  example.answer.forEach((a, i) => { assert.ok(html.includes(`id="statement-${i + 1}"`) && html.includes(`href="#passage-${a.from}"`) && html.includes(`id="passage-${a.from}" href="#statement-${i + 1}"`)); });
  assert.match(html, /\[1\] brief\.pdf, page 3/); assert.ok(tour.includes(example.outdated.text.split('. ')[0]), 'the tour quotes the old date as it stands in the file');
});
test('the page of the models says what kind of model each task needs, and the tour leads there', () => {
  const models = readFileSync(new URL('../content/models.md', import.meta.url), 'utf8'); assert.match(tour, /page:models#which-model-each-task-needs/);
  for (const s of ['| Ask about a picture | A model on your Mac that reads text and pictures |', '| Let the app work in a project folder | A model on your Mac that passed the app’s test for tools |', '| Let the app work in other Mac apps or on the web | One that passed the test for such tasks. So far we can’t recommend any |', 'The app refuses cloud models here']) assert.ok(models.includes(s), s);
});
test('no page lets people expect tasks in Mac apps from the models that the app recommends', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), failed = /failed our test[^.]* in all 25 rounds/;
  for (const f of ['content/models.md', 'data/claims.json', 'data/models.json']) assert.match(read(f), failed, f);
  for (const f of ['content/home.md', 'content/tour.md', 'content/help.md', 'content/permissions.md']) assert.match(read(f), /[Nn]one of (?:the models it|the models the app|those the app) recommends is known to manage/, f);
  // Where the memory for such tasks is given, it stands there that memory is not everything.
  for (const f of ['content/help.md', 'content/fit.md']) for (const l of read(f).split('\n').filter((x) => /tasks in Mac apps and legal cases/.test(x))) assert.match(l, /That is the memory only/, f);
});
test('the walkthrough ends with the no: nothing follows it, and it is marked as an illustration', () => {
  const inner = /:::approvals\n([^]*?)\n:::/.exec(tour)[1], plain = (s) => `<p>${s}</p>`, html = approvals(inner, plain, 'tour');
  assert.deepEqual([...html.matchAll(/<p class="answer">(\w+)</g)].map((m) => m[1]), ['Approved', 'Approved', 'Declined']);
  assert.match(html, /<strong>Illustration\.<\/strong>/); assert.doesNotMatch(html, /<img|<button|<input/); assert.match(html, /<\/ol>\s*<p class="end">The example ends here\. Nothing was sent\./);
  assert.throws(() => approvals(`${inner}\n### Press “OK”?\nanswer: approved\nMore.`, plain, 'tour'), /end with the first no/); assert.throws(() => approvals('### Press “OK”?\nanswer: approved\nFine.', plain, 'tour'), /end with the first no/);
  assert.throws(() => approvals('### Press “OK”?\nNothing.', plain, 'tour'), /without an answer/);
});
test('the tour does not promise more than a no and Stop do in the app', () => {
  assert.match(tour, /The task itself may go on with other steps/); assert.match(tour, /The app begins no further step, but a click that has already begun can still go out\./); assert.match(tour, /\*\*Task in Mac apps\*\*/); assert.doesNotMatch(tour, /\*\*In Mac apps\*\*/);
  const { claims } = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url))); for (const id of ['computer-use', 'browse', 'coding-agent', 'tools']) assert.equal(claims[id].state, 'preview', id);
});
