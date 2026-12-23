// Filters the list of models on this page. The cards are already in the page; this only hides and shows them.
// It sends nothing, stores nothing and loads nothing. Without it all models are shown.
const panel = document.getElementById('model-filter'), cards = [...document.querySelectorAll('.model')];
const search = panel.querySelector('input'), choices = [...panel.querySelectorAll('select')];
const count = panel.querySelector('.count'), status = panel.querySelector('[role="status"]'), clear = panel.querySelector('button');
const empty = document.getElementById('no-model');

let waiting;
function show(event) {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const card of cards) {
    const fits = words.every((w) => card.dataset.words.includes(w)) && choices.every((c) => !c.value || card.dataset[c.name].split(' ').includes(c.value));
    card.hidden = !fits;
    if (fits) shown++;
  }
  count.textContent = shown ? `${shown} of ${cards.length} models` : 'No model matches';
  // Screen readers hear the number when somebody has stopped typing, not after every letter.
  clearTimeout(waiting); if (event?.type === 'input') waiting = setTimeout(() => { status.textContent = count.textContent; }, 600);
  empty.hidden = shown > 0;
  clear.hidden = !words.length && choices.every((c) => !c.value);
}
// The button that was pressed disappears, so the focus moves to the search field.
function reset() { search.value = ''; for (const c of choices) c.value = ''; show({ type: 'input' }); search.focus(); }

panel.addEventListener('input', show);
clear.addEventListener('click', reset);
empty.querySelector('button').addEventListener('click', reset);
// Coming back to the page, browsers fill in what was chosen before.
addEventListener('pageshow', show);
panel.hidden = false;
show();
