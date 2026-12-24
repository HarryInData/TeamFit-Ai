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
