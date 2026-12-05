import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getExamAnalysis } from '../../services/api';
import { MetricStrip, ScoreChart, StudioStatus } from './AssessmentUI';

import AssessmentReport from './AssessmentReport';
import { questionChart, questionParticipation, scoreDistribution } from '../../services/assessmentReport';
import { summarizeExam } from '../../services/studioMetrics';

const tabs = [['standings', 'Leaderboard'], ['overview', 'Overview analysis'], ['reports', 'Reports']];

export default function ExamCommandCenter({ exam, onSummary, refreshVersion }) {
  const [snapshot, setSnapshot] = useState(null);
  const [updated, setUpdated] = useState(null);
  const [problem, setProblem] = useState('');
  const [retryVersion, setRetryVersion] = useState(0);
  const { pathname, search: urlSearch, hash } = useLocation();
  const navigate = useNavigate();
  const tab = hash === '#exam-reports' ? 'reports' : hash === '#exam-overview' || (!hash && exam.status !== 'open') ? 'overview' : 'standings';
  function setTab(next) {
    const anchor = { standings: 'exam-analysis', overview: 'exam-overview', reports: 'exam-reports' }[next];
    navigate({ pathname, search: urlSearch, hash: '#' + anchor }, { replace: true, preventScrollReset: true });
  }
  const [search, setSearch] = useState('');
  const [chartView, setChartView] = useState('marks');
  const analysisPanel = useRef(null);
  const standingsPanel = useRef(null);
  const [studentName, setStudentName] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function requestSnapshot() {
      try {
        const data = await getExamAnalysis(exam.id, controller.signal);
        if (controller.signal.aborted) return;
        setSnapshot(data);
        setUpdated(new Date(data.captured_at || Date.now()));
        setProblem('');
      } catch (error) {
        if (!controller.signal.aborted) setProblem(error.message);
      } finally {
        if (exam.status === 'open' && !controller.signal.aborted) {
          timer = window.setTimeout(tick, 5000);
        }
      }
    }
    function tick() {
      if (document.hidden) timer = window.setTimeout(tick, 5000);
      else requestSnapshot();
    }
    requestSnapshot();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [exam.id, exam.status, refreshVersion, retryVersion]);

  const board = snapshot?.leaderboard ?? [];
  const results = snapshot?.question_results ?? [];
  const summary = summarizeExam(board, results);
  const participants = summary.submitted;
  const questionRows = questionChart(snapshot?.questions ?? [], results, board.length);
  const weakest = questionRows.filter((row) => row.value != null && row.value < 100)
    .reduce((lowest, row) => !lowest || row.value < lowest.value ? row : lowest, null);
  useEffect(() => { if (snapshot && snapshot.exam.id === exam.id) onSummary(exam.id, summarizeExam(snapshot.leaderboard, snapshot.question_results)); }, [exam.id, snapshot, onSummary]);
  const [sort, setSort] = useState('rank');
  const [expanded, setExpanded] = useState(false);
  const [submissionFilter, setSubmissionFilter] = useState('all');
  const visible = board.filter((student) => student.user_name.toLowerCase().includes(search.trim().toLowerCase())
    && (submissionFilter === 'all' || participants.has(student.user_name) === (submissionFilter === 'submitted')));

  const sorted = sort === 'name' ? [...visible].sort((a, b) => a.user_name.localeCompare(b.user_name)) : visible;

  return <section className="portal-panel assessment-analysis" id="exam-analysis">
    <div className="portal-panel-heading">
      <div><p className="portal-eyebrow">EXAM RESULTS</p><h2>{exam.title}</h2></div>
      <StudioStatus title={updated ? 'Last updated at ' + updated.toLocaleTimeString() : undefined} tone={problem ? 'attention' : exam.status !== 'open' ? 'neutral' : updated ? 'success' : 'progress'}>
        {exam.status === 'open' ? (problem ? 'Refresh interrupted' : updated ? 'Live · every 5s' : 'Connecting…') : exam.status === 'draft' ? 'Draft' : 'Final results'}
      </StudioStatus>
    </div>
    <span id="exam-reports" aria-hidden="true" />
    <div className="assessment-tabs" aria-label="Exam results views">
      {tabs.map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => {
        setTab(id);
        if (tab !== 'reports') (id === 'overview' ? analysisPanel : id === 'standings' ? standingsPanel : null)?.current?.focus({ preventScroll: false });
      }}>{label}</button>)}
    </div>
    {problem && <div className="portal-alert" role="alert">{problem} <button className="portal-button" onClick={() => setRetryVersion((value) => value + 1)}>Retry results</button></div>}
    {!snapshot && !problem && <p className="portal-empty" role="status">Loading exam results…</p>}
    {snapshot && (tab === 'reports' ? <AssessmentReport snapshot={snapshot} studentName={studentName} onStudentChange={setStudentName} /> : <div className="assessment-split">
      <section aria-label="Leaderboard" ref={standingsPanel} tabIndex={-1}>
      <div className="assessment-table-tools">
        <label>Find a student<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name" /></label>
        <label>Submission<select value={submissionFilter} onChange={(event) => setSubmissionFilter(event.target.value)}>
          <option value="all">All students</option><option value="submitted">Submitted</option><option value="awaiting">Awaiting submission</option>
        </select></label>
        <label>Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="rank">Rank</option><option value="name">Student name</option>
        </select></label>
        <span>{board.length} joined · {participants.size} submitted</span>
      </div>
      <div className="assessment-table-wrap"><table className="assessment-table">
        <thead><tr><th>Rank</th><th>Student</th><th>Points</th><th>Solved</th><th>Status</th><th>Report</th></tr></thead>
        <tbody>{(expanded ? sorted : sorted.slice(0, 8)).map((row) => <tr key={row.user_name}>
          <td>#{row.rank}</td><th scope="row">{row.user_name}</th><td>{row.score} / {row.max_score}</td>
          <td>{row.questions_solved} / {row.questions_total}</td><td>{participants.has(row.user_name) ? 'Submitted' : 'Awaiting submission'}</td>
          <td><button className="portal-button" aria-label={`View report for ${row.user_name}`} onClick={() => { setStudentName(row.user_name); setTab('reports'); }}>View report</button></td>
        </tr>)}</tbody>
      </table></div>
      {visible.length > 8 && <button className="portal-button assessment-table-more" onClick={() => setExpanded((value) => !value)}>
        {expanded ? 'Show first 8' : 'View all ' + visible.length + ' students'}
      </button>}
      {!visible.length && <p className="portal-empty">{board.length ? 'No students match these filters.' : 'Students will appear here as they join.'}</p>}
      </section>
      <section id="exam-overview" className="assessment-analysis-card" aria-label="Overview analysis" ref={analysisPanel} tabIndex={-1}>
      <h3>Overview analysis</h3>
      {tab === 'overview' && <MetricStrip items={[
        ['Participation', board.length ? `${participants.size} / ${board.length}` : '—', 'Students with graded submissions'],
        ['Average score', summary.average == null ? '—' : summary.average + '%', 'Across everyone who joined'],
        ['Graded attempts', summary.attempts, 'Recorded submissions'],
      ]} />}
      <label className="assessment-filter">Question analysis<select value={chartView} onChange={(event) => setChartView(event.target.value)}>
        <option value="marks">Average marks among submissions</option><option value="participation">Participation among joined students</option>
      </select></label>
      <ScoreChart rows={chartView === 'marks' ? questionRows : questionParticipation(snapshot.questions, results, board.length)} />
      {tab === 'overview' && <section aria-label="Score distribution">
        <h3>Score distribution</h3>
        <p className="assessment-note">Percentage of graded students in each score band.</p>
        <ScoreChart rows={scoreDistribution(board, participants)} empty="Score bands appear after the first graded submission." />
      </section>}
      {weakest && <div className="assessment-review"><h3>Review next</h3><p>{weakest.label} has the lowest average among submissions ({weakest.value}%).</p></div>}
      <button className="portal-button assessment-table-more" onClick={() => { setStudentName(''); setTab('reports'); }}>Open class report</button>
      </section>
    </div>)}
  </section>;
}
