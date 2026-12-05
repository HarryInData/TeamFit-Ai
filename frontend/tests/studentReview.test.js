import assert from 'node:assert/strict';
import test from 'node:test';
import { filterQuestionResults, questionsToReview } from '../src/services/studentReview.js';

const row = (question_title, passed_tests, total_tests, attempts = 1) =>
  ({ question_title, passed_tests, total_tests, attempts });
const results = [
  row('Loops', 1, 2), row('Output', 0, 1), row('Maps', 1, 2, 4),
  row('Sorting', 2, 2), row('Unsubmitted', 0, 0),
];

test('review favors the lowest pass rate, then the highest number of attempts', () => {
  assert.deepEqual(questionsToReview(results).map((result) => result.question_title), ['Output', 'Maps', 'Loops']);
  assert.equal(results[0].question_title, 'Loops');
});

test('an ungraded question never counts as having passed all tests', () => {
  assert.deepEqual(filterQuestionResults(results, 'solved').map((result) => result.question_title), ['Sorting']);
});
