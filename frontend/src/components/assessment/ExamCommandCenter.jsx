import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getExamAnalysis } from '../../services/api';
import { MetricStrip, ScoreChart, DistributionChart, StudioStatus } from './AssessmentUI';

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
  const tab = hash === '#exam-reports' ? 'reports' : hash === '#exam-analysis' ? 'standings' : 'overview';
  function setTab(next) {
    const anchor = { standings: 'exam-analysis', overview: 'exam-overview', reports: 'exam-reports' }[next];
    navigate({ pathname, search: urlSearch, hash: '#' + anchor }, { replace: true, preventScrollReset: true });
  }
  const [search, setSearch] = useState('');
  const [chartView, setChartView] = useState('marks');
  const standingsPanel = useRef(null);
  const [studentName, setStudentName] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let pending = false;
    async function requestSnapshot() {
      pending = true;
      try {
        const data = await getExamAnalysis(exam.id, controller.signal);
        if (controller.signal.aborted) return;
        setSnapshot(data);
        setUpdated(new Date(data.captured_at || Date.now()));
        setProblem('');
      } catch (error) {
        if (!controller.signal.aborted) setProblem(error.message);
      } finally {
        pending = false;
        if (exam.status === 'open' && !controller.signal.aborted && !document.hidden) {
          timer = window.setTimeout(tick, 5000);
        }
      }
    }
    function tick() {
      if (!document.hidden) requestSnapshot();
    }
    function resume() {
      window.clearTimeout(timer);
      if (!document.hidden && !pending) requestSnapshot();
    }
    if (exam.status === 'open') document.addEventListener('visibilitychange', resume);
    requestSnapshot();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [exam.id, exam.status, refreshVersion, retryVersion]);

  const board = snapshot?.leaderboard ?? [];
  const results = snapshot?.question_results ?? [];
  const summary = summarizeExam(board, results);
  const participants = summary.submitted;
  const questionRows = questionChart(snapshot?.questions ?? [], results, board.length);
  const weakest = questionRows.filter((row) => row.value != null && row.value < 100)
    .reduce((lowest, row) => !lowest || row.value < lowest.value ? row : lowest, null);
  useEffect(() => {
    if (!snapshot && problem) onSummary(exam.id, { unavailable: true });
  }, [exam.id, onSummary, problem, snapshot]);
  useEffect(() => {
    if (!snapshot || snapshot.exam.id !== exam.id) return;
    const { leaderboard, questions, question_results: results } = snapshot;
    onSummary(exam.id, {
      ...summarizeExam(leaderboard, results),
      questionRows: questionChart(questions, results, leaderboard.length),
      capturedAt: snapshot.captured_at,
      leaders: leaderboard.slice(0, 5),
      interrupted: Boolean(problem),
    });
  }, [exam.id, snapshot, onSummary, problem]);
  const [sort, setSort] = useState('rank');
  const [expanded, setExpanded] = useState(false);
  const scope = new URLSearchParams(urlSearch).get('submission');
  const submissionFilter = ['awaiting', 'submitted'].includes(scope) ? scope : 'all';
  function setSubmissionFilter(value) {
    setExpanded(false);
    const params = new URLSearchParams(urlSearch);
    if (value === 'all') params.delete('submission');
    else params.set('submission', value);
    navigate({ pathname, search: params.toString(), hash }, { replace: true, preventScrollReset: true });
  }
  const visible = board.filter((student) => student.user_name.toLowerCase().includes(search.trim().toLowerCase())
    && (submissionFilter === 'all' || participants.has(student.user_name) === (submissionFilter === 'submitted')));

  const sorted = sort === 'name' ? [...visible].sort((a, b) => a.user_name.localeCompare(b.user_name)) : visible;

  return <section className="portal-panel assessment-analysis" id="exam-analysis">
    <div className="portal-panel-heading">
      <div><p className="portal-eyebrow">{tab === 'reports' ? 'REPORTS & MARKSHEETS' : tab === 'standings' ? 'STUDENT RESULTS' : 'CLASS ANALYTICS'}</p><h2>{exam.title}</h2>{updated && <p className="assessment-note">Results as of {updated.toLocaleString()}</p>}</div>
      <StudioStatus title={updated ? 'Last updated at ' + updated.toLocaleTimeString() : undefined} tone={problem ? 'attention' : exam.status !== 'open' ? 'neutral' : updated ? 'success' : 'progress'}>
        {exam.status === 'open' ? (problem ? 'Refresh interrupted' : updated ? 'Live · every 5s' : 'Connecting…') : exam.status === 'draft' ? 'Draft' : 'Final results'}
      </StudioStatus>
    </div>
    <span id="exam-reports" aria-hidden="true" />
    <div className="assessment-tabs" aria-label="Exam results views">
      {tabs.map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => {
        setTab(id);
        if (id === 'standings') standingsPanel.current?.focus({ preventScroll: true });
      }}>{label}</button>)}
    </div>
    {problem && <div className="portal-alert" role="alert">{problem} <button className="portal-button" onClick={() => setRetryVersion((value) => value + 1)}>Retry results</button></div>}
    {!snapshot && !problem && <p className="portal-empty" role="status">Loading exam results…</p>}
    {snapshot && (tab === 'reports' ? <AssessmentReport snapshot={snapshot} studentName={studentName} onStudentChange={setStudentName} /> : <div className="studio-results-layout">
      {tab === 'overview' && <>
        <MetricStrip items={[
          ['Joined', board.length, 'Class roster'],
          ['Submitted', board.length ? `${participants.size} / ${board.length}` : '—', 'With a graded attempt'],
          ['Average score', summary.average == null ? '—' : summary.average + '%', 'Across everyone who joined'],
          ['Awaiting submission', summary.awaiting, 'No graded attempt'],
        ]} />
        <div className="assessment-split studio-chart-grid" id="exam-overview">
          <section className="assessment-analysis-card"><h3>Question performance</h3><p className="assessment-note">See where your class is doing well and where it needs practice.</p>
            <label className="assessment-filter">Show<select value={chartView} onChange={(event) => setChartView(event.target.value)}><option value="marks">Average marks among submissions</option><option value="participation">Participation among joined students</option></select></label>
            <ScoreChart rows={chartView === 'marks' ? questionRows : questionParticipation(snapshot.questions, results, board.length)} />
          </section>
          <section className="assessment-analysis-card"><h3>Score distribution</h3><p className="assessment-note">Share of graded students by mark band, including zero marks.</p><DistributionChart rows={scoreDistribution(board, participants)} />
            {weakest && <div className="assessment-review"><h3>Review next</h3><p>{weakest.label} has the lowest average among submissions ({weakest.value}%).</p></div>}
          </section>
        </div>
      </>}
      <section className="studio-leaderboard-panel" data-active-tab={tab} aria-label="Leaderboard" ref={standingsPanel} tabIndex={-1}>
      <div className="studio-section-heading"><div><h3>Student results</h3><p className="assessment-note">{summary.attempts} graded attempts · Open a report for any student.</p></div><button className="portal-button" onClick={() => { setStudentName(''); setTab('reports'); }}>Open class report</button></div>
      <div className="assessment-table-tools">
        <label>Find a student<input type="search" value={search} onChange={(event) => { setExpanded(false); setSearch(event.target.value); }} placeholder="Search by name" /></label>
        <label>Submission<select value={submissionFilter} onChange={(event) => setSubmissionFilter(event.target.value)}>
          <option value="all">All students</option><option value="submitted">Submitted</option><option value="awaiting">Awaiting submission</option>
        </select></label>
        <label>Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="rank">Rank</option><option value="name">Student name</option>
        </select></label>
        <span role="status">{visible.length} of {board.length} shown · {participants.size} submitted in class</span>
      </div>
      <div className="assessment-table-wrap studio-desktop-table"><table className="assessment-table">
        <thead><tr><th>Rank</th><th>Student</th><th>Points</th><th>Solved</th><th>Status</th><th>Report</th></tr></thead>
        <tbody>{(expanded ? sorted : sorted.slice(0, 8)).map((row) => <tr key={row.user_name}>
          <td><span className="studio-rank">#{row.rank}</span></td><th scope="row">{row.user_name}</th><td><strong>{row.score}</strong> / {row.max_score}</td>
          <td>{row.questions_solved} / {row.questions_total}</td><td><StudioStatus tone={participants.has(row.user_name) ? 'success' : 'attention'}>{participants.has(row.user_name) ? 'Submitted' : 'Awaiting submission'}</StudioStatus></td>
          <td><button className="portal-button" aria-label={`View report for ${row.user_name}`} onClick={() => { setStudentName(row.user_name); setTab('reports'); }}>View report</button></td>
        </tr>)}</tbody>
      </table></div>
      <div className="studio-mobile-only studio-mobile-results">{(expanded ? sorted : sorted.slice(0,8)).map(row => <article className="studio-mobile-result" key={row.user_name}><div className="studio-mobile-result-heading"><strong>#{row.rank} · {row.user_name}</strong><strong>{row.score} / {row.max_score}</strong></div><span>{row.questions_solved} / {row.questions_total} solved · {participants.has(row.user_name) ? "Submitted" : "Awaiting submission"}</span><button type="button" className="portal-button" aria-label={`View report for ${row.user_name}`} onClick={() => {setStudentName(row.user_name);setTab("reports");}}>View report</button></article>)}</div>
      {visible.length > 8 && <button className="portal-button assessment-table-more" onClick={() => setExpanded((value) => !value)}>
        {expanded ? 'Show first 8' : 'View all ' + visible.length + ' students'}
      </button>}
      {!visible.length && <div className="portal-empty">{board.length ? <>
        No students match these filters. <button type="button" className="portal-button" onClick={() => {
          setSearch('');
          setSubmissionFilter('all');
        }}>Clear filters</button>
      </> : 'Students will appear here as they join.'}</div>}
      </section>
    </div>)}
  </section>;
}
