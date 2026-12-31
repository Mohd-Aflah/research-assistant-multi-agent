// Checks a finished report against the quotes its sources gave. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

/**
 * Splits a paragraph into sentences, keeping citation numbers with the sentence before them. A quotation mark or
 * bracket that closes after the full stop belongs to the sentence. Citation numbers alone are not a sentence.
 */
const sentences = (paragraph) =>
  (paragraph.match(/(?:[^.!?]|[.!?](?=[\w]))+[.!?]*["”’)]*(?:\s*\[\d+\])*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => s.replace(/\[\d+\]/g, '').trim());
const citations = (sentence) => [...sentence.matchAll(/\[(\d+)\]/g)].map((m) => +m[1]);
const figures = (text) =>
  (text.replace(/\[\d+\]/g, ' ').match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) =>
    n.replace(/,/g, '').replace(/^0+(?=\d)/, ''),
  );

/**
 * Every sentence that should have a source, with the sources it names and the figures not found in them.
 * Headings and the last section, which is about what is uncertain, are left out.
 */
export function review(report, quotes) {
  const lines = report.split('\n').map((l) => l.trim());
  const last = lines.findLastIndex((l) => l.startsWith('#'));
  const body = (last > 0 ? lines.slice(0, last) : lines).filter((l) => l && !l.startsWith('#'));
  return body.flatMap(sentences).map((sentence) => {
    const used = citations(sentence).filter((n) => quotes[n - 1]);
    const known = new Set(used.flatMap((n) => figures(quotes[n - 1])));
    const stated = used.length ? figures(sentence) : [];
    return { text: sentence.replace(/\s*\[\d+\]/g, ''), used, stated, missing: stated.filter((f) => !known.has(f)) };
  });
}
/**
 * Counts the sentences that name a real source, and the figures that appear in the words quoted from that source.
 * A figure that is not found may still be right: search results only quote part of a page.
 */
export function check(report, quotes) {
  const all = review(report, quotes);
  return {
    claims: all.length,
    cited: all.filter((s) => s.used.length).length,
    figures: all.reduce((t, s) => t + s.stated.length, 0),
    found: all.reduce((t, s) => t + s.stated.length - s.missing.length, 0),
    look: all
      .filter((s) => !s.used.length || s.missing.length)
      .map((s) => ({ text: s.text, why: s.used.length ? `Not in the quoted text: ${s.missing.join(', ')}` : 'No source named' })),
  };
}
