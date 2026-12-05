import { serializeQuestion } from '../../services/examAuthoring';

export default function QuestionPreview({ question }) {
  const visible = serializeQuestion(question);
  return <details className="assessment-question-preview">
    <summary>Preview as student</summary>
    <div>
      <h3>{visible.title || 'Untitled question'}</h3>
      <p className="assessment-note">{[visible.concept, `${visible.max_score || 0} points`].filter(Boolean).join(' · ')}</p>
      <p className="assessment-preview-statement">{visible.statement || 'Add a problem description to preview it here.'}</p>
      {visible.examples.map((example, index) => <div key={index} className="assessment-preview-example">
        <strong>Example {index + 1}</strong>
        <div><span>Input</span><pre>{example.input || '(empty)'}</pre></div>
        <div><span>Output</span><pre>{example.output || '(empty)'}</pre></div>
      </div>)}
      {visible.starter_code && <div className="assessment-preview-code"><strong>Starter code</strong><pre>{visible.starter_code}</pre></div>}
    </div>
  </details>;
}
