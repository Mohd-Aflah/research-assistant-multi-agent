// Checks a finished report against the quotes its sources gave. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

/** Splits a paragraph into sentences, keeping citation numbers with the sentence before them. */
const sentences = (paragraph) =>
  (paragraph.match(/(?:[^.!?]|[.!?](?=[\w]))+[.!?]*(?:\s*\[\d+\])*/g) ?? []).map((s) => s.trim()).filter(Boolean);
const citations = (sentence) => [...sentence.matchAll(/\[(\d+)\]/g)].map((m) => +m[1]);
const figures = (text) =>
  (text.replace(/\[\d+\]/g, ' ').match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) =>
    n.replace(/,/g, '').replace(/^0+(?=\d)/, ''),
  );

/**
 * Counts the sentences that name a real source, and the figures that appear in the words quoted from that source.
 * The last section is about what is uncertain, so it needs no source. A figure that is not found may still be right:
 * search results only quote part of a page.
 */
export function check(report, quotes) {
  const lines = report.split('\n').map((l) => l.trim());
  const last = lines.findLastIndex((l) => l.startsWith('#'));
  const body = (last > 0 ? lines.slice(0, last) : lines).filter((l) => l && !l.startsWith('#'));
  const result = { claims: 0, cited: 0, figures: 0, found: 0, look: [] };
  for (const sentence of body.flatMap(sentences)) {
    const used = citations(sentence).filter((n) => quotes[n - 1]);
    const known = new Set(used.flatMap((n) => figures(quotes[n - 1])));
    const stated = used.length ? figures(sentence) : [];
    const missing = stated.filter((f) => !known.has(f));
    result.claims++;
    if (used.length) result.cited++;
    result.figures += stated.length;
    result.found += stated.length - missing.length;
    const text = sentence.replace(/\s*\[\d+\]/g, '');
    if (!used.length) result.look.push({ text, why: 'No source named' });
    else if (missing.length) result.look.push({ text, why: `Not in the quoted text: ${missing.join(', ')}` });
  }
  return result;
}
