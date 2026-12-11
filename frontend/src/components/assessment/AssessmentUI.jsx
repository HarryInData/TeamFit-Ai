import { useLocation, Link } from 'react-router-dom';
import { cloneElement, useEffect, useState } from 'react';
import { dashboardDensityKey, normalizeDashboardDensity } from '../../services/dashboardDisplay';
import './StudioStatus.css';

export function AssessmentShell({ role, user, logout, links, displayTools, children }) {
  const { hash, pathname, search } = useLocation();
  const [density, setDensity] = useState(() => {
    try { return normalizeDashboardDensity(localStorage.getItem(dashboardDensityKey(role))); } catch { return 'comfortable'; }
  });
  useEffect(() => {
    try { localStorage.setItem(dashboardDensityKey(role), density); } catch { /* storage is optional */ }
  }, [density, role]);
  const current = links.some(([id]) => id === hash.slice(1)) ? hash.slice(1) : 'overview';
  const activeLabel = links.find(([id]) => id === current)?.[1] || 'Overview';
  const mobileLabels = {overview: 'Home', 'exam-sessions': 'Exams', 'exam-overview': 'Analytics', 'exam-analysis': 'Ranks', 'exam-reports': 'Reports', 'open-exams': 'Exams', performance: 'Progress', 'marks-report': 'Marks'};
  useEffect(() => {
    if (window.matchMedia('(max-width: 820px)').matches) window.scrollTo({top: 0, behavior: 'instant'});
  }, [current]);
  const tools = displayTools ? cloneElement(displayTools, { density, onDensityChange: setDensity }) : null;
  return <main className="assessment-shell" data-density={density} data-role={role.toLowerCase()} data-view={current}>
    <aside className="assessment-sidebar">
      <Link to="#overview" className="assessment-brand"><b>TF</b><span>TeamFit <small>AI</small></span></Link>
      <span className="assessment-role">{role === "Professor" ? "Faculty" : "Student"} workspace</span>
      <nav aria-label={role + ' dashboard'}>
        {links.map(([id, label]) => <Link key={id} to={'#' + id} aria-current={id === current ? 'location' : undefined}>{label}</Link>)}
      </nav>
      <div className="assessment-account">
        <span className="assessment-avatar" aria-hidden="true">{user?.name?.slice(0, 2).toUpperCase() || 'TF'}</span>
        <div><strong>{user?.name}</strong><small>{role}</small></div>
        <button type="button" onClick={logout}>Log out</button>
      </div>
    </aside>
    <header className="studio-mobile-appbar"><Link to={{ pathname, search, hash: "#overview" }}>TeamFit AI</Link><span>{role === "Professor" ? "Faculty" : "Student"}{user?.demo ? " · Demo" : ""}</span><details className="studio-mobile-account"><summary>Account</summary><div><strong>{user?.name}</strong><small>{role}</small><button type="button" onClick={logout}>Log out</button></div></details></header>
    <div className="assessment-main"><header className="studio-topbar"><span className="studio-breadcrumb">{role === "Professor" ? "Faculty studio" : "Student studio"} <span aria-hidden="true">/</span> <strong>{activeLabel}</strong></span>{tools}</header>{children}</div>
    <nav className="studio-mobile-nav" aria-label={role + " mobile navigation"}>{links.map(([id,label]) => <Link key={id} to={{pathname, search, hash: "#" + id}} aria-current={id === current ? "location" : undefined} aria-label={label}>{mobileLabels[id] || label}</Link>)}</nav>
  </main>;
}

export function MetricStrip({ items }) {
  return <dl className="assessment-metrics" data-columns={items.length}>{items.map(([label, value, detail]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd>{detail && <small>{detail}</small>}</div>
  )}</dl>;
}

export function ScoreChart({ rows, empty = 'Scores will appear here after grading.' }) {
  if (!rows.length) return <p className="portal-empty">{empty}</p>;
  return <ul className="assessment-chart">{rows.map(({ id, label, value, detail }) =>
    <li key={id}>
      <div><span>{label}</span><strong>{value == null ? 'No grade' : value + '%'}</strong></div>
      <div className="assessment-track" aria-hidden="true"><i style={{ width: `${value ?? 0}%` }} /></div>
      {detail && <small>{detail}</small>}
    </li>
  )}</ul>;
}



export function StudioStatus({ tone = 'neutral', children, announce = false, title }) {
  return <span className="studio-status" data-tone={tone} role={announce ? 'status' : undefined} title={title}>{children}</span>;
}


export function DistributionChart({ rows, empty = 'Score bands appear after the first graded submission.' }) {
  if (!rows.length) return <p className="portal-empty">{empty}</p>;
  return <ul className="studio-distribution" aria-label="Share of graded students by score band">{rows.map(({ id, label, value, detail }) => <li key={id}>
    <span className="studio-distribution-value">{value == null ? '—' : value + '%'}</span><div className="studio-distribution-track" aria-hidden="true"><i style={{height: (value ?? 0) + '%'}} /></div>
    <strong>{label}</strong><small>{detail}</small>
  </li>)}</ul>;
}
