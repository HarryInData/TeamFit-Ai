import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import StudioIcon from './StudioIcon';

export default function StudioLeaders({ summary, exam, unavailable }) {
  const rows = summary?.leaders;
  const listRef = useRef(null);
  const previous = useRef(new Map());
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const positions = new Map();
    for (const item of list.children) {
      const old = previous.current.get(item.dataset.student);
      const top = item.offsetTop;
      positions.set(item.dataset.student, top);
      if (old !== undefined && old !== top && list.closest('[data-motion=on]')
        && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        item.animate?.([{ transform: 'translateY(' + (old - top) + 'px)' }, { transform: 'translateY(0)' }],
          { duration: 450, easing: 'cubic-bezier(.18,.72,.24,1)' });
      }
    }
    previous.current = positions;
  }, [rows]);
  return <section className="portal-panel kinetic-leaders" aria-labelledby="leader-title">
    <div className="portal-panel-heading">
      <h2 id="leader-title">Leaderboard</h2>
      <Link className="kinetic-more" to="#exam-analysis">View all <StudioIcon name="arrow" size={15} /></Link>
    </div>
    <p className="assessment-note">{exam.title}
      {exam.status === 'closed' && <span className="kinetic-final">Final</span>}
      {exam.status === 'open' && summary && (summary.interrupted
        ? <span className="kinetic-delay">Refresh delayed</span>
        : <span className="kinetic-live" title={summary.capturedAt ? 'Updated at ' + new Date(summary.capturedAt).toLocaleTimeString() : undefined}><i />Live</span>)}
    </p>
    {unavailable ? <p className="portal-empty">Standings are unavailable.</p>
      : exam.status === 'draft' ? <p className="portal-empty">Standings begin after publication.</p>
      : rows?.length ? <ol ref={listRef}>
      {rows.map(row => <li key={row.user_name} data-student={row.user_name}>
        <span className="kinetic-rank" data-position={row.rank}>#{row.rank}</span>
        <strong>{row.user_name}</strong>
        <span>{row.score}<small> / {row.max_score}</small></span>
      </li>)}
    </ol> : <p className="portal-empty">{summary ? 'Standings appear when students join.' : 'Loading standings…'}</p>}
    {summary?.awaiting > 0 && <Link className="kinetic-pending" to="?submission=awaiting#exam-analysis">
      <StudioIcon name="students" size={16} />
      {summary.awaiting} {summary.awaiting === 1 ? 'student' : 'students'} without a submission
      <StudioIcon name="arrow" size={16} />
    </Link>}
  </section>;
}
