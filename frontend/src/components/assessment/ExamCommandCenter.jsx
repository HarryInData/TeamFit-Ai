import { useEffect, useState } from 'react';
import { getExamAnalysis } from '../../services/api';
import { MetricStrip, ScoreChart } from './AssessmentUI';

const percent = (part, whole) => whole ? Math.round(part * 100 / whole) : null;
const tabs = [['standings', 'Leaderboard'], ['overview', 'Overview analysis']];

export default function ExamCommandCenter({ exam }) {
  const [snapshot, setSnapshot] = useState(null);
  const [updated, setUpdated] = useState(null);
  const [problem, setProblem] = useState('');
  const [tab, setTab] = useState(exam.status === 'open' ? 'standings' : 'overview');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function requestSnapshot() {
      try {
        const data = await getExamAnalysis(exam.id, controller.signal);
        if (controller.signal.aborted) return;
        setSnapshot(data);
        setUpdated(new Date());
        setProblem('');
      } catch (error) {
        if (!controller.signal.aborted) setProblem(error.message);
      } finally {
        if (exam.status === 'open' && !controller.signal.aborted) {
          timer = window.setTimeout(() => {
            if (document.hidden) timer = window.setTimeout(requestSnapshot, 5000);
            else requestSnapshot();
          }, 5000);
        }
      }
    }
    requestSnapshot();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [exam.id, exam.status]);

  const board = snapshot?.leaderboard ?? [];
  const results = snapshot?.question_results ?? [];
  const participants = new Set(results.map((result) => result.student_name));
  const byQuestion = new Map();
  for (const result of results) {
    const group = byQuestion.get(result.question_id) ?? [];
    group.push(result);
    byQuestion.set(result.question_id, group);
  }
  const questionRows = (snapshot?.questions ?? []).map((question) => {
    const graded = byQuestion.get(question.id) ?? [];
    return { id: question.id, label: question.title,
      value: percent(graded.reduce((sum, row) => sum + row.score, 0), graded.length * question.max_score),
      detail: [question.concept, `${graded.length} of ${board.length} students submitted`].filter(Boolean).join(' · ') };
  });
  const visible = board.filter((student) => student.user_name.toLowerCase().includes(search.trim().toLowerCase()));

  return <section className="portal-panel assessment-analysis" id="exam-analysis">
    <div className="portal-panel-heading">
      <div><p className="portal-eyebrow">EXAM RESULTS</p><h2>{exam.title}</h2></div>
      <div className="assessment-live" data-live={exam.status === 'open' && !problem && Boolean(updated)}>
        {exam.status === 'open' ? (problem ? 'Refresh interrupted' : updated ? 'Live · every 5s' : 'Connecting…') : exam.status === 'draft' ? 'Draft' : 'Final results'}
      </div>
    </div>
    <div className="assessment-tabs" aria-label="Exam results views">
      {tabs.map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {problem && <div className="portal-alert" role="alert">{problem}</div>}
    {!snapshot && !problem && <p className="portal-empty" role="status">Loading exam results…</p>}
    {snapshot && (tab === 'standings' ? <>
      <div className="assessment-table-tools">
        <label>Find a student<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name" /></label>
        <span>{board.length} joined · {participants.size} submitted</span>
      </div>
      <div className="assessment-table-wrap"><table className="assessment-table">
        <thead><tr><th>Rank</th><th>Student</th><th>Points</th><th>Solved</th><th>Status</th></tr></thead>
        <tbody>{visible.map((row) => <tr key={row.user_name}>
          <td>#{row.rank}</td><th scope="row">{row.user_name}</th><td>{row.score} / {row.max_score}</td>
          <td>{row.questions_solved} / {row.questions_total}</td><td>{participants.has(row.user_name) ? 'Submitted' : 'Awaiting submission'}</td>
        </tr>)}</tbody>
      </table></div>
      {!visible.length && <p className="portal-empty">{board.length ? 'No students match this search.' : 'Students will appear here as they join.'}</p>}
    </> : <>
      <MetricStrip items={[
        ['Participation', board.length ? `${participants.size} / ${board.length}` : '—', 'Students with graded submissions'],
        ['Average score', participants.size ? percent(board.reduce((sum, row) => sum + row.score, 0), board.reduce((sum, row) => sum + row.max_score, 0)) + '%' : '—', 'Across everyone who joined'],
        ['Graded attempts', results.reduce((sum, result) => sum + result.attempts, 0), 'Recorded submissions'],
      ]} />
      <h3>Performance by question</h3>
      <ScoreChart rows={questionRows} />
    </>)}
  </section>;
}
