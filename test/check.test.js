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
test('a source number after a closing quotation mark stays with its sentence', () => {
  const said = ['The mayor called it "a success for 40 streets."', 'Streets were cooler by 2.5 degrees.'];
  const r = check('The mayor called it "a success for 40 streets." [1] Nobody counted the cars.', said);
  assert.deepEqual([r.claims, r.cited, r.figures, r.found], [2, 1, 1, 1]);
  assert.deepEqual(r.look, [{ text: 'Nobody counted the cars.', why: 'No source named' }]);
  assert.deepEqual(check('Streets were cooler (by 2.5 degrees.) [2] Nobody knows why.', said).look, [
    { text: 'Nobody knows why.', why: 'No source named' },
  ]);
});
test('a line that holds only a source number is not a sentence', () => {
  const r = check('Trees cool streets by 2.5 degrees.\n[1]', quotes);
  assert.deepEqual([r.claims, r.cited], [1, 0]);
});
test('part of a larger figure does not count as that figure', () => {
  assert.equal(check('It took 200 tests [1].', quotes).look[0].why, 'Not in the quoted text: 200');
  assert.equal(check('Trees cool streets by 5 degrees [1].', quotes).look[0].why, 'Not in the quoted text: 5');
  assert.equal(check('The plan costs 4 million [2].', quotes).look[0].why, 'Not in the quoted text: 4');
});
test('a sign, a unit or a full stop next to a figure does not hide it', () => {
  const r = check('Nights fell to -7 degrees [1]. Only 0.5% of 1200 streets have trees.[1]', [
    'Winter nights reached -7 degrees.\nTrees stand in 0.5% of the 1,200 streets.',
  ]);
  assert.deepEqual([r.claims, r.cited, r.figures, r.found], [2, 2, 3, 3]);
});
test('a source number is not taken for a figure, and two sources are read together', () => {
  assert.deepEqual(check('Trees cool streets [2].', quotes), { claims: 1, cited: 1, figures: 0, found: 0, look: [] });
  const both = check('Trees cooled streets by 2.5 degrees and the plan costs 40 million [1][2].', quotes);
  assert.deepEqual([both.figures, both.found, both.look], [2, 2, []]);
});
