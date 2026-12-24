import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/auth';
import { getStudentDashboard, joinSession, getLeaderboard } from '../services/api';
import StudioTrend from '../components/assessment/StudioTrend';
import StudioHero from '../components/assessment/StudioHero';
import StudioIcon from '../components/assessment/StudioIcon';
import DashboardDisplayTools from '../components/assessment/DashboardDisplayTools';
import { AssessmentShell, MetricStrip } from '../components/assessment/AssessmentUI';
import { filterQuestionResults, questionsToReview } from '../services/studentReview';
import { gradedHistory, scoreReadings } from '../services/gradeHistory';
import { percent } from '../services/assessmentReport';
import './ExamPortal.css';
import './AssessmentDashboard.css';
import './AssessmentMobile.css';
import './KineticStudio.css';

export default function StudentDashboard() {
  const { user, logout, sessionId, setSession } = useAuth();
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const inviteCode = searchParams.get('join')?.slice(0, 40).toUpperCase() || '';
  useEffect(() => {
    if (inviteCode && !hash) navigate({pathname, search, hash:'#open-exams'}, {replace:true});
  }, [inviteCode, hash, navigate, pathname, search]);
  const [data, setData] = useState(null);
  const [refreshedAt, setRefreshedAt] = useState(0);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [loadingExam, setLoadingExam] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const selectedExamId = searchParams.get('marks') || '';
  const [questionScope, setQuestionScope] = useState(null);
  const [historyScope, setHistoryScope] = useState('graded');
  const [examQuery, setExamQuery] = useState('');
  const [onlyJoined, setOnlyJoined] = useState(false);
  const [rankSnapshot, setRankSnapshot] = useState(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try { setData(await getStudentDashboard()); setRefreshedAt(Date.now()); } catch (err) { setError(err.message); }
    finally { setRefreshing(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function enterExam(codeOrId, questionId) {
    setLoadingExam(codeOrId);
    setError('');
    try {
      const joined = await joinSession(codeOrId);
      if (inviteCode) setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.delete('join');
        return next;
      }, { replace: true });
      setSession(joined.session_id, joined.join_code);
      navigate(workspaceLocation(questionId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingExam('');
    }
  }

  function workspaceLocation(questionId) {
    return questionId ? '/workspace?' + new URLSearchParams({ question: questionId }) : '/workspace';
  }

  function reviewClosedExam(exam, questionId) {
    setSession(exam.id, '');
    navigate(workspaceLocation(questionId));
  }

  const exams = data?.exams || [];
  const submissions = data?.submissions || [];
  const available = data?.open_exams || [];
  const joinedIds = new Set(exams.map((exam) => exam.id));
  const visibleExams = available.filter((exam) => (!onlyJoined || joinedIds.has(exam.id))
    && (exam.title + ' ' + exam.created_by).toLowerCase().includes(examQuery.trim().toLowerCase()));
  const graded = gradedHistory(exams, submissions);
  const gradedExamIds = new Set(graded.map(exam => exam.id));
  const completedExams = graded.filter(exam => exam.status === 'closed');
  const attempts = submissions.reduce((sum, row) => sum + row.attempts, 0);
  const passed = submissions.reduce((sum, row) => sum + row.passed_tests, 0);
  const gradedTests = submissions.reduce((sum, row) => sum + row.total_tests, 0);
  const mostRecentGraded = graded[0];
  const resumable = exams.find((exam) => exam.status === 'open' && exam.id === sessionId) || exams.find((exam) => exam.status === 'open');
  const selected = exams.find((exam) => exam.id === selectedExamId)
    || (gradedExamIds.has(resumable?.id) ? resumable : mostRecentGraded) || exams[0];
  const needsPractice = new Set(submissions.filter(row =>
    row.total_tests > 0 && row.passed_tests < row.total_tests
  ).map(row => row.session_id));
  const reviewExam = graded.find(exam => needsPractice.has(exam.id)) || mostRecentGraded;
  const selectedResults = submissions.filter((row) => row.session_id === selected?.id);
  const practiceRows = submissions.filter(row => row.session_id === reviewExam?.id);
  const reviewQueue = questionsToReview(practiceRows);
  const [focus] = questionsToReview(selectedResults);
  const resultFilter = selected && questionScope?.id === selected.id ? questionScope.value : 'all';
  const visibleResults = filterQuestionResults(selectedResults, resultFilter);
  const rankExam = resumable || mostRecentGraded;
  const rankExamId = rankExam?.id;
  const showRank = !['#performance', '#marks-report', '#open-exams'].includes(hash);
  useEffect(() => {
    if (!rankExamId || !showRank) return;
    const controller = new AbortController();
    let timer;
    async function readRank() {
      try {
        const snapshot = await getLeaderboard(rankExamId, controller.signal);
        if (!controller.signal.aborted) setRankSnapshot({id: rankExamId, rows: snapshot.leaderboard || []});
      } catch {
        if (!controller.signal.aborted) setRankSnapshot({id: rankExamId, rows: [], failed: true});
      } finally {
        if (resumable && !controller.signal.aborted) timer = window.setTimeout(tick, 30000);
      }
    }
    function tick() {
      if (document.hidden) timer = window.setTimeout(tick, 30000);
      else readRank();
    }
    readRank();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [rankExamId, refreshedAt, showRank, resumable]);
  const ranked = rankExamId && rankSnapshot?.id === rankExamId ? rankSnapshot.rows : [];
  const rankMessage = !rankExamId ? 'Join an exam for class results'
    : rankSnapshot?.id !== rankExamId ? 'Loading class rank…'
      : rankSnapshot.failed ? 'Rank unavailable · Refresh to retry' : 'Awaiting class results';
  const myRank = ranked.find(row => row.user_name === user?.name);
  const solved = rankExam ? submissions.filter(row =>
    row.session_id === rankExam.id && row.total_tests > 0 && row.passed_tests === row.total_tests
  ).length : null;
  const rankMark = rankExam && gradedExamIds.has(rankExam.id) ? percent(rankExam.earned_score, rankExam.possible_score) : null;

  const allScores = scoreReadings(historyScope === 'closed' ? completedExams : graded);
  const historyRows = allScores.slice(0, 12).reverse();

  return <AssessmentShell role="Student" user={user} logout={logout}
    displayTools={<DashboardDisplayTools role="student" refreshedAt={refreshedAt} refreshing={refreshing} onRefresh={refresh} />}
    links={[['overview', 'Overview'], ['open-exams', 'Practical exams'], ['performance', 'My performance'], ['marks-report', 'Marks & results']]}>
    <StudioHero user={user} summary={!data ? 'Your practical exams and marks in one place.' : resumable
      ? `You’ve solved ${solved} of ${resumable.questions_total} questions in ${resumable.title}.`
      : available.length ? `${available.length} practical ${available.length === 1 ? 'exam is' : 'exams are'} open for you to join.`
        : 'Enter an exam code to join your class.'}>
      {resumable && <button className="portal-button portal-button--primary" disabled={Boolean(loadingExam)} onClick={() => enterExam(resumable.id)}>
        <StudioIcon name="code" />{loadingExam === resumable.id ? 'Opening…' : 'Resume coding'}<StudioIcon name="arrow" size={17} />
      </button>}
      <Link className={'portal-button' + (resumable ? '' : ' portal-button--primary')} to={{pathname, search, hash:'#open-exams'}}
        onClick={() => window.requestAnimationFrame(() => document.getElementById('exam-invite-input')?.focus())}>
        <StudioIcon name="join" size={17} />Join exam
      </Link>
    </StudioHero>
    {error && <div className="portal-alert" role="alert">{error}
      {!data && <button type="button" className="portal-button" disabled={refreshing} onClick={refresh}>Retry</button>}
    </div>}
    {['#open-exams', '#marks-report', '#performance'].includes(hash) && <header className="assessment-header kinetic-study-title">
      <h1>{{'#open-exams': 'Practical exams', '#performance': 'My performance', '#marks-report': 'Marks & results'}[hash] || 'Overview'}</h1>
    </header>}
    <MetricStrip progress={[percent(completedExams.length, exams.length), rankMark, null,
      rankExam ? percent(solved, rankExam.questions_total) : null]} icons={['exams', 'score', 'trophy', 'solved']} items={[
      ['Exams joined', data ? exams.length : '—', `${completedExams.length} graded & closed`],
      [resumable ? 'Current mark' : 'Most recent mark', rankMark == null ? '—' : rankMark + '%', rankExam?.title || 'Awaiting your first grade'],
      [resumable ? 'Class rank' : 'Final rank', myRank ? '#' + myRank.rank : '—', myRank && ranked.length ? `Out of ${ranked.length} ${ranked.length === 1 ? 'student' : 'students'}` : rankMessage],
      ['Questions solved', solved == null ? '—' : `${solved} / ${rankExam.questions_total}`, solved == null ? 'Awaiting an exam' : 'All tests passed'],
    ]} />
    <div className="assessment-split studio-student-progress">
    <StudioTrend title="Score history" rows={historyRows}
      footer={allScores.length > 12 && <p className="portal-empty">Showing your latest 12 grades. {hash === '#performance'
        ? 'All results are listed below.' : <Link to={{pathname, search, hash:'#performance'}}>See full history</Link>}</p>}
      subtitle={historyScope === 'closed' ? 'Final marks from completed exams' : 'Latest grades, including open exams'}
      empty={historyScope === 'closed' ? 'Completed practicals appear here once graded.' : 'Your scores will appear after your first graded submission.'}>
      <select aria-label="Score history range" value={historyScope} onChange={event => setHistoryScope(event.target.value)}>
        <option value="graded">All graded exams</option><option value="closed">Closed exams</option>
      </select>
    </StudioTrend>

    <section className="portal-panel kinetic-practice" aria-label="Review next">
      <div className="portal-panel-heading"><h2>Recommended practice</h2>
        <Link className="kinetic-more" to={{pathname, search: reviewExam ? '?' + new URLSearchParams({marks: reviewExam.id}) : search, hash:'#marks-report'}}>View all <StudioIcon name="arrow" size={15} /></Link>
      </div>
      {reviewExam && <p className="assessment-note">{reviewExam.title}</p>}
      {reviewQueue.length ? <ul className="assessment-review-queue">{reviewQueue.slice(0, 3).map((row) => <li key={row.question_id}>
        <span className="kinetic-practice-icon"><StudioIcon name="practice" size={21} /></span>
        <div><strong>{row.question_title}</strong><span>{[row.concept, `${row.passed_tests}/${row.total_tests} tests passed`].filter(Boolean).join(' · ')}</span></div>
        {reviewExam && <button type="button" className="kinetic-icon" aria-label={'Review ' + row.question_title} disabled={Boolean(loadingExam)} onClick={() => reviewExam.status === 'open' ? enterExam(row.session_id, row.question_id) : reviewClosedExam(reviewExam, row.question_id)}><StudioIcon name="next" size={18} /></button>}
      </li>)}</ul> : <p className="assessment-note">{practiceRows.length && practiceRows.every(row => row.total_tests > 0 && row.passed_tests === row.total_tests)
        ? 'All submitted questions passed every test.' : 'Submit a solution to see which questions need more practice.'}</p>}
    </section>
    </div>

    {hash === '#performance' && allScores.length > 0 && <section className="portal-panel kinetic-timeline">
      <div className="portal-panel-heading">
        <h2>Exam history</h2>
        <span className="assessment-note">{allScores.length} graded</span>
      </div>
      <ol>{allScores.map(row => <li key={row.id}>
        <Link to={{ pathname, search: '?' + new URLSearchParams({marks: row.id}), hash: '#marks-report' }}>
          <span><strong>{row.label}</strong><small>{row.detail}
            {Number.isFinite(Date.parse(row.submittedAt)) && <time dateTime={row.submittedAt}>
              {' · '}{new Date(row.submittedAt).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'})}
            </time>}
          </small></span>
          <strong>{row.value}%</strong>
          <StudioIcon name="next" size={17} />
        </Link>
      </li>)}</ol>
    </section>}

    <section className="portal-panel" id="open-exams">
      <div className="portal-panel-heading"><h2>Practical exams</h2><button className="portal-button" onClick={refresh} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh'}</button></div>
      {inviteCode && <div className="assessment-invite"><div><strong>Exam invitation</strong><p className="assessment-note">Join with code {inviteCode}.</p></div><button type="button" className="portal-button portal-button--primary" disabled={Boolean(loadingExam)} onClick={() => enterExam(inviteCode)}>Join invited exam</button></div>}
      <form className="portal-join-form" onSubmit={(event) => { event.preventDefault(); if (joinCode.trim() && !loadingExam) enterExam(joinCode.trim().toUpperCase()); }}>
        <input id="exam-invite-input" aria-label="Exam code" aria-describedby="exam-invite-help" placeholder="Enter your exam code" maxLength={40} value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} />
        <button className="portal-button portal-button--primary" disabled={!joinCode.trim() || Boolean(loadingExam)}>{loadingExam === joinCode.trim() && loadingExam ? 'Joining…' : 'Join by code'}</button>
      </form>
      <p className="assessment-note" id="exam-invite-help">Enter the code your professor shared to join an invite-only exam.</p>
      {available.length > 1 && <label className="assessment-filter">Find an open exam<input type="search" value={examQuery} onChange={(event) => setExamQuery(event.target.value)} placeholder="Search by exam or professor" /></label>}
      {available.length > 0 && <label className="assessment-check"><input type="checkbox" checked={onlyJoined} onChange={(event) => setOnlyJoined(event.target.checked)} /> My joined exams only</label>}
      <div className="portal-list">
        {visibleExams.map((exam) => <article className="portal-row" key={exam.id}>
          <div><h3>{exam.title}</h3><p>{exam.created_by} · {exam.member_count} joined{exam.access_mode === 'invite' ? ' · Invite only' : ''}</p></div>
          <button className="portal-button" disabled={Boolean(loadingExam)} onClick={() => enterExam(exam.id)}>
            {loadingExam === exam.id ? 'Joining…' : joinedIds.has(exam.id) ? 'Resume exam' : 'Join exam'}
          </button>
        </article>)}
        {available.length > 0 && !visibleExams.length && <p className="portal-empty">No exams match your filters.</p>}
        {!available.length && <p className="portal-empty">{data ? 'No exams are open right now.' : error ? 'Exams could not be loaded.' : 'Loading exams…'}</p>}
      </div>
      <div className="studio-mobile-only studio-past-exams"><h3>Previous exams</h3>{completedExams.length ? completedExams.map(exam => <article key={exam.id} className="studio-mobile-result"><strong>{exam.title}</strong><span>{exam.earned_score} / {exam.possible_score} marks · Closed</span><button type="button" className="portal-button" onClick={() => {const params=new URLSearchParams(search);params.set("marks",exam.id);navigate({pathname,search:"?"+params.toString(),hash:"#marks-report"});}}>Review results</button></article>) : <p className="portal-empty">Completed assessments will appear here.</p>}</div>
    </section>

    <section className="portal-panel" id="marks-report" aria-busy={refreshing}>
      <div className="portal-panel-heading"><h2>Marks and test results</h2></div>
      <p className="assessment-note">{attempts} graded attempts · {gradedTests ? `${passed} / ${gradedTests} tests passed on best attempts` : 'No graded tests yet'}</p>
      <div className="assessment-picker-controls">
        <label>Exam<select value={selected?.id || ''} disabled={!exams.length} onChange={(event) => { const params = new URLSearchParams(search); params.set("marks", event.target.value); navigate({pathname,search:"?"+params.toString(),hash}, {replace:true,preventScrollReset:true}); }}>
          {!exams.length && <option value="">No exams joined</option>}
          {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.title}</option>)}
        </select></label>
      </div>
      {selected?.status === 'closed' && <button className="portal-button assessment-table-more" onClick={() => reviewClosedExam(selected)}>Open read-only workspace</button>}
      {selected && <p className="assessment-report-summary">
        {selected.status === 'open' ? 'In progress' : 'Closed'} · {selectedResults.length ? `${selected.earned_score} / ${selected.possible_score} points` : 'No graded submissions'}
        {selected.questions_total > 0 && ` · ${selectedResults.length} of ${selected.questions_total} questions submitted`}
      </p>}
      {focus && <div className="assessment-review"><h3>What to review</h3>
        <p><strong>{focus.concept || focus.question_title}</strong> · {focus.passed_tests}/{focus.total_tests} tests passed for {focus.question_title}. {selected?.status === 'open' ? 'Review the problem and rerun its examples.' : 'Reopen the question to review the problem and examples.'}</p>
      </div>}
      {selectedResults.length > 0 && <label className="assessment-filter">Question results<select value={resultFilter} onChange={(event) => setQuestionScope({id: selected.id, value: event.target.value})}>
        <option value="all">All graded questions</option><option value="review">Needs practice</option><option value="solved">All tests passed</option>
      </select></label>}
      {visibleResults.length ? <><div className="assessment-table-wrap studio-desktop-table"><table className="assessment-table">
        <thead><tr><th>Question</th><th>Concept</th><th>Points</th><th>Tests passed</th><th>Attempts</th><th>Workspace</th></tr></thead>
        <tbody>{visibleResults.map((row) => <tr key={row.question_id}>
          <th scope="row">{row.question_title}</th><td>{row.concept || '—'}</td>
          <td>{row.score} / {row.max_score}</td><td>{row.passed_tests} / {row.total_tests}</td><td>{row.attempts}</td>
          <td><button type="button" className="portal-button" disabled={Boolean(loadingExam)} aria-label={`Open ${row.question_title} in the workspace`} onClick={() => {
            if (selected.status === 'open') enterExam(selected.id, row.question_id);
            else reviewClosedExam(selected, row.question_id);
          }}>{selected.status === 'open' ? 'Open' : 'Review'}</button></td>
        </tr>)}</tbody>
      </table></div><div className="studio-mobile-only studio-mobile-results">{visibleResults.map(row => <article key={row.question_id} className="studio-mobile-result"><strong>{row.question_title}</strong><span>{row.concept || "General"} · {row.score} / {row.max_score} points</span><span>{row.passed_tests} / {row.total_tests} tests passed · {row.attempts} attempts</span><button type="button" className="portal-button" disabled={Boolean(loadingExam)} onClick={() => selected.status === "open" ? enterExam(selected.id,row.question_id) : reviewClosedExam(selected,row.question_id)}>{selected.status === "open" ? "Open question" : "Review question"}</button></article>)}</div></> : <p className="portal-empty">{selectedResults.length ? 'No questions match this filter.' : 'Submit a solution for grading to see the question breakdown.'}</p>}
    </section>
  </AssessmentShell>;
}
