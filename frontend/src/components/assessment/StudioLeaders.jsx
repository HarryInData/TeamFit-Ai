import { Link } from 'react-router-dom';
import StudioIcon from './StudioIcon';

export default function StudioLeaders({ summary, exam }) {
  const rows = summary?.leaders ?? [];
  return <section className="portal-panel kinetic-leaders" aria-labelledby="leader-title">
    <div className="portal-panel-heading">
      <h2 id="leader-title">Leaderboard</h2>
      <Link className="kinetic-more" to="#exam-analysis">View all <StudioIcon name="arrow" size={15} /></Link>
    </div>
    <p className="assessment-note">{exam.title}</p>
    {rows.length ? <ol>
      {rows.map(row => <li key={row.user_name}>
        <span className="kinetic-rank" data-position={row.rank}>#{row.rank}</span>
        <strong>{row.user_name}</strong>
        <span>{row.score}<small> / {row.max_score}</small></span>
      </li>)}
    </ol> : <p className="portal-empty">{summary ? 'Standings appear when students join.' : 'Loading standings…'}</p>}
  </section>;
}
