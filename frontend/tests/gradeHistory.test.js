import test from 'node:test';
import assert from 'node:assert/strict';
import { gradedHistory, scoreReadings } from '../src/services/gradeHistory.js';

test('Recent grades use submission time across open and closed exams and leave the input intact', () => {
  const exams = [
    { id: 'old', status: 'closed', last_submitted_at: '2026-03-08T09:40:00+05:30' },
    { id: 'missing', last_submitted_at: '2026-03-10' },
    { id: 'current', status: 'open', last_submitted_at: '2026-03-08T06:30:00Z' },
    { id: 'undated' },
  ];
  const results = ['old', 'current', 'current', 'undated'].map(session_id => ({ session_id }));
  assert.deepEqual(gradedHistory(exams, results).map(row => row.id), ['current', 'old', 'undated']);
  assert.equal(exams[0].id, 'old');
});

test('Score history includes a real zero and excludes exams without a grading scale', () => {
  const rows = scoreReadings([
    { id: 'waiting', earned_score: 0, possible_score: 0 },
    { id: 'zero', earned_score: 0, possible_score: 10 },
    { id: 'partial', earned_score: 2, possible_score: 3 },
  ]);
  assert.deepEqual(rows.map(row => [row.id, row.value]), [['zero', 0], ['partial', 67]]);
  assert.equal(rows[1].detail, '2 of 3 points');
});
