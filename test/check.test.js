import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../public/check.js';

const quotes = ['Trees cooled streets by 2.5 degrees in 1,200 tests.', 'The plan costs 40 million.'];

test('a sourced report with matching figures needs no second look', () => {
  const r = check(
    'Trees cool streets by 2.5 degrees [1]. It took 1200 tests.[1] The plan costs 40 million [2].',
    quotes,
  );
  assert.deepEqual(r, { claims: 3, cited: 3, figures: 3, found: 3, look: [] });
});
test('a changed figure and an unsourced claim are both pointed out', () => {
  const r = check('Trees cool streets by 5.2 degrees [1]. Everyone agrees.', quotes);
  assert.equal(r.found, 0);
  assert.deepEqual(r.look, [
    { text: 'Trees cool streets by 5.2 degrees.', why: 'Not in the quoted text: 5.2' },
    { text: 'Everyone agrees.', why: 'No source named' },
  ]);
});
test('a figure must come from the source that is named, not from another one', () => {
  assert.deepEqual(check('It costs 40 million [1].', quotes).look[0].why, 'Not in the quoted text: 40');
});
test('an invented source number counts as no source', () => {
  assert.equal(check('It costs 40 million [9].', quotes).cited, 0);
});
test('headings and the closing section on uncertainty are not claims', () => {
  assert.equal(
    check('Trees help [1].\n## Costs\nIt costs 40 million [2].\n## What is uncertain\nMuch is unknown.', quotes).claims,
    2,
  );
});
