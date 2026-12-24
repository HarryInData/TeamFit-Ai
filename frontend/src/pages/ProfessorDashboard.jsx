import { useCallback, useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/auth';
import { createSession, generateQuestionDraft, getProfessorExams, startExam, closeExam, professorDraftPath, getExamDraft, updateExamDraft, duplicateExam } from '../services/api';
import { emptyQuestion, serializeQuestion, restoreQuestion } from '../services/examAuthoring';
import { percent } from '../services/assessmentReport';
import { draftStatus, examStatus } from '../services/studioStatus';
import useAccountDraft from '../hooks/useAccountDraft';
import StudioLeaders from '../components/assessment/StudioLeaders';
import StudioHero from '../components/assessment/StudioHero';
import StudioIcon from '../components/assessment/StudioIcon';
import DashboardDisplayTools from '../components/assessment/DashboardDisplayTools';
import { AssessmentShell, MetricStrip, ScoreChart, StudioStatus } from '../components/assessment/AssessmentUI';
import QuestionPreview from '../components/assessment/QuestionPreview';
import ExamCommandCenter from '../components/assessment/ExamCommandCenter';
import './ExamPortal.css';
import './AssessmentDashboard.css';
import './AssessmentMobile.css';
import './KineticStudio.css';


export default function ProfessorDashboard() {
  const { user, logout } = useAuth();
  const { hash } = useLocation();
  const view = ['#exam-sessions', '#exam-overview', '#exam-analysis', '#exam-reports'].includes(hash) ? hash.slice(1) : 'overview';
  const [data, setData] = useState(null);
  const [refreshedAt, setRefreshedAt] = useState(0);
  const [editing, setEditing] = useState(null);
  const [copying, setCopying] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [editConflict, setEditConflict] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingQuestion, setGeneratingQuestion] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const draft = useAccountDraft(user?.id, professorDraftPath);
  const title = editing?.title ?? draft.draft?.title ?? '';
  const accessMode = editing?.accessMode ?? draft.draft?.accessMode ?? 'listed';
  const questions = editing?.questions ?? draft.draft?.questions ?? [emptyQuestion()];
  function updateForm(next) {
    if (editing) setEditing({ ...editing, ...next });
    else draft.update({ accessMode, ...next });
  }
  const setTitle = (next) => updateForm({ title: next, questions });
  const setQuestions = (update) => updateForm({ title, questions: update(questions) });
  const [examId, setExamId] = useState('');
  const [liveSummary, setLiveSummary] = useState(null);
  const receiveSummary = useCallback((id, summary) => setLiveSummary({ id, ...summary }), []);
  const [authorQuestion, setAuthorQuestion] = useState(0);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [changing, setChanging] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try { setData(await getProfessorExams()); setRefreshedAt(Date.now()); } catch (err) { setError(err.message); }
    finally { setRefreshing(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  function updateQuestion(index, field, value) {
    setQuestions((current) => current.map((question, i) => i === index ? { ...question, [field]: value } : question));
  }

  function updateTestCase(questionIndex, caseIndex, field, value) {
    setQuestions((current) => current.map((question, index) => index !== questionIndex ? question : {
      ...question,
      testCases: question.testCases.map((testCase, testIndex) => testIndex === caseIndex ? { ...testCase, [field]: value } : testCase),
    }));
  }

  function moveQuestion(from, to) {
    if (to < 0 || to >= questions.length) return;
    setQuestions((current) => {
      const reordered = [...current];
      const [item] = reordered.splice(from, 1);
      reordered.splice(to, 0, item);
      return reordered;
    });
    setAuthorQuestion(to);
  }

  async function generateQuestion(index) {
    const question = questions[index];
    if (!question?.idea?.trim()) {
      setError('Add a short idea for the question you want AI to create.');
      return;
    }
    if ((question.title || question.statement) && !window.confirm('Replace this question and its tests with a new AI draft?')) return;
    setGeneratingQuestion(index);
    setError('');
    try {
      const { question: draft } = await generateQuestionDraft(question.idea.trim(), question.difficulty || 'intermediate');
      setQuestions((current) => current.map((item, i) => i === index ? {
        ...item,
        title: draft.title,
        statement: draft.statement,
        exampleInput: draft.example_input,
        exampleOutput: draft.example_output,
        includeExample: true,
        useExampleAsTest: true,
        extraExamples: [],
        publicTests: [],
        starterCode: draft.starter_code,
        testCases: draft.test_cases.map((testCase) => ({ stdin: testCase.stdin, expectedOutput: testCase.expected_output })),
        maxScore: draft.max_score || 100,
      } : item));
    } catch (err) {
      setError(err.message);
    } finally {
      setGeneratingQuestion(null);
    }
  }

  async function saveExam(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const examQuestions = questions.map(serializeQuestion);
    const invalid = examQuestions.findIndex((item) => item.test_cases.length < 1 || item.test_cases.length > 10);
    if (invalid !== -1) {
      setAuthorQuestion(invalid);
      setError('Each question needs between 1 and 10 public or hidden test cases.');
      setSaving(false);
      return;
    }
    try {
      const created = await (editing ? updateExamDraft(editing.id, title, examQuestions, editing.version, accessMode) : createSession(title, examQuestions, accessMode));
      setExamId(created.session_id);
      setFilter('all');
      setQuery('');
      setCreating(false);
      setNotice(editing ? 'Draft changes saved.' : 'Exam saved as a draft.');
      if (editing) setEditing(null);
      else draft.update(null);
      await refresh();
    } catch (err) {
      setEditConflict(err.code === 'draft_changed' || err.code === 'exam_locked');
      setError(err.message);
    } finally { setSaving(false); }
  }

  async function editExam(id) {
    setError('');
    setLoadingDraft(true);
    try {
      const saved = await getExamDraft(id);
      setEditConflict(false);
      setEditing({ id, title: saved.title, version: saved.version, accessMode: saved.access_mode, questions: saved.questions.map(restoreQuestion) });
      setAuthorQuestion(0);
      setCreating(true);
      window.requestAnimationFrame(() => document.getElementById('exam-authoring')?.scrollIntoView());
    } catch (err) { setError(err.message); }
    finally { setLoadingDraft(false); }
  }

  async function copyExam(id) {
    setError('');
    setCopying(true);
    try {
      const copy = await duplicateExam(id);
      setNotice('Exam duplicated as a new draft.');
      setFilter('draft');
      setQuery('');
      setExamId(copy.session_id);
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setCopying(false); }
  }

  async function changeStatus(session) {
    if (session.status === 'open' && !window.confirm('Close this exam? Students will no longer be able to submit.')) return;
    setError('');
    setChanging(true);
    try {
      await (session.status === 'draft' ? startExam(session.id) : closeExam(session.id));
      setNotice(session.status === 'draft' ? 'Exam published. Students can now join.' : 'Exam closed. Final results are available.');
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setChanging(false); }
  }

  const sessions = data?.sessions || [];
  const activeCount = sessions.filter((session) => session.status === 'open').length;
  const filtered = view === 'overview' ? sessions : sessions.filter((session) => (filter === 'all' || session.status === filter)
    && session.title.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = filtered.find((session) => session.id === examId)
    || filtered.find((session) => session.status === 'open')
    || filtered.find((session) => session.status === 'closed') || filtered[0];

  const sync = draftStatus(draft.status, Boolean(draft.draft));
  function chooseExam(id) {
    setExamId(id);
    setFilter('all');
    setQuery('');
  }
  const unavailable = selected && liveSummary?.id === selected.id && liveSummary.unavailable;
  const currentSummary = !unavailable && selected && selected.status !== 'draft' && liveSummary?.id === selected.id ? liveSummary : null;
  const questionRows = currentSummary?.questionRows || [];
  const viewTitles = {overview: 'Assessment overview', 'exam-sessions': 'Manage exams', 'exam-overview': 'Class analytics', 'exam-analysis': 'Leaderboard', 'exam-reports': 'Reports & marksheets'};
  const viewDescriptions = {overview: 'Create practical exams, follow progress and access class results.', 'exam-sessions': 'Create, publish, share or close practical exams.', 'exam-overview': 'Understand how your students performed in the selected assessment.', 'exam-analysis': 'Compare student marks and open individual results.', 'exam-reports': 'Choose an assessment and download a class or individual marksheet.'};

  const createButton = <button className="portal-button portal-button--primary" disabled={saving || generatingQuestion !== null || loadingDraft} aria-expanded={creating} onClick={() => {
          if (creating && editing && !window.confirm('Close the editor and discard unsaved changes?')) return;
          if (creating) setEditing(null);
          setAuthorQuestion(0);
          setCreating(!creating);
        }}>{creating ? 'Close form' : draft.draft ? 'Resume saved draft' : <><StudioIcon name="create" size={18} />Create exam</>}</button>;
  return (
    <AssessmentShell role="Professor" user={user} logout={logout}
      displayTools={<DashboardDisplayTools role="professor" refreshedAt={refreshedAt} refreshing={refreshing} onRefresh={() => { setRefreshVersion(count => count + 1); refresh(); }} />}
      links={[['overview', 'Overview'], ['exam-sessions', 'Manage exams'], ['exam-overview', 'Class analytics'], ['exam-analysis', 'Leaderboard'], ['exam-reports', 'Reports']]}>
      {view === 'overview' && !creating ? <StudioHero user={user} summary={data
        ? activeCount ? `You have ${activeCount} active ${activeCount === 1 ? 'exam' : 'exams'} and ${data.total_students} ${data.total_students === 1 ? 'student' : 'students'} across your classes.` : 'Create a practical exam or publish a saved draft.'
        : 'Create exams and follow your class results.'}>
        {createButton}
        <Link to="#exam-sessions" className="portal-button">Manage exams <StudioIcon name="open" size={16} /></Link>
      </StudioHero> : <section className="assessment-header" id="overview" data-authoring={creating}>
        <div><h1>{creating ? editing ? 'Edit exam' : 'Create exam' : viewTitles[view]}</h1>
          <p>{creating ? 'Set the questions, examples and grading tests before publishing.' : viewDescriptions[view]}</p></div>
        {createButton}
      </section>}
      {notice && !error && <div className="assessment-notice" role="status">{notice}<button className="portal-button" onClick={() => setNotice('')}>Dismiss</button></div>}
      {error && <div className="portal-alert" role="alert">{error}
        {!data && <button type="button" className="portal-button" disabled={refreshing} onClick={refresh}>Retry</button>}
      </div>}
      {view === 'overview' && !creating && <><MetricStrip progress={[
        percent(activeCount, sessions.length), null, currentSummary?.average,
        currentSummary && percent(currentSummary.submitted.size, currentSummary.joined),
      ]} icons={['tasks', 'students', 'score', 'review']} items={[
        ['Active exams', data ? activeCount : '—', 'Accepting submissions'],
        ['Students', data ? data.total_students : '—', 'Across all exams'],
        ['Class average', currentSummary?.average == null ? '—' : currentSummary.average + '%', selected?.title || 'Awaiting the first grade'],
        ['Submissions', currentSummary?.submitted.size ?? '—', currentSummary ? `Of ${currentSummary.joined} students` : 'Selected exam'],
      ]} />
      {data && !selected && <section className="portal-panel kinetic-start">
        <h2>Your first practical exam</h2>
        <p className="assessment-note">Create an exam, add your questions and test cases, then publish it to get a join code.</p>
      </section>}
      {unavailable && <div className="portal-alert" role="alert">
        Results could not load. <button className="portal-button" onClick={() => setRefreshVersion(count => count + 1)}>Retry results</button>
      </div>}
      {selected && <div className="assessment-split studio-chart-grid">
        <section className="portal-panel kinetic-question-chart">
          <div className="portal-panel-heading">
            <h2>Question performance</h2>
            <Link className="kinetic-more" to="#exam-overview">Class analytics <StudioIcon name="arrow" size={16} /></Link>
          </div>
          <select className="kinetic-exam-select" aria-label="Overview exam" value={selected.id}
            onChange={event => chooseExam(event.target.value)}>
            {sessions.map(exam => <option key={exam.id} value={exam.id}>{exam.title} · {exam.status}</option>)}
          </select>
          {selected.status === 'draft'
            ? <p className="portal-empty">Publish this draft to start collecting answers. <Link className="kinetic-more" to="#exam-sessions" onClick={() => chooseExam(selected.id)}>Manage draft</Link></p>
            : unavailable ? <p className="portal-empty">Question marks are unavailable.</p>
            : <ScoreChart rows={questionRows} empty={currentSummary ? 'Results appear after the first submission.' : 'Loading question scores…'} />}
        </section>
        <StudioLeaders key={selected.id} summary={currentSummary} unavailable={unavailable} exam={selected} />
      </div>}
      </>}

      {!creating && draft.draft && view === 'exam-sessions' && <section className="portal-panel assessment-resume" aria-label="Unfinished exam draft">
        <div><h2>Continue writing your exam</h2><p>{title || 'Untitled exam'} · {questions.length} {questions.length === 1 ? 'question' : 'questions'}</p></div>
        <button className="portal-button portal-button--primary" onClick={() => setCreating(true)}>Resume saved draft</button>
      </section>}
      {creating && !draft.ready && !editing && <p role="status">{draft.status === 'load-error' ? <button className="portal-button" onClick={draft.retry}>Retry loading draft</button> : 'Loading your saved draft…'}</p>}
      {creating && (draft.ready || editing) && <form id="exam-authoring" className="portal-panel portal-form" noValidate onSubmit={(event) => {
        const invalid = [...event.currentTarget.elements].find((field) => field.willValidate && !field.validity.valid);
        if (invalid) {
          event.preventDefault();
          const panel = invalid.closest('[data-question-index]');
          if (panel) setAuthorQuestion(Number(panel.dataset.questionIndex));
          window.requestAnimationFrame(() => invalid.reportValidity());
          return;
        }
        saveExam(event);
      }}>
        <div className="portal-panel-heading"><div><p className="portal-eyebrow">{editing ? 'EXAM DRAFT' : 'NEW EXAM'}</p><h2>{editing ? 'Edit unpublished exam' : 'Set the practical'}</h2></div><StudioStatus announce tone={editing ? 'neutral' : sync.tone}>{editing ? 'Editing unpublished exam' : sync.label}</StudioStatus>{!editing && draft.status === 'save-error' && <button className="portal-button" type="button" onClick={draft.retry}>Retry sync</button>}</div>
        <fieldset disabled={generatingQuestion !== null || saving} className="assessment-authoring-fields">
        <label>Exam title<input required maxLength={120} placeholder="e.g. Data structures practical" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="assessment-filter">Exam access<select value={accessMode} onChange={(event) => updateForm({ title, questions, accessMode: event.target.value })}>
          <option value="listed">Listed for students</option>
          <option value="invite">Invite only</option>
        </select><small>{accessMode === 'invite' ? 'Students need your exam code or link to join.' : 'Any signed-in student can discover and join the published exam.'}</small></label>
        <div className="assessment-authoring-layout">
        <div className="assessment-question-editors">
        {questions.map((question, index) => <fieldset className="portal-question-form" key={index} data-question-index={index} hidden={index !== Math.min(authorQuestion, questions.length - 1)}>
          <legend>Question {index + 1}</legend>
          <div className="portal-ai-question">
            <div><strong>Draft this question with AI</strong><span>Describe the concept; AI will prepare an editable problem, example, starter code, and hidden tests.</span></div>
            <label>Short question idea<textarea rows={2} maxLength={2000} value={question.idea || ''} onChange={(event) => updateQuestion(index, 'idea', event.target.value)} placeholder="e.g. Find the shortest path in a grid with obstacles" /></label>
            <div className="portal-form-columns portal-ai-question-actions">
              <label>Difficulty<select value={question.difficulty || 'intermediate'} onChange={(event) => updateQuestion(index, 'difficulty', event.target.value)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
              <button className="portal-button portal-button--primary" type="button" onClick={() => generateQuestion(index)} disabled={generatingQuestion !== null || saving}>{generatingQuestion === index ? 'Generating question…' : '✨ Generate question'}</button>
            </div>
            <small>Review the generated statement and hidden tests before saving the exam.</small>
          </div>
          <label>Question title<input required maxLength={160} value={question.title} onChange={(event) => updateQuestion(index, 'title', event.target.value)} placeholder="e.g. Pair Sum" /></label>
          <label>Concept assessed <small>Optional · used in student feedback and reports</small><input maxLength={80} value={question.concept} onChange={(event) => updateQuestion(index, 'concept', event.target.value)} placeholder="e.g. Hash maps" /></label>
          <label>Problem description<textarea required maxLength={20000} rows={5} value={question.statement} onChange={(event) => updateQuestion(index, 'statement', event.target.value)} placeholder="Describe the problem, input, output, and constraints." /></label>
          <div className="portal-form-columns">
            <label>Example input<textarea maxLength={10000} rows={3} value={question.exampleInput} onChange={(event) => updateQuestion(index, 'exampleInput', event.target.value)} /></label>
            <label>Example output<textarea maxLength={10000} rows={3} value={question.exampleOutput} onChange={(event) => updateQuestion(index, 'exampleOutput', event.target.value)} /></label>
          </div>
          {(!question.exampleInput && !question.exampleOutput) && <label className="assessment-inline-check"><input type="checkbox" checked={question.includeExample === true}
            onChange={(event) => updateQuestion(index, 'includeExample', event.target.checked)} /> Include an empty example</label>}
          {(question.includeExample || question.exampleInput || question.exampleOutput) && <label className="assessment-inline-check">
            <input type="checkbox" checked={question.useExampleAsTest ?? question.publicTests === undefined}
              onChange={(event) => updateQuestion(index, 'useExampleAsTest', event.target.checked)} /> Run the example as a public test
          </label>}
          <div className="portal-test-cases"><div className="portal-test-cases-heading"><strong>Hidden test cases</strong><span>Inputs and expected output stay private from students.</span></div>
            {question.testCases.map((testCase, caseIndex) => <div className="portal-form-columns portal-test-case" key={caseIndex}>
              <label>Input {caseIndex + 1}<textarea maxLength={10000} rows={3} value={testCase.stdin} onChange={(event) => updateTestCase(index, caseIndex, 'stdin', event.target.value)} /></label>
              <label>Expected output<textarea maxLength={10000} rows={3} value={testCase.expectedOutput} onChange={(event) => updateTestCase(index, caseIndex, 'expectedOutput', event.target.value)} /></label>
              {question.testCases.length > 0 && <button className="portal-button portal-remove-test" type="button" onClick={() => updateQuestion(index, 'testCases', question.testCases.filter((_, i) => i !== caseIndex))}>Remove test case</button>}
            </div>)}
            {!question.testCases.length && <p className="assessment-note">No hidden cases added.</p>}
            <button className="portal-button" type="button" disabled={serializeQuestion(question).test_cases.length >= 10} onClick={() => updateQuestion(index, 'testCases', [...question.testCases, { stdin: '', expectedOutput: '' }])}>＋ Add hidden test case</button>
          </div>
          <label>Starter code<textarea maxLength={16384} rows={4} value={question.starterCode} onChange={(event) => updateQuestion(index, 'starterCode', event.target.value)} placeholder="Optional starter code shown in the editor." /></label>
          <label>Points<input type="number" min="1" max="1000" required value={question.maxScore} onChange={(event) => updateQuestion(index, 'maxScore', event.target.value)} /></label>
          <QuestionPreview question={question} />
        </fieldset>)}
        </div>
        <aside className="assessment-authoring-index" aria-label="Question list"><h3>Question list</h3>
          <p className="assessment-note">{questions.length} questions · {questions.reduce((sum, item) => sum + (Number(item.maxScore) || 0), 0)} points</p>
          {questions.map((item, index) => <button type="button" key={index} className="portal-button" aria-pressed={Math.min(authorQuestion, questions.length - 1) === index} onClick={() => setAuthorQuestion(index)}>{index + 1}. {item.title || 'Untitled question'}</button>)}
          {questions.length > 1 && <div className="assessment-authoring-reorder">
            <button type="button" className="portal-button" disabled={authorQuestion === 0} onClick={() => moveQuestion(authorQuestion, authorQuestion - 1)}>Move up</button>
            <button type="button" className="portal-button" disabled={authorQuestion >= questions.length - 1} onClick={() => moveQuestion(authorQuestion, authorQuestion + 1)}>Move down</button>
          </div>}
          {questions.length > 1 && <button className="portal-button" type="button" onClick={() => {
            const index = Math.min(authorQuestion, questions.length - 1);
            if (!window.confirm('Remove this question from the draft?')) return;
            setQuestions((current) => current.filter((_, i) => i !== index));
            setAuthorQuestion(Math.max(0, index - 1));
          }}>Remove current question</button>}
          <button className="portal-button" type="button" disabled={questions.length >= 20} onClick={() => { setAuthorQuestion(questions.length); setQuestions((current) => [...current, emptyQuestion()]); }}>Add question</button>
          {editing && editConflict && <button className="portal-button" type="button" disabled={loadingDraft} onClick={() => {
            if (window.confirm('Replace these unsaved changes with the latest draft?')) editExam(editing.id);
          }}>{loadingDraft ? 'Loading…' : 'Load latest draft'}</button>}
          <button className="portal-button portal-button--primary" disabled={saving || (Boolean(editing) && editConflict)}>{saving ? 'Saving…' : editing ? 'Save draft changes' : 'Save exam as draft'}</button>
        </aside></div>
        </fieldset>
      </form>}

      <section className="portal-panel assessment-exam-picker" id="exam-sessions" hidden={view === 'overview' && sessions.length > 0}>
        <div className="portal-panel-heading"><h2>{view === 'overview' ? 'Your assessments' : 'Select assessment'}</h2><button className="portal-button" onClick={() => { setRefreshVersion((count) => count + 1); refresh(); }} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh'}</button></div>
        {sessions.length > 1 && <label className="assessment-filter">Find an exam<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title" /></label>}
        <div className="assessment-picker-controls">
          <label>Status<select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">All exams</option><option value="open">Open</option><option value="draft">Draft</option><option value="closed">Closed</option>
          </select></label>
          <label>Exam<select disabled={!filtered.length} value={selected?.id || ''} onChange={(event) => setExamId(event.target.value)}>
            {!filtered.length && <option value="">No exams available</option>}
            {filtered.map((session) => <option key={session.id} value={session.id}>{session.title} · {session.status}</option>)}
          </select></label>
        </div>
        {view === "exam-sessions" && filtered.length > 0 && <div className="studio-mobile-only studio-mobile-results studio-mobile-exams">{filtered.map(exam => <article key={exam.id} className="studio-mobile-result"><div className="studio-mobile-result-heading"><strong>{exam.title}</strong><StudioStatus tone={examStatus(exam.status).tone}>{examStatus(exam.status).label}</StudioStatus></div><span>{exam.member_count} joined · Join code {exam.join_code}</span><div className="studio-mobile-exam-buttons"><button type="button" className="portal-button" onClick={() => setExamId(exam.id)}>{selected?.id === exam.id ? "Selected" : "Manage exam"}</button>{exam.status !== "draft" && <Link className="portal-button" to={exam.status === "closed" ? "#exam-reports" : "#exam-overview"} onClick={() => setExamId(exam.id)}>{exam.status === "closed" ? "View report" : "View results"}</Link>}</div></article>)}</div>}
        {view === 'exam-sessions' && filtered.length > 0 && <div className="assessment-table-wrap studio-desktop-table"><table className="assessment-table"><thead><tr><th>Assessment</th><th>Status</th><th>Students</th><th>Action</th></tr></thead><tbody>{filtered.map(exam => <tr key={exam.id}><th scope="row">{exam.title}</th><td><StudioStatus tone={examStatus(exam.status).tone}>{examStatus(exam.status).label}</StudioStatus></td><td>{exam.member_count} joined</td><td><Link className="portal-button" to={exam.status === 'draft' ? '#exam-sessions' : '#exam-overview'} onClick={() => setExamId(exam.id)}>{exam.status === 'draft' ? 'Manage draft' : 'View results'}</Link></td></tr>)}</tbody></table></div>}
        {selected ? <div className="assessment-exam-actions" data-studio-actions="selected">
          <StudioStatus tone={examStatus(selected.status).tone}>{examStatus(selected.status).label}</StudioStatus>
          <StudioStatus tone="neutral">{selected.access_mode === 'invite' ? 'Invite only' : 'Listed'}</StudioStatus>
          <span>Join code <strong className="assessment-code">{selected.join_code}</strong></span>
          <button className="portal-button" onClick={async () => {
            try { await navigator.clipboard.writeText(selected.join_code); setCopiedCode(selected.join_code); }
            catch { setError('Could not copy the join code. You can select and copy it above.'); }
          }}>{copiedCode === selected.join_code ? 'Copied' : 'Copy join code'}</button>
          {selected.status === 'open' && <button className="portal-button" onClick={async () => {
            const url = new URL('/join/' + encodeURIComponent(selected.join_code), window.location.origin);
            try { await navigator.clipboard.writeText(url.href); setCopiedCode(url.href); }
            catch { setError('Could not copy the link. Share the join code instead.'); }
          }}>{copiedCode.endsWith('/join/' + selected.join_code) ? 'Link copied' : 'Copy join link'}</button>}
          <button className="portal-button" disabled={copying || changing || creating} onClick={() => copyExam(selected.id)}>{copying ? 'Duplicating…' : 'Duplicate exam'}</button>
          {selected.status === 'draft' && <button className="portal-button" disabled={loadingDraft || changing || creating} onClick={() => editExam(selected.id)}>{loadingDraft ? 'Opening…' : 'Edit draft'}</button>}
          {selected.status !== 'closed' && <button className={`portal-button ${selected.status === 'draft' ? 'portal-button--primary' : ''}`} disabled={changing || loadingDraft || Boolean(editing)} onClick={() => changeStatus(selected)}>
            {changing ? 'Updating…' : selected.status === 'draft' ? 'Publish exam' : 'Close exam'}
          </button>}
        </div> : <p className="portal-empty">{data ? (sessions.length ? 'No exams match these filters.' : 'Create an exam to start collecting results.') : error ? 'Exam sessions could not be loaded.' : 'Loading exam sessions…'}</p>}
      </section>
      {selected && !(selected.status === 'draft' && view === 'overview') && <div hidden={view === 'overview' || view === 'exam-sessions'}><ExamCommandCenter key={selected.id} exam={selected} onSummary={receiveSummary} refreshVersion={refreshVersion} /></div>}
    </AssessmentShell>
  );
}
