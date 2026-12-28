import { find, words } from './search.mjs';
// Search on the Help page. All answers are on the page already; this lists the ones that fit, best first.
// It sends nothing, stores nothing and hides no answer.
const panel = document.getElementById('help-search'), field = panel.querySelector('input'), count = panel.querySelector('.count'), status = panel.querySelector('[role="status"]');
const list = panel.querySelector('ol'), clear = panel.querySelector('button');

// An answer is a heading of the third level and everything up to the next heading.
const answers = [...document.querySelectorAll('main h3[id]')].map((h) => {
  let text = '', also = '', group = '';
  for (let e = h.nextElementSibling; e && !/^H[23]$/.test(e.tagName); e = e.nextElementSibling) { text += ` ${e.textContent}`; also += ` ${e.dataset.also ?? ''}`; }
  for (let e = h.previousElementSibling; e && !group; e = e.previousElementSibling) if (e.tagName === 'H2') group = e.textContent;
  return { id: h.id, title: h.textContent, also, text, group };
});

/** Who writes Windows means the Windows app: its answers come first. */
const windows = (id) => answers.find((a) => a.id === id).group === 'Windows';
const sorted = (asked, ids) => (words(asked).includes('windows') ? [...ids].sort((a, b) => windows(b) - windows(a)) : ids);

let waiting;
function show(event) {
  const asked = field.value.trim(), ids = asked ? sorted(asked, find(asked, answers)) : [];
  list.replaceChildren(...ids.map((id) => {
    const a = answers.find((x) => x.id === id), item = document.createElement('li'), link = document.createElement('a'), where = document.createElement('span');
    link.href = `#${id}`; link.textContent = a.title; where.textContent = windows(id) ? 'Windows app' : `Mac app, ${a.group}`; item.append(link, where);
    return item;
  }));
  count.textContent = !asked ? '' : !ids.length ? 'No answer has these words. Try a single word, such as “download”, or go to “Report a problem” or “Windows” at the end of this page.' : ids.length === 1 ? '1 answer' : `${ids.length} answers, the best first`;
  // Screen readers hear the number when somebody has stopped typing, not after every letter.
  clearTimeout(waiting); if (event?.type === 'input') waiting = setTimeout(() => { status.textContent = count.textContent; }, 600);
  clear.hidden = !asked;
}
field.addEventListener('input', show);
clear.addEventListener('click', () => { field.value = ''; show(); status.textContent = ''; field.focus(); });
// Coming back to the page, browsers fill in what was typed before.
addEventListener('pageshow', show);
panel.hidden = false;
show();
