// The connection to a local model, against a stand-in for Ollama. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { Local, LocalError, chooser, describe, misfit, signedIn } from '../src/local.js';
import { how, standIn } from '../standin/ollama.js';

for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_PROFILE', 'AI']) delete process.env[k];
process.env.ANTHROPIC_CONFIG_DIR = 'no-such-folder';
const MODEL = 'ministral-3:3b',
  SCHEMA = {
    type: 'object',
    additionalProperties: false,
    required: ['mark', 'note'],
    properties: {
      mark: { type: 'integer', enum: [1, 2, 3] },
      note: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    },
  },
  ask = { system: 'Mark it.', content: 'An answer', schema: SCHEMA };
let reply;
const fake = await standIn((body, n) => (typeof reply === 'function' ? reply(body, n) : reply)),
  local = new Local({ host: fake.host, model: MODEL, context: 1000 }),
  says = (pattern) => (e) => e instanceof LocalError && pattern.test(e.message);
test.after(fake.close);

test('text arrives piece by piece, also when a letter is split', async () => {
  reply = 'Größe മലയാളം हिन्दी 😀 done.';
  const pieces = [];
  const r = await local.text({ system: 's', content: 'c', onText: (t) => pieces.push(t) });
  assert.deepEqual(r, { text: reply, cut: false });
  assert.ok(pieces.length > 2);
  assert.equal(pieces.join(''), reply);
});
test('JSON is asked for by schema, and long text may not be shortened without a word', async () => {
  reply = { mark: 2, note: null };
  assert.deepEqual(await local.json(ask), reply);
  const sent = fake.chats.at(-1);
  assert.deepEqual(sent.format, SCHEMA);
  assert.deepEqual([sent.truncate, sent.shift, sent.options.num_ctx], [false, false, 1000]);
  assert.equal('think' in sent, false);
});
test('a reply in the wrong form is asked for once more, then refused', async () => {
  let n = 0;
  reply = () => (n++ ? { mark: 3, note: 'x' } : { mark: 9, note: 'x' });
  assert.equal((await local.json(ask)).mark, 3);
  for (const bad of ['not JSON', { mark: 1 }, { mark: 1, note: 'x', more: 1 }, { mark: '1', note: 'x' }, [1]]) {
    reply = bad;
    await assert.rejects(local.json(ask), says(/wrong form/));
  }
});
test('JSON inside a code block is accepted', async () => {
  reply = '```json\n{"mark":1,"note":"x"}\n```';
  assert.equal((await local.json(ask)).mark, 1);
});
test('a cut reply is refused as JSON and marked in text', async () => {
  reply = how({ text: '{"mark":1,', reason: 'length' });
  await assert.rejects(local.json(ask), says(/cut off/));
  assert.equal((await local.text({ system: 's', content: 'c' })).cut, true);
});
test('a reply that stops without its last line is not taken as complete', async () => {
  reply = how({ text: '{"mark":1,"note":"x"}', broken: true });
  await assert.rejects(local.json(ask), says(/stopped in the middle/));
  reply = how({ text: 'Half', error: 'an error was encountered while running the model' });
  await assert.rejects(local.text({ system: 's', content: 'c' }), says(/had a problem/));
});
test('input that does not fit is refused before and after asking', async () => {
  const before = fake.chats.length;
  await assert.rejects(local.text({ system: 's', content: 'word '.repeat(5000) }), says(/too long.*1000 tokens/));
  assert.equal(fake.chats.length, before);
  reply = how({ status: 400, error: 'the prompt is longer than the context length currently available to the model' });
  await assert.rejects(local.text({ system: 's', content: 'c' }), says(/too long/));
  reply = how({ text: 'x', read: 1000 });
  await assert.rejects(local.text({ system: 's', content: 'c' }), says(/too long/));
});
test('Ollama not running and a missing model are explained with the exact command', async () => {
  const off = new Local({ host: 'http://127.0.0.1:9', model: MODEL });
  assert.equal(await off.answers(), false);
  await assert.rejects(off.text({ system: 's', content: 'c' }), says(/not running.*ollama pull ministral-3:3b$/));
  const other = new Local({ host: fake.host, model: 'other:1b' });
  await assert.rejects(other.text({ system: 's', content: 'c' }), says(/ollama pull other:1b$/));
});
test('a model that runs on other servers is refused, and nothing is sent to it', async () => {
  const cloud = await standIn(() => 'x', { model: 'big:cloud' }),
    hidden = await standIn(() => 'x', { model: 'my-copy', remote: 'https://ollama.com' });
  for (const [server, model] of [
    [cloud, 'big:cloud'],
    [hidden, 'my-copy'],
  ]) {
    await assert.rejects(
      new Local({ host: server.host, model }).text({ system: 's', content: 'secret' }),
      says(/not on this computer/),
    );
    assert.equal(server.chats.length, 0);
    server.close();
  }
});
test('pictures need a model that sees, and thinking is switched off where it exists', async () => {
  const blind = await standIn(() => 'x', { capabilities: ['completion', 'thinking'] }),
    model = new Local({ host: blind.host, model: MODEL });
  await assert.rejects(model.text({ system: 's', content: 'c', images: ['aGk='] }), says(/cannot read pictures/));
  await model.text({ system: 's', content: 'c' });
  assert.equal(blind.chats[0].think, false);
  blind.close();
});
test('stopping closes the connection to Ollama', async () => {
  const stop = new AbortController(),
    before = fake.state.closed;
  reply = how({ text: 'one two three four', wait: true });
  await assert.rejects(local.text({ system: 's', content: 'c', signal: stop.signal, onText: () => stop.abort() }), {
    name: 'AbortError',
  });
  for (let i = 0; i < 50 && fake.state.closed === before; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(fake.state.closed, before + 1);
});
test('who answers: the free model without a key, Claude with one, or as you say', async () => {
  let sent = 0;
  const fetch = async () => {
      sent++;
      throw new Error('no');
    },
    none = new Anthropic({ fetch }),
    key = new Anthropic({ apiKey: 'test', fetch }),
    off = new Local({ host: 'http://127.0.0.1:9' });
  assert.deepEqual([await signedIn(none), await signedIn(key)], [false, true]);
  assert.equal(await chooser(none, local)(), local);
  assert.equal(await chooser(none, off)(), none);
  assert.equal(await chooser(key, local)(), key);
  assert.equal(await chooser(key, local, 'local')(), local);
  assert.equal(await chooser(none, local, 'claude')(), none);
  assert.throws(() => chooser(key, local, 'gpt'), /local or claude/);
  assert.equal(sent, 0);
});
test('the page is told who answers and what is missing', async () => {
  assert.deepEqual(await describe(local), { kind: 'local', model: MODEL, vision: true, problem: null });
  assert.match((await describe(new Local({ host: fake.host, model: 'other' }))).problem, /ollama pull other/);
  assert.match((await describe(new Anthropic())).problem, /free one.*ollama pull/);
  assert.deepEqual(await describe(new Anthropic({ apiKey: 'test' })), { kind: 'claude', problem: null });
});
test('values are compared with the schema', () => {
  const s = { type: 'array', items: SCHEMA };
  assert.equal(misfit([{ mark: 1, note: null }], s), '');
  assert.equal(
    misfit(
      [
        { mark: 1, note: null },
        { mark: 1.5, note: null },
      ],
      s,
    ),
    'reply[1].mark',
  );
  assert.equal(misfit(JSON.parse('{"mark":1,"note":null,"__proto__":{}}'), SCHEMA), 'reply.__proto__');
});
