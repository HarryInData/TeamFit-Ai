import { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/auth';
import { useTheme } from '../context/useTheme';
import { getStudentWorkspace, runExamQuestion, studentDraftPath } from '../services/api';
import { StudioStatus } from '../components/assessment/AssessmentUI';
import { draftStatus, examStatus } from '../services/studioStatus';
import useAccountDraft from '../hooks/useAccountDraft';
import { getWorkspacePosition, saveWorkspacePosition } from '../services/workspacePosition';
import LANGUAGES from '../config/languages';
import ThemeToggle from '../components/ThemeToggle';
import './Workspace.css';

const panes = [['problem', 'Problem'], ['editor', 'Code'], ['standings', 'Leaderboard']];
const resultTabs = [['tests', 'Test results'], ['output', 'Console'], ['errors', 'Errors']];

function previousDraft(key) {
  try { return JSON.parse(localStorage.getItem('teamfit_exam_drafts') || '{}')?.[key]; }
  catch { return undefined; }
}

function ConsoleResult({ result, tab, running }) {
  if (running) return <p className="bench-muted">{running === 'submit' ? 'Grading submission…' : 'Running public tests…'}</p>;
  if (!result) return <p className="bench-muted">Run public tests to see output and diagnostics here.</p>;
  if (result.error) return <p className="bench-error">{result.error}</p>;
  if (tab === 'output') return <pre>{result.stdout || 'No output on stdout.'}</pre>;
  if (tab === 'errors') {
    const failures = (result.test_results || []).filter((test) => !test.passed);
    const diagnostics = failures.map((test) =>
      `Test ${test.case} · ${test.error_type || test.status}\n${[test.error_summary, test.stderr].filter(Boolean).join('\n')}`
    ).join('\n\n');
    return <pre>{diagnostics || result.stderr || 'No diagnostics for public tests.'}</pre>;
  }
  return <>
    <div className="bench-verdict" data-passed={result.status === 'Accepted'}>
      <strong>{result.status}</strong>
      <span>{result.passed_tests}/{result.total_tests} cases passed {result.submitted && `· ${result.score}/${result.max_score} points`}</span>
    </div>
    {(result.test_results || []).map((test) => <div className="bench-case" key={test.case}>
      <span>Public test {test.case}</span>
      <b>{test.passed ? 'Passed' : test.status || 'Failed'}</b>
    </div>)}
    {result.submitted && <p className="bench-muted">Private test cases are included in the grade summary.</p>}
    {result.test_results?.some((test) => test.truncated) && <p className="bench-muted">Output was shortened.</p>}
  </>;
}

export default function Workspace() {
  const { sessionId, user } = useAuth();
  return <ExamWorkspace key={user?.id + ':' + sessionId} sessionId={sessionId} />;
}

function ExamWorkspace({ sessionId }) {
  const { user } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [snapshot, setSnapshot] = useState(null);
  const [syncError, setSyncError] = useState('');
  const [initialPosition] = useState(() => getWorkspacePosition(user?.id, sessionId));
  const [searchParams] = useSearchParams();
  const [questionId, setQuestionId] = useState(searchParams.get('question') || initialPosition.questionId || '');
  const [language, setLanguage] = useState(() => LANGUAGES.find(({ id }) => id === initialPosition.languageId) || LANGUAGES[0]);
  const [mobilePane, setMobilePane] = useState('problem');
  const [consoleTab, setConsoleTab] = useState('tests');
  const [editorFontSize, setEditorFontSize] = useState([12, 14, 16, 18].includes(initialPosition.editorFontSize) ? initialPosition.editorFontSize : 14);
  const [wrapCode, setWrapCode] = useState(initialPosition.wrapCode === true);
  const [consoleOpen, setConsoleOpen] = useState(initialPosition.consoleOpen !== false);
  const [submissionScope, setSubmissionScope] = useState('all');
  const [sideTab, setSideTab] = useState('rank');
  const [hideStandings, setHideStandings] = useState(initialPosition.hideStandings === true);
  const [running, setRunning] = useState('');
  const [results, setResults] = useState({});
  const runLock = useRef(false);
  const command = useRef(null);
  const reload = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let loading = false;
    let closed = false;
    async function poll() {
      if (loading || controller.signal.aborted) return;
      loading = true;
      window.clearTimeout(timer);
      try {
        const data = await getStudentWorkspace(sessionId, controller.signal);
        if (!controller.signal.aborted) {
          setSnapshot(data);
          closed = data.status === 'closed';
          setSyncError('');
        }
      } catch (error) {
        if (!controller.signal.aborted) setSyncError(error.message);
      } finally {
        loading = false;
        if (!controller.signal.aborted && !closed) timer = window.setTimeout(tick, 5000);
      }
    }
    function tick() {
      if (document.hidden) timer = window.setTimeout(tick, 5000);
      else poll();
    }
    reload.current = poll;
    poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [sessionId]);

  const questions = snapshot?.questions || [];
  const active = questions.find((q) => q.id === questionId) || questions[0];
  const leaderboard = snapshot?.leaderboard || [];
  const me = leaderboard.find((student) => student.user_name === user?.name);
  const enabled = snapshot?.status === 'open';
  const maxPoints = questions.reduce((sum, q) => sum + q.max_score, 0);
  const index = questions.indexOf(active);
  useEffect(() => {
    if (active?.id && user?.id) saveWorkspacePosition(user.id, sessionId, {
      questionId: active.id, languageId: language.id, wrapCode, consoleOpen, hideStandings, editorFontSize,
    });
  }, [active?.id, language.id, user?.id, sessionId, wrapCode, consoleOpen, hideStandings, editorFontSize]);
  const resultKey = active?.id + ':' + language.id;
  const draft = useAccountDraft(user?.id, active ? studentDraftPath(sessionId, active.id, language.id) : '', enabled);
  const starter = language.id === LANGUAGES[0].id ? active?.starter_code || '' : '';
  const code = draft.draft ?? previousDraft(user?.id + ':' + sessionId + ':' + resultKey) ?? starter;
  const output = results[resultKey];
  const sync = draftStatus(draft.status, draft.draft !== null);
  const stage = examStatus(snapshot?.status);
  const attempts = (snapshot?.submissions || []).filter((attempt) => submissionScope === 'all' || attempt.question_id === active?.id);

  async function run(submit) {
    if (!active || !enabled || !draft.ready || runLock.current) return;
    setConsoleTab('tests');
    setConsoleOpen(true);
    setMobilePane('editor');
    if (!code.trim()) {
      setResults((all) => ({ ...all, [resultKey]: { error: 'Write your solution first.' } }));
      return;
    }
    runLock.current = true;
    setRunning(submit ? 'submit' : 'run');
    try {
      const result = await runExamQuestion(sessionId, active.id, code, language.id, submit);
      setResults((all) => ({ ...all, [resultKey]: result }));
      if (!submit && result.test_results?.some((test) => test.stderr || (test.error_type && !test.passed))) {
        setConsoleTab('errors');
      }
      if (submit) {
        setSideTab('history');
        await reload.current?.();
      }
    } catch (error) {
      setResults((all) => ({ ...all, [resultKey]: { error: error.message } }));
      if (error.code === 'exam_closed') await reload.current?.();
    } finally {
      runLock.current = false;
      setRunning('');
    }
  }

  useEffect(() => { command.current = () => run(false); });

  return <main className="coding-bench">
    <header className="bench-header">
      <div className="bench-heading">
        <button className="bench-button" onClick={() => navigate('/session')}>← Dashboard</button>
        <div><strong>{snapshot?.title || 'Coding workspace'}</strong>{snapshot && <StudioStatus tone={stage.tone}>{stage.label}</StudioStatus>}</div>
      </div>
      <div className="bench-actions">
        <ThemeToggle inline />
        <button className="bench-button" disabled={!enabled || !active || !draft.ready || Boolean(running)} onClick={() => run(false)} title="Ctrl or Cmd + Enter">{running === 'run' ? 'Running…' : 'Run public tests'}</button>
        <button className="bench-button bench-primary" disabled={!enabled || !active || !draft.ready || Boolean(running)} onClick={() => run(true)}>{running === 'submit' ? 'Submitting…' : 'Submit solution'}</button>
      </div>
    </header>

    <div className="bench-navigation">
      <nav aria-label="Exam questions">
        {questions.map((q, i) => <button key={q.id} className="bench-question" aria-pressed={active?.id === q.id}
          disabled={Boolean(running)} onClick={() => { setQuestionId(q.id); setConsoleTab('tests'); }}>
          <span>{i + 1} · {q.title}</span><small>
            {snapshot.question_scores[q.id] === q.max_score && <span aria-label="Full marks">✓ </span>}
            {snapshot.question_scores[q.id] ?? '—'} / {q.max_score}
          </small>
        </button>)}
      </nav>
      <span className="bench-score">Score <strong>{me?.score ?? '—'} / {maxPoints}</strong></span>
      <button className="bench-button bench-toggle" aria-pressed={!hideStandings} onClick={() => setHideStandings(!hideStandings)}>{hideStandings ? 'Show standings' : 'Hide standings'}</button>
    </div>

    <nav className="bench-mobile" aria-label="Workspace panels">{panes.map(([id, label]) =>
      <button key={id} aria-pressed={mobilePane === id} onClick={() => setMobilePane(id)}>{label}</button>
    )}</nav>

    {(syncError || snapshot?.status === 'closed') && <div className="bench-banner" role="status">
      {syncError || 'This exam has closed. You can still review your solution and results.'}
      {syncError && <button className="bench-button" onClick={() => reload.current?.()}>Retry</button>}
    </div>}

    <div className="bench-grid" data-pane={mobilePane} data-hide-standings={hideStandings}>
      <section className="bench-pane bench-problem">
        <div className="bench-pane-title"><h2>Problem</h2>{active && <small>{index + 1} of {questions.length}</small>}</div>
        <div className="bench-scroll">
          {active ? <>
            <h1>{active.title}</h1>
            <p className="bench-muted">{[active.concept, active.max_score + ' points'].filter(Boolean).join(' · ')}</p>
            <p className="bench-statement">{active.statement}</p>
            {active.examples.map((example, i) => <div className="bench-example" key={i}>
              <h3>Example {i + 1}</h3>
              <div><strong>Input</strong><pre>{example.input}</pre><strong>Output</strong><pre>{example.output}</pre></div>
              {example.explanation && <p>{example.explanation}</p>}
            </div>)}
          </> : <p className="bench-muted">{syncError ? 'Questions could not be loaded.' : snapshot ? 'There are no questions in this exam.' : 'Loading questions…'}</p>}
        </div>
      </section>

      <section className="bench-pane bench-editor">
        <div className="bench-pane-title">
          <h2>Code editor</h2>
          <label><span className="bench-sr">Language</span><select value={language.id} disabled={Boolean(running)} onChange={(event) => setLanguage(LANGUAGES.find((item) => item.id === Number(event.target.value)))}>
            {LANGUAGES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label><span className="bench-sr">Editor font size</span><select value={editorFontSize} onChange={(event) => setEditorFontSize(Number(event.target.value))}>
            {[12, 14, 16, 18].map((size) => <option key={size} value={size}>{size} px</option>)}
          </select></label>
          <button className="bench-button" aria-pressed={wrapCode} onClick={() => setWrapCode((value) => !value)}>Wrap lines</button>
          <button className="bench-button" disabled={!active || !draft.ready || Boolean(running) || !enabled} onClick={() => {
            if (window.confirm('Replace this draft with the starter code?')) {
              draft.update(starter);
              setResults((all) => ({ ...all, [resultKey]: undefined }));
            }
          }}>Reset draft</button>
        </div>
        <div className="bench-monaco">{active && !draft.ready ? <div className="bench-scroll">{draft.status === 'load-error' ? <button className="bench-button" onClick={draft.retry}>Retry loading saved code</button> : 'Loading saved code…'}</div> : active && <Editor key={resultKey} height="100%" language={language.monaco}
          value={code} theme={theme === 'dark' ? 'vs-dark' : 'vs'} onChange={(value) => draft.update(value ?? '')}
          onMount={(editor, monaco) => editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => command.current?.())}
          options={{ ariaLabel: 'Solution code', readOnly: !enabled || Boolean(running), fontSize: editorFontSize, minimap: { enabled: false }, wordWrap: wrapCode ? 'on' : 'off', scrollBeyondLastLine: false, padding: { top: 14 }, automaticLayout: true }} />}</div>
        <section className="bench-console" data-collapsed={!consoleOpen} aria-label="Execution results">
          <div className="bench-tabs">{resultTabs.map(([id, label]) => <button key={id} aria-pressed={consoleTab === id} onClick={() => { setConsoleTab(id); setConsoleOpen(true); }}>{label}</button>)}

            {draft.status === 'save-error' && <button onClick={draft.retry}>Retry sync</button>}
            <button className="bench-console-toggle" onClick={() => setConsoleOpen((value) => !value)} aria-expanded={consoleOpen}>{consoleOpen ? 'Collapse' : 'Expand'}</button>
          </div>
          {consoleOpen && <div className="bench-scroll" aria-live="polite"><ConsoleResult result={output} tab={consoleTab} running={running} /></div>}
        </section>
      </section>

      <aside className="bench-pane bench-standings">
        <div className="bench-pane-title"><h2>{sideTab === 'rank' ? 'Leaderboard' : 'Submission history'}</h2>
          <small>{sideTab === 'rank' ? leaderboard.length + ' joined' : 'Latest 20'}</small></div>
        <div className="bench-tabs">{[['rank', 'Standings'], ['history', 'My submissions']].map(([id, label]) =>
          <button key={id} aria-pressed={sideTab === id} onClick={() => setSideTab(id)}>{label}</button>
        )}</div>
        <div className="bench-scroll">
          {sideTab === 'rank' ? <>
            <p className="bench-muted">{syncError ? 'Showing last available scores' : enabled ? 'Updates every 5 seconds' : 'Saved scores'}</p>
            {me && <p className="bench-own-score"><strong>Your rank #{me.rank}</strong><span>{me.score} / {me.max_score} points</span></p>}
            {leaderboard.length ? <ol className="bench-ranks">{leaderboard.map((student) => <li key={student.user_name} data-self={student.user_name === user?.name}>
              <span>#{student.rank}</span><strong>{student.user_name}{student.user_name === user?.name && <small> You</small>}</strong><b>{student.score}</b>
            </li>)}</ol> : <p className="bench-muted">No students in the standings yet.</p>}
          </> : <><label className="bench-history-filter">Show <select value={submissionScope} onChange={(event) => setSubmissionScope(event.target.value)}>
            <option value="all">All questions</option><option value="current">Current question</option>
          </select></label>{attempts.length ? <ul className="bench-history">{attempts.map((attempt) => <li key={attempt.id}>
            <strong>{questions.find((q) => q.id === attempt.question_id)?.title || 'Question'}</strong>
            <span>{attempt.status} · {attempt.score} points · {attempt.passed_tests}/{attempt.total_tests} passed</span>
            {attempt.submitted_at && <time>{new Date(attempt.submitted_at).toLocaleString()}</time>}
          </li>)}</ul> : <p className="bench-muted">No graded submissions for this selection.</p>}</>}
        </div>
      </aside>
    </div>
    <footer className="bench-footer"><StudioStatus announce tone={sync.tone}>{sync.label}</StudioStatus><kbd>Ctrl / ⌘ + Enter to run tests</kbd></footer>
  </main>;
}
