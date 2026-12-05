import assert from 'node:assert/strict';
import test from 'node:test';
import { questionChart, questionParticipation, scoreDistribution } from '../src/services/assessmentReport.js';

const questions = [{ id: 'one', title: 'Loops', max_score: 20 }, { id: 'two', title: 'Maps', max_score: 20 }];
const results = [{ question_id: 'one', score: 10 }];

test('question participation and mean marks have distinct denominator rules', () => {
  assert.deepEqual(questionParticipation(questions, results, 4).map((row) => row.value), [25, 0]);
  assert.deepEqual(questionChart(questions, results, 4).map((row) => row.value), [50, null]);
  assert.equal(questionParticipation(questions, [], 0)[0].value, null);
});

test('distribution includes recorded zero grades and excludes absent students', () => {
  const roster = [
    { user_name: 'A', score: 0, max_score: 100 },
    { user_name: 'B', score: 75, max_score: 100 },
    { user_name: 'C', score: 0, max_score: 100 },
  ];
  assert.deepEqual(scoreDistribution(roster, new Set(['A', 'B'])).map((row) => row.value), [50, 0, 0, 50]);
  assert.deepEqual(scoreDistribution(roster, new Set()), []);
});
