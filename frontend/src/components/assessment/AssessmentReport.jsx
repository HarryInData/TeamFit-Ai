import { useState } from 'react';
import { MetricStrip, ScoreChart, DistributionChart, StudioStatus } from './AssessmentUI';
import { makeReport } from '../../services/assessmentReport';

export default function AssessmentReport({ snapshot, studentName, onStudentChange }) {
  const [marksFilter, setMarksFilter] = useState('all');
  const [marksSearch, setMarksSearch] = useState('');
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState('');
  const report = makeReport(snapshot, studentName);

  const visibleMarks = report.marks.filter((row) => (marksFilter === 'all' || (row.at(-1) === 'No submission') === (marksFilter === 'pending'))
    && (studentName ? row.slice(0, 2) : [row[1]]).some((field) => String(field).toLowerCase().includes(marksSearch.trim().toLowerCase())));

  async function download(format) {
    setDownloading(format);
    setError('');
    try {
      const { exportAssessment } = await import('../../services/assessmentExport');
      await exportAssessment(report, format);
    } catch {
      setError('The report could not be downloaded. Please try again.');
    } finally { setDownloading(''); }
  }

  return <div className="assessment-report">
    <header className="assessment-report-heading">
      <div><h3>{report.title}</h3><p>{report.subject}</p>
        {report.capturedAt && <small>Results as of <time dateTime={report.capturedAt.toISOString()}>{report.capturedAt.toLocaleString()}</time></small>}
      </div>
      <StudioStatus tone={snapshot.exam.status === 'closed' ? 'success' : 'neutral'}>{report.status}</StudioStatus>
    </header>
    <div className="assessment-report-toolbar">
    <div className="assessment-picker-controls">
      <label>Report scope<select value={studentName} onChange={(event) => onStudentChange(event.target.value)}>
        <option value="">Whole class</option>
        {snapshot.leaderboard.map((row) => <option key={row.user_name} value={row.user_name}>{row.user_name}</option>)}
      </select></label>
    </div>
      <div className="assessment-downloads" aria-label="Download report">
        {['PDF', 'DOCX', 'XLSX'].map((format) => <button key={format} type="button" className={'portal-button' + (format === 'PDF' ? ' portal-button--primary' : '')} disabled={Boolean(downloading)} onClick={() => download(format)}>
          {downloading === format ? 'Preparing…' : 'Download ' + ({ PDF: 'PDF', DOCX: 'Word', XLSX: 'Excel' })[format]}
        </button>)}
      </div>
    </div>
    <div role="status" className="assessment-download-status">{downloading ? 'Preparing your ' + downloading + ' file…' : ''}</div>
    {error && <p className="portal-alert" role="alert">{error}</p>}
    <MetricStrip items={report.metrics} />
    <div className="assessment-split">
    <section className="assessment-analysis-card"><h3>Performance by question</h3>
    <ScoreChart rows={report.chart} /></section>
    <section className="assessment-analysis-card"><h3>Areas to review</h3><p>{report.insightNote}</p>
      {report.insights.length > 0 && <ul>{report.insights.map((line) => <li key={line}>{line}</li>)}</ul>}
    </section></div>
    {report.distribution?.length > 0 && <section className="assessment-analysis-card">
      <h3>Score distribution</h3><DistributionChart rows={report.distribution} />
    </section>}
    <div className="assessment-table-tools"><h3>{report.marksTitle}</h3>
      <label>Search marksheet<input type="search" value={marksSearch} onChange={(event) => setMarksSearch(event.target.value)} placeholder={studentName ? 'Question or concept' : 'Student name'} /></label>
      {report.marks.length > 0 && <span>{visibleMarks.length} of {report.marks.length} rows</span>}
      <label>Marksheet rows<select value={marksFilter} onChange={(event) => setMarksFilter(event.target.value)}>
        <option value="all">All rows</option><option value="graded">Graded</option><option value="pending">No submission</option>
      </select></label></div>
    <div className="assessment-table-wrap studio-desktop-table"><table className="assessment-table">
      <thead><tr>{report.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
      <tbody>{visibleMarks.map((row, index) => <tr key={index}>{row.map((value, column) => <td key={column}>{value === '' ? '—' : value}</td>)}</tr>)}</tbody>
    </table></div>
    <div className="studio-mobile-only studio-mobile-results">{visibleMarks.map((row,index) => <article className="studio-mobile-result" key={index}><strong>{studentName ? row[0] : `#${row[0]} · ${row[1]}`}</strong><dl className="studio-mobile-mark-details">{report.headers.map((label,i) => (studentName ? i !== 0 : i > 1) && <div key={label}><dt>{label}</dt><dd>{row[i] === "" ? "—" : row[i]}</dd></div>)}</dl></article>)}</div>
    {!visibleMarks.length && <p className="portal-empty">{report.marks.length ? 'No rows match this filter.' : 'No marks to show yet.'}</p>}
    {(marksFilter !== 'all' || marksSearch.trim()) && <p className="assessment-note">Downloads include the complete marksheet.</p>}
  </div>;
}
