// Plants mistakes in statements about the recorded and made-up sources, and counts which ones the source check finds.
// No model and no network. Usage: node research/check.mjs. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import fs from 'node:fs';
import { check } from '../public/check.js';
import { SOURCES } from '../public/example.js';
import { proved, sentencesOf } from '../src/research-local.js';
import { readFeed } from '../src/sources.js';

const sample = (name) => fs.readFileSync(new URL(`../test/samples/${name}`, import.meta.url), 'utf8');
const pages = [
  ...['wikipedia-search.json', 'wikipedia-page.json'].flatMap((f) =>
    JSON.parse(sample(f)).query.pages.map((p) => ({ title: p.title, url: p.fullurl, text: p.extract })),
  ),
  ...readFeed(sample('arxiv.xml')),
  ...SOURCES.map((s) => ({ title: s.title, url: s.url, text: s.quote })),
];
// The whole Wikipedia page repeats its own opening, so each sentence is used once.
const seen = new Set(),
  claims = pages.flatMap((page, at) =>
    sentencesOf(page.text)
      .filter((text) => !seen.has(text) && seen.add(text))
      .map((text) => ({ text, at, page })),
  );
const FIGURE = /\d[\d,]*(?:\.\d+)?/g,
  other = (digit) => String((+digit % 9) + 1),
  start = (text) => text[0].toLowerCase() + text.slice(1);
/** Each way to change a statement. Null when it cannot be done to this one. */
const CHANGES = {
  'nothing changed': (c, n) => `${c.text} [${n}]`,
  'first figure changed': (c, n) => (/\d/.test(c.text) ? `${c.text.replace(/\d/, other)} [${n}]` : null),
  'two figures exchanged': (c, n) => {
    const f = c.text.match(FIGURE) ?? [];
    if (f.length < 2 || f[0] === f[1]) return null;
    let i = 0;
    return `${c.text.replace(FIGURE, (x) => [f[1], f[0]][i++] ?? x)} [${n}]`;
  },
  'source number left out': (c) => c.text,
  'source number that does not exist': (c) => `${c.text} [${pages.length + 1}]`,
  'number of another source, figure in the sentence': (c, n) =>
    /\d/.test(c.text) ? `${c.text} [${(n % pages.length) + 1}]` : null,
  'number of another source, no figure': (c, n) => (/\d/.test(c.text) ? null : `${c.text} [${(n % pages.length) + 1}]`),
  'meaning turned round': (c, n) => `It is not true that ${start(c.text)} [${n}]`,
};
const table = {};
for (const [name, change] of Object.entries(CHANGES))
  for (const [how, quotes] of [
    ['sentence', (c) => pages.map((p, i) => (i === c.at ? c.text : p.text))],
    ['page', () => pages.map((p) => p.text)],
  ]) {
    const made = claims.map((c) => [change(c, c.at + 1), quotes(c)]).filter(([text]) => text);
    table[name] ??= { statements: made.length };
    table[name][`pointed_out_quote_is_${how}`] = made.filter(([text, q]) => check(text, q).look.length).length;
  }

/** The step before the report: the model points at a sentence and says it in its own words. */
const FACTS = {
  'the words of the source': (c) => ({ sentence: c.i, says: c.text }),
  'first figure changed': (c) => (/\d/.test(c.text) ? { sentence: c.i, says: c.text.replace(/\d/, other) } : null),
  'sentence number that does not exist': (c) => ({ sentence: claims.length + 1, says: c.text }),
  'meaning turned round': (c) => ({ sentence: c.i, says: `It is not true that ${start(c.text)}` }),
};
const facts = {};
for (const [name, make] of Object.entries(FACTS)) {
  const row = (facts[name] = { facts: 0, dropped: 0, replaced_by_source: 0, shown_as_written: 0 });
  claims.forEach((c, i) => {
    const f = make({ ...c, i: i + 1 });
    if (!f) return;
    row.facts++;
    const [kept] = proved([f], claims).good;
    if (!kept) row.dropped++;
    else if (kept.text.trim() === f.says) row.shown_as_written++;
    else row.replaced_by_source++;
  });
}
const out = {
  about: 'Mistakes planted by a program in sentences from recorded and made-up sources. No model wrote them.',
  sources: pages.length,
  sentences: claims.length,
  with_figure: claims.filter((c) => /\d/.test(c.text)).length,
  source_check: table,
  facts,
};
fs.writeFileSync(new URL('results.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log(`${out.sentences} sentences from ${out.sources} pages, ${out.with_figure} with a figure`);
console.table(table);
console.table(facts);
