import { percent } from './assessmentReport.js';

function submittedTime(exam) {
  const timestamp = Date.parse(exam.last_submitted_at);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function gradedHistory(exams, results) {
  const gradedIds = new Set(results.map(row => row.session_id));
  return exams.filter(exam => gradedIds.has(exam.id))
    .sort((a, b) => submittedTime(b) - submittedTime(a));
}

export function scoreReadings(exams) {
  return exams.map(exam => ({
    id: exam.id,
    label: exam.title,
    value: percent(exam.earned_score, exam.possible_score),
    submittedAt: exam.last_submitted_at,
    detail: exam.earned_score + ' of ' + exam.possible_score + ' points',
  })).filter(row => row.value != null);
}
