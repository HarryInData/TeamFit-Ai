import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth';
import { getStudentDashboard, joinSession } from '../services/api';
import { AssessmentShell, MetricStrip, ScoreChart } from '../components/assessment/AssessmentUI';
import { percent } from '../services/assessmentReport';
import './ExamPortal.css';
import './AssessmentDashboard.css';

export default function StudentDashboard() {
  const { user, logout, sessionId, setSession } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [loadingExam, setLoadingExam] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');

  const refresh = useCallback(async () => {
    try { setData(await getStudentDashboard()); } catch (err) { setError(err.message); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function enterExam(codeOrId) {
    setLoadingExam(codeOrId);
    setError('');
    try {
      const joined = await joinSession(codeOrId);
      setSession(joined.session_id, joined.join_code);
      navigate('/workspace');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingExam('');
    }
  }

  const exams = data?.exams || [];
  const submissions = data?.submissions || [];
  const gradedExamIds = new Set(submissions.map((row) => row.session_id));
  const completedExams = exams.filter((exam) => exam.status === 'closed' && gradedExamIds.has(exam.id));
  const attempts = submissions.reduce((sum, row) => sum + row.attempts, 0);
  const passed = submissions.reduce((sum, row) => sum + row.passed_tests, 0);
  const gradedTests = submissions.reduce((sum, row) => sum + row.total_tests, 0);
  const selected = exams.find((exam) => exam.id === selectedExamId) || exams[0];
  const selectedResults = submissions.filter((row) => row.session_id === selected?.id);

  return <AssessmentShell role="Student" user={user} logout={logout}
    links={[['overview', 'Overview'], ['open-exams', 'Practical exams'], ['performance', 'Performance'], ['marks-report', 'Marks']]}>
    <section className="assessment-hero" id="overview">
      <div><p className="portal-eyebrow">STUDENT WORKSPACE</p><h1>Your assessment dashboard</h1>
        <p>Join practical exams and see how your results change across assessments.</p></div>
      {exams.some((exam) => exam.id === sessionId && exam.status === 'open') &&
        <button className="portal-button portal-button--primary" onClick={() => navigate('/workspace')}>Resume current exam</button>}
    </section>
    {error && <div className="portal-alert" role="alert">{error}</div>}
    <MetricStrip items={[
      ['Exams joined', data ? exams.length : '—', `${completedExams.length} completed with a grade`],
      ['Graded submissions', data ? attempts : '—', 'Includes repeat attempts'],
      ['Test cases passed', gradedTests ? `${passed} / ${gradedTests}` : '—', 'Across your best graded attempt per question'],
    ]} />

    <section className="portal-panel" id="open-exams">
      <div className="portal-panel-heading"><h2>Practical exams</h2><button className="portal-button" onClick={refresh}>Refresh</button></div>
      <form className="portal-join-form" onSubmit={(event) => { event.preventDefault(); if (joinCode.trim() && !loadingExam) enterExam(joinCode.trim().toUpperCase()); }}>
        <input aria-label="Exam code" placeholder="Enter your exam code" maxLength={40} value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} />
        <button className="portal-button portal-button--primary" disabled={!joinCode.trim() || Boolean(loadingExam)}>{loadingExam === joinCode.trim() && loadingExam ? 'Joining…' : 'Join by code'}</button>
      </form>
      <div className="portal-list">
        {(data?.open_exams || []).map((exam) => <article className="portal-row" key={exam.id}>
          <div><h3>{exam.title}</h3><p>{exam.created_by} · {exam.member_count} joined</p></div>
          <button className="portal-button" disabled={Boolean(loadingExam)} onClick={() => enterExam(exam.id)}>
            {loadingExam === exam.id ? 'Joining…' : exams.some((joined) => joined.id === exam.id) ? 'Resume exam' : 'Join exam'}
          </button>
        </article>)}
        {!data?.open_exams?.length && <p className="portal-empty">{data ? 'No exams are open right now.' : error ? 'Exams could not be loaded.' : 'Loading exams…'}</p>}
      </div>
    </section>

    <section className="portal-panel" id="performance">
      <div className="portal-panel-heading"><h2>Performance history</h2></div>
      <ScoreChart empty="Scores for completed exams appear here once you have a grade."
        rows={completedExams.slice(0, 12).reverse().map((exam) => ({
          id: exam.id, label: exam.title, value: percent(exam.earned_score, exam.possible_score),
          detail: `${exam.earned_score} / ${exam.possible_score} points`,
        }))} />
      {completedExams.length > 12 && <p className="portal-empty">Showing your 12 most recent completed exams. All exams are available in Marks below.</p>}
    </section>

    <section className="portal-panel" id="marks-report">
      <div className="portal-panel-heading"><h2>Marks and test results</h2></div>
      <div className="assessment-picker-controls">
        <label>Exam<select value={selected?.id || ''} disabled={!exams.length} onChange={(event) => setSelectedExamId(event.target.value)}>
          {!exams.length && <option value="">No exams joined</option>}
          {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.title}</option>)}
        </select></label>
      </div>
      {selected && <p className="assessment-report-summary">
        {selected.status === 'open' ? 'In progress' : 'Closed'} · {selectedResults.length ? `${selected.earned_score} / ${selected.possible_score} points` : 'No graded submissions'}
      </p>}
      {selectedResults.length ? <div className="assessment-table-wrap"><table className="assessment-table">
        <thead><tr><th>Question</th><th>Concept</th><th>Points</th><th>Tests passed</th><th>Attempts</th></tr></thead>
        <tbody>{selectedResults.map((row) => <tr key={row.question_id}>
          <th scope="row">{row.question_title}</th><td>{row.concept || '—'}</td>
          <td>{row.score} / {row.max_score}</td><td>{row.passed_tests} / {row.total_tests}</td><td>{row.attempts}</td>
        </tr>)}</tbody>
      </table></div> : <p className="portal-empty">Submit a solution for grading to see the question breakdown.</p>}
    </section>
  </AssessmentShell>;
}
