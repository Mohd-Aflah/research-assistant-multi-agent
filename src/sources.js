// Free sources that need no account: Wikipedia and arXiv. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
// Rules followed here: https://www.mediawiki.org/wiki/API:Etiquette and https://info.arxiv.org/help/api/tou.html
import { LocalError } from './local.js';

/** Wikimedia asks for contact details. None are sent unless you set them, so Wikipedia's slower limit is kept. */
const CONTACT = process.env.CONTACT?.replace(/[^\x20-\x7e]|[()]/g, '').trim(),
  AGENT = `local-research-bot/1.0 (${CONTACT || 'started by hand on one computer'}) Node.js/${process.versions.node}`;
/** `gap` is the shortest time between two requests in milliseconds. */
export const SITES = {
  wikipedia: { name: 'Wikipedia', address: 'https://en.wikipedia.org/w/api.php', gap: CONTACT ? 1000 : 6500 },
  arxiv: { name: 'arXiv', address: 'https://export.arxiv.org/api/query', gap: 3100 },
};
const kept = new Map(),
  pause = (ms, signal) =>
    new Promise((done, fail) => {
      signal?.throwIfAborted();
      const stop = () => {
          clearTimeout(timer);
          fail(signal.reason);
        },
        timer = setTimeout(() => {
          signal?.removeEventListener('abort', stop);
          done();
        }, ms);
      signal?.addEventListener('abort', stop, { once: true });
    });

const slower = (site) =>
  new LocalError(`${site.name} asked for fewer requests. Wait a few minutes before the next report.`);
/** One request at a time to each site, never faster than its limit, and never twice for the same page. */
export async function get(site, query, signal) {
  const url = `${site.address}?${new URLSearchParams(query)}`;
  if (kept.has(url)) return kept.get(url);
  const before = site.turn;
  let free;
  site.turn = new Promise((r) => (free = r));
  try {
    await before;
    if (Date.now() < site.closed) throw slower(site);
    await pause(Math.max(0, (site.next ?? 0) - Date.now()), signal);
    site.next = Date.now() + site.gap;
    let r;
    try {
      r = await fetch(url, {
        headers: { 'user-agent': AGENT },
        signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]),
      });
      if (r.ok) {
        const text = await r.text();
        if (kept.size > 200) kept.clear();
        kept.set(url, text);
        return text;
      }
    } catch (e) {
      if (signal?.aborted) throw e;
      throw new LocalError(`${site.name} could not be reached.`);
    }
    if ([403, 429, 503].includes(r.status)) {
      site.closed = Date.now() + (Number(r.headers.get('retry-after')) || 60) * 1000;
      throw slower(site);
    }
    throw new LocalError(`${site.name} answered with an error (${r.status}).`);
  } finally {
    site.next = Math.max(site.next ?? 0, Date.now() + site.gap);
    free();
  }
}

const page = ({ title, fullurl, extract }) => ({ title: `${title}, Wikipedia`, url: fullurl, text: extract });
/** The openings of the three best articles, and the whole text of the first. */
export async function wikipedia(words, signal) {
  const base = {
    action: 'query',
    format: 'json',
    formatversion: 2,
    prop: 'extracts|info',
    inprop: 'url',
    explaintext: 1,
    exsectionformat: 'plain',
  };
  const ask = async (more) => {
      try {
        return JSON.parse(await get(SITES.wikipedia, { ...base, ...more }, signal)).query?.pages ?? [];
      } catch (e) {
        if (e instanceof SyntaxError) throw new LocalError('Wikipedia gave an answer that could not be read.');
        throw e;
      }
    },
    good = (p) => p.extract && p.fullurl && !/ may (also )?refer to:/.test(p.extract.slice(0, 300));
  const found = (
    await ask({ generator: 'search', gsrsearch: words, gsrnamespace: 0, gsrlimit: 3, exintro: 1, exlimit: 3 })
  )
    .sort((a, b) => a.index - b.index)
    .filter(good);
  if (!found.length) return [];
  const [whole] = (await ask({ pageids: found[0].pageid })).filter(good);
  return [whole ?? found[0], ...found.slice(1)].map(page);
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" },
  plain = (xml) =>
    xml
      .replace(/<[^>]*>/g, '')
      .replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, hex, dec, name) =>
        name ? NAMED[name.toLowerCase()] : String.fromCodePoint(hex ? parseInt(hex, 16) : +dec),
      )
      .replace(/\s+/g, ' ')
      .trim();
/** Titles and abstracts from an arXiv answer, which is an Atom feed. */
export function readFeed(xml) {
  if (!/<feed[\s>]/.test(xml)) throw new LocalError('arXiv gave an answer that could not be read.');
  return [...xml.matchAll(/<entry>([^]*?)<\/entry>/g)]
    .map(([, entry]) => {
      const part = (name) => plain(entry.match(new RegExp(`<${name}[^>]*>([^]*?)</${name}>`))?.[1] ?? '');
      return { title: part('title'), id: part('id'), date: part('published').slice(0, 10), text: part('summary') };
    })
    .filter((e) => /^https?:\/\/arxiv\.org\/abs\//.test(e.id) && e.text)
    .map((e) => ({ title: `${e.title}, arXiv, ${e.date}`, url: e.id.replace('http:', 'https:'), text: e.text }));
}
/** The three abstracts that arXiv finds most relevant. */
export async function arxiv(words, signal) {
  const all = words.match(/[\p{L}\p{N}]+/gu)?.slice(0, 5) ?? [];
  if (!all.length) return [];
  return readFeed(
    await get(SITES.arxiv, { search_query: all.map((w) => `all:${w}`).join(' AND '), max_results: 3 }, signal),
  );
}
