import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { createServer } from '../src/server.js';
import { number, invented } from '../src/research.js';
test('each page gets one number, shared between researchers', () => {
  const c = (u) => ({ url: u, title: u }),
    { sources, body } = number([
      { question: 'a', notes: [{ text: 'One.', cites: [c('https://x'), c('https://x')] }] },
      { question: 'b', notes: [{ text: 'Two.', cites: [c('https://y'), c('https://x')] }] },
    ]);
  assert.deepEqual(
    sources.map((s) => s.url),
    ['https://x', 'https://y'],
  );
  assert.match(body, /One\.\[1\]\n/);
  assert.match(body, /Two\.\[2\]\[1\]/);
});
test('made-up citation numbers are found', () => assert.deepEqual(invented('a [1] b [7] c [0] [7]', 2), [7, 0]));
let calls = [],
  paused = false,
  broken = '',
  active = 0,
  peak = 0;
const fake = http.createServer(async (q, r) => {
  let b = '';
  for await (const c of q) b += c;
  b = JSON.parse(b);
  calls.push(b);
  const kind = b.output_config.format ? 'plan' : b.tools ? 'search' : 'write';
  if (kind === 'search') {
    peak = Math.max(peak, ++active);
    await new Promise((s) => setTimeout(s, 60));
    active--;
  }
  if (broken === 'all' || (broken && kind === 'search' && b.messages[0].content === broken))
    return r
      .writeHead(broken === 'all' ? 401 : 500, { 'content-type': 'application/json' })
      .end('{"type":"error","error":{"type":"x","message":"x"}}');
  r.writeHead(200, { 'content-type': 'text/event-stream' });
  const ev = (o) => r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
  let stop = 'end_turn';
  ev({
    type: 'message_start',
    message: {
      id: 'm',
      type: 'message',
      role: 'assistant',
      model: 'x',
      content: [],
      stop_reason: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    },
  });
  const say = (index, text, url) => {
    ev({ type: 'content_block_start', index, content_block: { type: 'text', text: '', citations: [] } });
    if (url)
      ev({
        type: 'content_block_delta',
        index,
        delta: {
          type: 'citations_delta',
          citation: { type: 'web_search_result_location', url, title: 'Page', cited_text: 'x', encrypted_index: 'e' },
        },
      });
    ev({ type: 'content_block_delta', index, delta: { type: 'text_delta', text } });
    ev({ type: 'content_block_stop', index });
  };
  if (kind === 'plan') say(0, JSON.stringify({ title: 'T', questions: ['q1', 'q2', 'q3'] }));
  if (kind === 'write') say(0, '## A\nFact [1] and [9].');
  if (kind === 'search') {
    if (b.messages[0].content === 'q1' && b.messages.length === 1) {
      ev({
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'server_tool_use', id: 's', name: 'web_search', input: {} },
      });
      ev({
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'input_json_delta', partial_json: '{"query":"heat"}' },
      });
      ev({ type: 'content_block_stop', index: 0 });
      stop = 'pause_turn';
      paused = true;
    } else
      say(0, 'Note.', b.messages[0].content === 'q3' ? 'javascript:alert(1)' : 'https://site/' + b.messages[0].content);
  }
  ev({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 1 } });
  ev({ type: 'message_stop' });
  r.end();
});
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port))),
  app = createServer(
    new Anthropic({ apiKey: 'test', maxRetries: 0, baseURL: `http://127.0.0.1:${await listen(fake)}` }),
  ),
  base = `http://localhost:${await listen(app)}`;
test.after(() => {
  for (const s of [app, fake]) {
    s.close();
    s.closeAllConnections();
  }
});
const run = async () => {
  calls = [];
  return (await (await fetch(base + '/api/research', { method: 'POST', body: '{"topic":"city heat"}' })).text())
    .trim()
    .split('\n')
    .map(JSON.parse);
};
test('plans, searches in parallel, then writes from real sources only', async () => {
  const out = await run();
  assert.equal(peak, 3);
  assert.ok(paused);
  assert.equal(out.find((m) => m.search).search.query, 'heat');
  assert.deepEqual(
    out.find((m) => m.sources).sources.map((s) => s.url),
    ['https://site/q1', 'https://site/q2'],
  );
  assert.deepEqual(out.at(-1).done.bad, [9]);
  assert.deepEqual([out.at(-1).done.check.claims, out.at(-1).done.check.cited], [1, 1]);
  const resumed = calls.find((c) => c.tools && c.messages.length === 2);
  assert.equal(resumed.messages[1].role, 'assistant');
  assert.match(calls.at(-1).messages[0].content, /Note\.\[1\]/);
});
test('one failed researcher does not stop the rest, and the writer is told', async () => {
  broken = 'q2';
  const out = await run();
  assert.ok(out.find((m) => m.found?.error));
  assert.ok(out.at(-1).done);
  assert.match(calls.at(-1).messages[0].content, /1 of the 3 questions/);
});
test('a rejected key is explained', async () => {
  broken = 'all';
  assert.match((await run()).at(-1).error, /ANTHROPIC_API_KEY/);
});
