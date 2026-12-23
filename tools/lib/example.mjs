// The worked example of the tour, from data/example.json: question, passage, answer and source. Plain page elements, not a picture of the app.
import { escapeHtml } from './text.mjs';

/** The answer as a model would have to write it: a number in square brackets after each statement. */
export const written = (e) => e.answer.map((a) => `${a.text.replace(/\.$/, '')} [1].`).join(' ');

export function trace(e) {
  const used = new Map(e.answer.map((a, i) => [a.from, i + 1])), where = `${escapeHtml(e.file)}, page ${e.passage.page}`;
  const sentence = (s, i) => used.has(i + 1) ? `<a class="used" id="passage-${i + 1}" href="#statement-${used.get(i + 1)}"><mark>${escapeHtml(s)}</mark></a>` : escapeHtml(s);
  const statement = (a, i) => `<span id="statement-${i + 1}">${escapeHtml(a.text.replace(/\.$/, ''))}&nbsp;<a class="cite" href="#passage-${a.from}" aria-label="Source 1: ${where}">[1]</a>.</span>`;
  return `<figure class="trace"><figcaption><strong>Illustration.</strong> The project and the file are invented. We wrote the answer for this page. It is not a recording of the app.</figcaption>
<ol>
<li><h3>The question</h3><p>${escapeHtml(e.question)}</p></li>
<li><h3>The passage</h3><p class="where">${where}</p><blockquote><p><strong>${escapeHtml(e.passage.title)}</strong></p><p>${e.passage.sentences.map(sentence).join(' ')}</p></blockquote></li>
<li><h3>The answer</h3><p>${e.answer.map(statement).join(' ')}</p><p class="where"><strong>Sources</strong><br>[1] ${where}</p></li>
</ol></figure>`;
}

/** The answers a person can give in the walkthrough, and what became of the step. */
export const ANSWERS = { approved: 'Approved', declined: 'Declined' };

/** A walkthrough of questions, written in the page as "### question", "answer: approved" and text. After a no there is no further step. */
export function approvals(inner, render, page) {
  const steps = inner.split(/^(?=### )/m).filter((s) => s.trim()).map((s) => {
    const [, title, answer, rest] = /^### (.*)\nanswer: (\w+)\n([^]*)$/.exec(s) ?? [];
    if (!ANSWERS[answer]) throw new Error(`${page}: a question of the walkthrough without an answer`);
    return { title, answer, rest };
  });
  const no = steps.findIndex((s) => s.answer === 'declined');
  if (no !== steps.length - 1) throw new Error(`${page}: the walkthrough has to end with the first no`);
  return `<figure class="walk"><figcaption><strong>Illustration.</strong> The app “Quay Planner” and the task are invented. The questions have the words of DENBOX AI, but this is not a picture or a recording of it, and nothing here can be pressed.</figcaption>
<ol>${steps.map((s) => `<li class="ask ask-${s.answer}">${render(`### ${s.title}`)}<p class="answer">${ANSWERS[s.answer]}</p>${render(s.rest)}</li>`).join('\n')}</ol>
<p class="end">The example ends here. Nothing was sent.</p></figure>`;
}
