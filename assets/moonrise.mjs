import { BRANCH_PRICE, ROWS, START, csv, figures, guestsFrom, people, shown, why } from './moonmath.mjs';
// The example on the page "Moonrise". Everything happens on this page: it sends and stores nothing.
const box = document.getElementById('moonrise'), field = box.querySelector('[name=guests]'), wrong = box.querySelector('.wrong'), status = box.querySelector('[role="status"]');
const review = box.querySelector('#moon-review'), panel = box.querySelector('#moon-why'), branch = box.querySelector('#moon-branch'), act = (name) => box.querySelector(`#moon-do-${name}`), cell = (column, key) => box.querySelector(`#moon-${column}-${key}`);
const LINES = { brief: 'brief.txt, line 3', dinner: 'costs.csv, row 2', roof: 'costs.csv, row 3' };
let now = START, pending = null, asked = null, old = null; // old: the guests until the last change
const before = [], after = [];

const say = (text) => { status.textContent = text; };
const put = (column, key, text) => { const e = cell(column, key); e.textContent = text; return e; };
const filled = (e, text) => { e.textContent = text; return e; };
const paragraph = (text) => filled(document.createElement('p'), text);
const list = (lines) => { const ul = document.createElement('ul'); ul.append(...lines.map((l) => filled(document.createElement('li'), l))); return ul; };

/** Marks the lines of the two files that the open calculation rests on. */
function cite(lines) { for (const [id, begins] of Object.entries(LINES)) box.querySelector(`#moon-line-${id}`).className = lines.some((l) => l.startsWith(begins)) ? 'cited' : ''; }
function explain() {
  if (!asked) { cite([]); return; }
  const w = why(asked, figures(now)), name = ROWS.find(([k]) => k === asked)[1];
  panel.querySelector('h3').textContent = `${name}: ${shown(asked, figures(now))}`;
  panel.querySelector('div').replaceChildren(...w.set.map(paragraph), list(w.steps), paragraph('Evidence:'), list(w.lines)); cite(w.lines);
}

function draw() {
  const f = figures(now), low = figures(now, BRANCH_PRICE), past = old === null ? null : figures(old);
  for (const [key, name] of ROWS) {
    const button = cell('figure', key);
    button.textContent = shown(key, f); button.setAttribute('aria-label', `${name}: ${shown(key, f)}. Show the calculation`); button.setAttribute('aria-expanded', String(asked === key));
    // What the last change moved keeps its old value beside it. What stayed the same is plain.
    const moved = past && shown(key, past) !== shown(key, f), was = cell('old', key);
    was.hidden = !moved; was.textContent = moved ? `was ${shown(key, past)}` : ''; button.className = moved ? 'changed' : '';
    put('plan', key, shown(key, f)); put('low', key, shown(key, low));
  }
  box.querySelector('.moon-guests').textContent = now === START ? `${people(now)}, as in the brief` : `${people(now)}, set by you. The brief says ${START}`;
  act('undo').disabled = !before.length; act('redo').disabled = !after.length;
  explain();
}

/** Forgets a review that was not applied. */
function drop() { pending = null; review.hidden = true; }

function preview() {
  const n = guestsFrom(field.value);
  wrong.hidden = n !== null; field.setAttribute('aria-invalid', String(n === null));
  if (n === null) { drop(); say('Type a whole number of guests from 1 to 500.'); return; }
  if (n === now) { drop(); say(`The plan has ${people(n)} already. Type another number, or press “Try 24 guests”.`); return; }
  const was = figures(now), will = figures(n); let changed = 0;
  for (const [key] of ROWS) {
    const differs = shown(key, was) !== shown(key, will); changed += differs ? 1 : 0;
    put('was', key, shown(key, was));
    put('will', key, `${shown(key, will)}${differs ? '' : ', unchanged'}`).className = differs ? 'changed' : '';
  }
  pending = n; review.hidden = false;
  const words = `Review ${changed} ${changed === 1 ? 'change' : 'changes'}`;
  review.querySelector('h3').textContent = `${words}: ${now} to ${people(n)}`;
  say(`${words}. Nothing is applied yet.`); review.focus();
}

function move(to, words) { old = now; now = to; field.value = String(to); wrong.hidden = true; field.setAttribute('aria-invalid', 'false'); drop(); draw(); say(`${words} ${people(to)}. Surplus ${shown('surplus', figures(to))}.`); }

act('review').addEventListener('click', preview);
field.addEventListener('keydown', (e) => { if (e.key === 'Enter') preview(); });
field.addEventListener('input', drop);
act('try').addEventListener('click', () => { field.value = '24'; preview(); });
act('apply').addEventListener('click', () => { if (pending === null) return; before.push(now); after.length = 0; move(pending, 'Applied:'); act('undo').focus(); });
act('cancel').addEventListener('click', () => { field.value = String(now); drop(); say('Cancelled. The plan is unchanged.'); field.focus(); });
act('undo').addEventListener('click', () => { if (!before.length) return; after.push(now); move(before.pop(), 'Undone:'); if (!before.length) act('redo').focus(); });
act('redo').addEventListener('click', () => { if (!after.length) return; before.push(now); move(after.pop(), 'Redone:'); if (!after.length) act('undo').focus(); });
for (const [key, name] of ROWS) cell('figure', key).addEventListener('click', () => { asked = key; panel.hidden = false; draw(); panel.focus(); say(`Calculation shown for ${name.toLowerCase()}.`); });
act('close').addEventListener('click', () => { const from = cell('figure', asked); asked = null; panel.hidden = true; draw(); from.focus(); });
act('branch').addEventListener('click', () => {
  branch.hidden = !branch.hidden; act('branch').setAttribute('aria-expanded', String(!branch.hidden)); act('branch').textContent = branch.hidden ? 'What if we charged $15?' : 'Hide the $15 comparison'; if (!branch.hidden) branch.focus();
  say(branch.hidden ? 'Branch hidden. Your plan is unchanged.' : `At $15: surplus ${shown('surplus', figures(now, BRANCH_PRICE))}. Your plan is unchanged.`);
});
act('download').addEventListener('click', () => {
  const link = document.createElement('a'), address = URL.createObjectURL(new Blob([csv(figures(now))], { type: 'text/csv;charset=utf-8' }));
  link.href = address; link.download = `moonrise-sample-budget-${now}-guests.csv`; link.click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000); say(`Sample budget for ${people(now)} made on this page.`);
});
box.hidden = false;
draw();
