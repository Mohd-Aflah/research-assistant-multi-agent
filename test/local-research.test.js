// Research with the local model, against a stand-in for Ollama and saved answers of the sources. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { Local } from '../src/local.js';
import { choose, proved, sentencesOf } from '../src/research-local.js';
import { createServer } from '../src/server.js';
import { SITES, get, readFeed } from '../src/sources.js';
import { how, listen, standIn } from '../standin/ollama.js';

const sample = (name) => fs.readFileSync(new URL(`samples/${name}`, import.meta.url), 'utf8');
let status = 200,
  seen = [];
const web = http.createServer((q, r) => {
    const url = new URL(q.url, 'http://x');
    seen.push({ at: Date.now(), agent: q.headers['user-agent'], url });
    if (url.pathname === '/wiki' && status !== 200) return r.writeHead(status, { 'retry-after': '1' }).end();
    r.end(
      sample(
        url.pathname === '/arxiv'
          ? 'arxiv.xml'
          : `wikipedia-${url.searchParams.has('pageids') ? 'page' : 'search'}.json`,
      ),
    );
  }),
  address = await listen(web);
Object.assign(SITES.wikipedia, { address: `${address}/wiki`, gap: 30 });
Object.assign(SITES.arxiv, { address: `${address}/arxiv`, gap: 30 });

const PLAN = {
  title: 'Heat in cities',
  questions: ['urban heat', 'city trees'].map((w) => ({ question: `What is known about ${w}?`, search: w })),
};
let plan = PLAN,
  pick,
  write;
/** The number of the sentence, in the list the model was given, that holds these words. */
const at = (body, words) =>
  Number(
    body.messages[1].content
      .split('\n')
      .find((l) => l.includes(words))
      ?.split('.')[0] ?? 999,
  );
const model = (body) => {
    const p = body.format?.properties;
    return p?.questions ? plan : p?.facts ? pick(body) : write(body);
  },
  ollama = await standIn((body) => model(body)),
  app = createServer(new Local({ host: ollama.host, model: 'ministral-3:3b' })),
  base = (await listen(app)).replace('127.0.0.1', 'localhost');
test.after(() => {
  ollama.close();
  for (const s of [app, web]) {
    s.close();
    s.closeAllConnections();
  }
});
const post = (body, more) =>
    fetch(base + '/api/research', { method: 'POST', body: JSON.stringify({ topic: 'city heat', ...body }), ...more }),
  run = async (body) => (await (await post(body)).text()).trim().split('\n').map(JSON.parse);

