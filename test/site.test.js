// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, review } from '../public/check.js';
import { REPORT, RUN, SOURCES, TAMPERED } from '../public/example.js';
import { invented } from '../src/research.js';
import { find } from '../src/files.js';
const quotes = SOURCES.map((s) => s.quote);
test('every sentence of the correct example has its source', () => {
  const c = check(REPORT, quotes);
  assert.equal(c.found, c.figures);
  assert.deepEqual(c.look, []);
  assert.deepEqual(invented(REPORT, SOURCES.length), []);
});
test('each planted mistake is found', () => {
  const bad = review(TAMPERED, quotes).filter((s) => !s.used.length || s.missing.length);
  assert.ok(bad.some((s) => s.missing.includes('30')));
  assert.ok(bad.some((s) => s.missing.includes('81')));
  assert.ok(bad.some((s) => /6\.2 million/.test(s.text) && !s.used.length));
  assert.equal(bad.length, 3);
});
test('the example uses the messages of a real run', () =>
  assert.deepEqual([...new Set(RUN.flatMap(Object.keys))], ['plan', 'search', 'found', 'sources', 'done']));
test('the server hands out the site and nothing outside it', async () => {
  assert.match((await find('/')).type, /html/);
  assert.match((await find('/documentation/source-check/')).type, /html/);
  for (const path of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/package.json', '/none.js']) assert.equal(await find(path), null, path);
});
