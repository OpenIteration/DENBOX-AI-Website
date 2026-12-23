// Finds the answers on the Help page that fit a question. Used by assets/help.mjs in the browser and by the tests.
// It only compares words with what stands on the page. The best answers come first.
const EMPTY = new Set('a about after again all am an and any app are be because been but by can cannot cant could denbox did do does doesnt dont else ever for from get gets go had has have help her his how i if im in into is isnt it its just let mac me my no not of on or our please problem says see should so some still than that the their them then there they this to too us use very want was we what whats when where which who why will with wont work works working would you your'.split(' '));
const stem = (w) => (w.length > 4 ? w.replace(/(?:ing|ied|ed|es|s)$/, (e) => (e === 'ied' ? 'y' : '')) : w).replace(/(.)\1$/, '$1').replace(/e$/, '');
export const words = (s) => s.toLowerCase().replace(/[’']/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const stems = (s) => new Set(words(s).map(stem));

/** answers: [{ id, title, also, text }]. Returns the ids of those that fit, best first. */
export function find(question, answers) {
  const all = words(question), telling = all.filter((w) => !EMPTY.has(w)), asked = [...new Set((telling.length ? telling : all).map(stem))];
  if (!asked.length) return [];
  const found = answers.map((a, order) => {
    const parts = [[stems(a.title), 6], [stems(a.also ?? ''), 5], [stems(a.text), 1]];
    let score = 0, hits = 0;
    for (const w of asked) {
      // A word that is still being typed counts half.
      const best = Math.max(...parts.map(([set, worth]) => (set.has(w) ? worth : w.length > 2 && [...set].some((x) => x.startsWith(w)) ? worth / 2 : 0)));
      score += best; if (best) hits++;
    }
    return { id: a.id, score: score * (hits / asked.length), order };
  }).filter((a) => a.score > 0).sort((a, b) => b.score - a.score || a.order - b.order);
  return found.filter((a) => a.score >= found[0].score * 0.3).slice(0, 6).map((a) => a.id);
}