test('questions, sources, quotations and report, one step at a time', async () => {
  pick = (b) => ({
    facts: [
      { sentence: at(b, 'warmer temperatures'), says: 'Cities are warmer than the land around them.' },
      { sentence: at(b, 'about 0.5%'), says: 'Cities cover 7% of the land.' },
      { sentence: 999, says: 'Made up.' },
    ],
  });
  write = (b) =>
    /two sentence answer/.test(b.messages[0].content)
      ? 'Cities are warmer [1].'
      : 'Cities are warmer [1]. They cover 7% of the land [1]. So it is [8].';
  const out = await run(),
    done = out.at(-1).done;
  assert.deepEqual(
    out[0].plan.questions,
    PLAN.questions.map((q) => q.question),
  );
  const [{ url }] = out.find((m) => m.sources).sources;
  assert.equal(url, 'https://en.wikipedia.org/wiki/Urban_heat_island');
  assert.deepEqual([done.bad, done.dropped > 0], [[8], true]);
  assert.match(done.report, /^Cities are warmer \[1\]\.\n\n## What is known about urban heat\?/);
  assert.match(done.report, /## What is uncertain or missing\n\nThis report rests on/);
  // The figure of the model is not in the source, so the notes hold the words of the source and the check finds the rest.
  const notes = ollama.chats.find((c) => !c.format).messages[1].content;
  assert.match(notes, /Urban areas occupy about 0\.5% .*\[1\]/);
  assert.doesNotMatch(notes, /7%|Made up/);
  assert.ok(done.check.look.some((l) => /7/.test(l.why)));
  assert.ok(out.some((m) => m.text));
});
test('the sources get a plain name without personal data, one request at a time and no repeats', async () => {
  assert.ok(
    seen.every((s) => /^local-research-bot\/1\.0 \(started by hand on one computer\) Node\.js\//.test(s.agent)),
  );
  const wiki = seen.filter((s) => s.url.pathname === '/wiki');
  for (const [i, s] of wiki.entries()) if (i) assert.ok(s.at - wiki[i - 1].at >= 25);
  const n = seen.length;
  await run();
  assert.equal(seen.length, n);
});
test('one source that fails does not stop the other, and the report says so', async () => {
  status = 429;
  plan = { title: 'T', questions: [{ question: 'How do urban trees help?', search: 'tree cooling' }] };
  pick = (b) => ({ facts: [{ sentence: at(b, 'help regulate temperature'), says: 'Trees help.' }] });
  write = () => 'Trees help [1].';
  const done = (await run()).at(-1).done;
  assert.match(done.report, /Wikipedia asked for fewer requests/);
  assert.match(done.report, /\[1\]/);
  status = 200;
});
test('your own files are read, and then nothing goes to the web', async () => {
  const n = seen.length;
  plan = { title: 'T', questions: [{ question: 'When does the pool open?', search: 'pool open' }] };
  pick = (b) => ({ facts: [{ sentence: at(b, 'pool opens'), says: 'It opens at 9.' }] });
  write = () => 'It opens at 9 [1].';
  const out = await run({ files: [{ name: 'my notes.txt', text: 'The pool opens at 9 every day. Bring a towel.' }] });
  assert.deepEqual(out.find((m) => m.sources).sources, [{ url: 'file:my%20notes.txt', title: 'my notes.txt' }]);
  assert.deepEqual(out.at(-1).done.check.look, []);
  assert.equal(seen.length, n);
});
test('no fitting sentence gives no report', async () => {
  pick = () => ({ facts: [] });
  assert.match(
    (await run({ files: [{ name: 'a.txt', text: 'The pool opens at 9 every day.' }] })).at(-1).error,
    /No usable sources/,
  );
});
test('a cut paragraph is said, and a wrong plan is explained', async () => {
  pick = () => ({ facts: [{ sentence: 1, says: 'It opens at 9.' }] });
  write = () => how({ text: 'It opens at 9 [1].', reason: 'length' });
  const files = [{ name: 'a.txt', text: 'The pool opens at 9 every day.' }];
  assert.equal((await run({ files })).at(-1).done.cutOff, true);
  plan = { title: 'T' };
  assert.match((await run({ files })).at(-1).error, /wrong form/);
  plan = PLAN;
});
test('leaving the page stops the local model', async () => {
  const stop = new AbortController(),
    before = ollama.state.closed;
  plan = how({ text: '{"ti', wait: true });
  const n = ollama.chats.length,
    left = post({}, { signal: stop.signal }).then((r) => r.text());
  while (ollama.chats.length === n) await new Promise((r) => setTimeout(r, 5));
  stop.abort();
  await assert.rejects(left);
  for (let i = 0; i < 100 && ollama.state.closed === before; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(ollama.state.closed, before + 1);
  plan = PLAN;
});
test('files are checked, and Claude is never given them', async () => {
  for (const files of ['x', [{ name: 1, text: 'x' }], Array(11).fill({ name: 'a', text: 'x' })])
    assert.equal((await post({ files })).status, 400);
  assert.match((await (await post({ files: [{ name: 'a', text: 'x'.repeat(2.1e6) }] })).json()).error, /2 MB/);
  let sent = 0;
  const claude = createServer(new Anthropic({ apiKey: 'test', maxRetries: 0, fetch: async () => sent++ })),
    there = (await listen(claude)).replace('127.0.0.1', 'localhost'),
    r = await fetch(there + '/api/research', {
      method: 'POST',
      body: JSON.stringify({ topic: 'heat', files: [{ name: 'a', text: 'secret' }] }),
    });
  assert.match(await r.text(), /only by the free local model/);
  assert.equal(sent, 0);
  claude.close();
  claude.closeAllConnections();
});
test('the page can ask who answers', async () => {
  assert.deepEqual(await (await fetch(base + '/api/ai')).json(), {
    kind: 'local',
    model: 'ministral-3:3b',
    vision: true,
    problem: null,
  });
});
test('a quotation must stand in its source word for word', () => {
  const page = { url: 'https://x', title: 'X', text: 'The lake is 12 metres deep in spring.' },
    real = { page, text: page.text },
    false_ = { page, text: 'The lake is 21 metres deep in spring.' };
  const r = proved(
    [
      { sentence: 1, says: 'It is deep.' },
      { sentence: 2, says: 'It is deep.' },
      { sentence: 1, says: 'Again.' },
    ],
    [real, false_],
  );
  assert.deepEqual(r, {
    good: [{ text: 'It is deep. ', cites: [{ url: 'https://x', title: 'X', quote: page.text }] }],
    dropped: 2,
  });
});
test('sentences near the words of the question are chosen, in the order of the page', () => {
  const page = {
    text: 'Bread is baked early in town. The old lake is very deep. Nobody knows how deep it is. Cheese is made in the hills there.',
  };
  assert.deepEqual(
    choose([page], 'How deep is the lake?', 2).map((s) => s.text),
    ['The old lake is very deep.', 'Nobody knows how deep it is.'],
  );
  assert.deepEqual(sentencesOf('Too short.\nThis one has five words.'), ['This one has five words.']);
});
test('arXiv answers are read, errors and damaged ones are not', async () => {
  const found = readFeed(sample('arxiv.xml'));
  assert.deepEqual(
    found.map((f) => f.url),
    ['https://arxiv.org/abs/2206.10954v2', 'https://arxiv.org/abs/2107.03182v1'],
  );
  assert.match(found[1].title, /^Urban Tree Species .*, arXiv, 2021-07-07$/);
  assert.deepEqual(
    readFeed(
      '<feed><entry><id>http://arxiv.org/api/errors#x</id><title>Error</title><summary>bad</summary></entry></feed>',
    ),
    [],
  );
  assert.throws(() => readFeed('<html>'), /could not be read/);
  await assert.rejects(
    get({ name: 'Nowhere', address: 'http://127.0.0.1:9/', gap: 1 }, {}),
    /Nowhere could not be reached/,
  );
});
