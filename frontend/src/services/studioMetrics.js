import { percent } from './assessmentReport';

export function summarizeExam(leaderboard = [], results = []) {
  const submitted = new Set(results.map((result) => result.student_name));
  const points = leaderboard.reduce((sum, row) => sum + row.score, 0);
  const possible = leaderboard.reduce((sum, row) => sum + row.max_score, 0);
  return {
    joined: leaderboard.length,
    submitted,
    awaiting: leaderboard.length - submitted.size,
    average: submitted.size ? percent(points, possible) : null,
    attempts: results.reduce((sum, row) => sum + row.attempts, 0),
  };
}
