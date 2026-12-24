// "Never", "can't", "only", "always", "every" and their like: words that one exception makes wrong. Each sentence on the pages that has one stands in
// data/absolutes.json with what it rests on. tools/check.mjs refuses a sentence that is not there, and tools/claims.mjs looks its evidence up in the source of the app.

export const ABSOLUTE = /(?<![\w’'])(?:never|can[’']t|cannot|won[’']t|only|always|every|nobody|nothing|none|not yet)(?![\w’'])/i;
/** What a sentence can rest on, apart from the source of the app. */
export const GROUNDS = {
  advice: 'Tells the reader what to do or to check, or gives an example, and says nothing about what the app does',
  symptom: 'A heading or a line in quotes that names what a reader may see or ask. The text below it answers',
  site: 'About this website, its data or this project itself',
  outside: 'About macOS, GitHub, another app, an older version or arithmetic. "why" says how we know',
};

const plain = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/^[?!][a-z]+ ?/, '').replace(/^(?:#{1,6} |- |\d+\. |::[a-z]+ |[a-z]+: (?=[A-Z]))/, '').trim();
/** The sentences of the pages and of data/claims.json that have such a word: [{ file, text }]. The search words of the Help page are not shown and do not count. */
export function absolutes(sources, claims) {
  const cut = (file, text) => text.split('\n').filter((l) => !/^(?:[?!][a-z]+ )?::also /.test(l)).flatMap((l) => l.split(/(?<=[.!?][*”)]*)\s+(?=[^a-z])|\s*\|\s*/)).map(plain).filter((s) => ABSOLUTE.test(s)).map((s) => ({ file, text: s }));
  const all = [...Object.entries(sources).flatMap(([id, t]) => cut(`content/${id}.md`, t)), ...Object.entries(claims.claims).flatMap(([id, c]) => ['text', 'limit', 'short'].flatMap((k) => cut(`claim ${id}`, c[k] ?? '')))];
  return [...new Map(all.map((s) => [`${s.file}\n${s.text}`, s])).values()];
}

/** Every sentence without an entry, every entry without a sentence, and every entry that rests on nothing. */
export function judgeAbsolutes({ sources, claims, absolutes: list }) {
  const bad = [], used = new Set(), key = (s) => `${s.file}\n${s.text}`, known = new Set(list.sentences.map(key));
  if (known.size !== list.sentences.length) bad.push('data/absolutes.json: a sentence stands there twice');
  for (const s of absolutes(sources, claims)) { used.add(key(s)); if (!known.has(key(s))) bad.push(`${s.file}: no evidence in data/absolutes.json for "${s.text}"`); }
  for (const s of list.sentences) {
    const where = `data/absolutes.json: "${s.text}"`, grounds = [s.evidence, s.claim, s.ground].filter((x) => x !== undefined);
    if (!used.has(key(s))) bad.push(`${where} no longer stands in ${s.file}`);
    if (grounds.length !== 1) bad.push(`${where} needs one of evidence, claim or ground`);
    if (s.evidence && (!s.evidence.length || s.evidence.some((e) => !e.lacks && !(e.file && e.says)))) bad.push(`${where} has evidence without words from the source`);
    if (s.claim !== undefined && (!Object.hasOwn(claims.claims, s.claim) || s.file.startsWith('claim '))) bad.push(`${where} rests on "${s.claim}", which is not in data/claims.json, or stands in a statement itself`);
    if (s.ground !== undefined && !Object.hasOwn(GROUNDS, s.ground)) bad.push(`${where} has the unknown ground "${s.ground}"`);
    if (s.ground === 'outside' && !s.why) bad.push(`${where} does not say how we know`);
  }
  return bad;
}
