export const percent = (part, whole) => whole ? Math.round(part * 100 / whole) : null;

export function questionChart(questions, results, rosterSize) {
  const resultsByQuestion = new Map();
  for (const result of results) {
    const group = resultsByQuestion.get(result.question_id) || [];
    group.push(result);
    resultsByQuestion.set(result.question_id, group);
  }
  return questions.map((question) => {
    const graded = resultsByQuestion.get(question.id) || [];
    return {
      id: question.id, label: question.title,
      value: percent(graded.reduce((sum, row) => sum + row.score, 0), graded.length * question.max_score),
      detail: [question.concept, `${graded.length} of ${rosterSize} submitted`].filter(Boolean).join(' · '),
    };
  });
}

export function makeReport(snapshot, studentName = '') {
  const { exam, leaderboard, questions, question_results: results } = snapshot;
  const graded = new Set(results.map((row) => row.student_name));
  const student = leaderboard.find((row) => row.user_name === studentName);
  const ownRows = results.filter((row) => row.student_name === studentName);
  const byQuestion = new Map(ownRows.map((row) => [row.question_id, row]));
  const details = questions.map((question) => {
    const row = byQuestion.get(question.id);
    return { ...question, result: row, label: question.title,
      value: row ? percent(row.score, question.max_score) : null,
      detail: row ? `${row.passed_tests}/${row.total_tests} tests passed` : 'No submission' };
  });
  const report = {
    title: student ? 'Student performance report' : 'Class performance report',
    subject: student ? student.user_name + ' · ' + exam.title : exam.title,
    demo: snapshot.demo === true,
    status: (snapshot.demo ? 'DEMO DATA · ' : '') + (exam.status === 'closed' ? 'Final results' : 'Provisional results'),
    generatedAt: new Date(),
    capturedAt: snapshot.captured_at ? new Date(snapshot.captured_at) : null,
    chart: student ? details : questionChart(questions, results, leaderboard.length),
    filename: [exam.title, student ? student.user_name : 'class', 'results'].join('-')
      .replace(/[^a-z0-9_-]+/gi, '-').slice(0, 110),
  };
  if (student) return {
    ...report,
    marksTitle: 'Student marksheet',
    metrics: [
      ['Points', student.score + ' / ' + student.max_score, 'Best marks per question'],
      ['Rank', '#' + student.rank, 'Of ' + leaderboard.length + ' joined'],
      ['Questions solved', student.questions_solved + ' / ' + student.questions_total, 'Full marks'],
      ['Tests passed', ownRows.reduce((sum, row) => sum + row.passed_tests, 0) + ' / ' + ownRows.reduce((sum, row) => sum + row.total_tests, 0), 'Best graded attempts'],
    ],
    summary: [`Rank #${student.rank}`, `${student.score}/${student.max_score} points`,
      `${student.questions_solved}/${student.questions_total} questions solved`,
      `${ownRows.reduce((sum, row) => sum + row.attempts, 0)} graded attempts`],
    headers: ['Question', 'Concept', 'Points', 'Max', 'Tests passed', 'Test cases', 'Attempts', 'Outcome'],
    marks: details.map(({ title, concept, max_score, result }) => [
      title, concept || '—', result?.score ?? '', max_score, result?.passed_tests ?? '', result?.total_tests ?? '',
      result?.attempts ?? 0, result?.status ?? 'No submission',
    ]),
    insights: details.filter(({ result }) => result && result.passed_tests < result.total_tests)
      .map(({ title, concept, result }) => `${concept ? concept + ' (' + title + ')' : title} · ${result.passed_tests}/${result.total_tests} tests passed. Revisit this question and review edge cases and output handling.`),
    insightNote: !ownRows.length ? 'No graded submissions yet, so there is no evidence for areas to review.'
      : 'These suggestions use recorded test outcomes. They do not identify the cause of a failed test.',
  };
  const total = leaderboard.reduce((sum, row) => sum + row.max_score, 0);
  const earned = leaderboard.reduce((sum, row) => sum + row.score, 0);
  return {
    ...report,
    marksTitle: 'Class marksheet',
    distribution: scoreDistribution(leaderboard, graded),
    questionRows: results.map((row) => [row.student_name, row.question_title, row.score, row.max_score,
      row.passed_tests, row.total_tests, row.attempts, row.status]),
    metrics: [
      ['Joined', leaderboard.length, 'Class roster'], ['Submitted', graded.size, 'With a graded attempt'],
      ['Average', graded.size && total ? percent(earned, total) + '%' : '—', 'Across everyone who joined'],
      ['Graded attempts', results.reduce((sum, row) => sum + row.attempts, 0), 'Includes repeat attempts'],
    ],
    summary: [`${leaderboard.length} joined`, `${graded.size} submitted`,
      `Average score ${graded.size && total ? percent(earned, total) + '%' : '—'} across joined students`],
    headers: ['Rank', 'Student', 'Points', 'Max', 'Solved', 'Questions', 'Outcome'],
    marks: leaderboard.map((row) => [row.rank, row.user_name, row.score, row.max_score,
      row.questions_solved, row.questions_total, graded.has(row.user_name) ? 'Submitted' : 'No submission']),
    insights: report.chart.filter((row) => row.value != null && row.value < 100)
      .sort((a, b) => a.value - b.value).slice(0, 3)
      .map((row) => `${row.label} averaged ${row.value}% among students who submitted. Consider reviewing this problem with the class.`),
    insightNote: 'Question averages only include students who submitted that question. The marksheet includes everyone who joined.',
  };
}


export function questionParticipation(questions, results, rosterSize) {
  const counts = new Map();
  for (const row of results) {
    counts.set(row.question_id, (counts.get(row.question_id) ?? 0) + 1);
  }
  return questions.map((question) => {
    const submitted = counts.get(question.id) ?? 0;
    return {
      id: question.id, label: question.title,
      value: percent(submitted, rosterSize),
      detail: rosterSize ? `${submitted} of ${rosterSize} submitted` : 'Waiting for students to join',
    };
  });
}


export function scoreDistribution(leaderboard, graded) {
  const bands = [
    { label: '0–24%', count: 0 },
    { label: '25–49%', count: 0 },
    { label: '50–74%', count: 0 },
    { label: '75–100%', count: 0 },
  ];
  for (const row of leaderboard) {
    if (!graded.has(row.user_name) || row.max_score <= 0) continue;
    const score = Math.round(100 * row.score / row.max_score);
    bands[Math.min(3, Math.max(0, Math.floor(score / 25)))].count += 1;
  }
  const count = bands.reduce((total, row) => total + row.count, 0);
  return count ? bands.map((row) => ({ id: row.label, label: row.label, value: percent(row.count, count),
    detail: `${row.count} of ${count} graded students` })) : [];
}
