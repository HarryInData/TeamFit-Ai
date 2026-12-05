import { useLocation } from 'react-router-dom';
import { cloneElement, useEffect, useState } from 'react';
import { dashboardDensityKey, normalizeDashboardDensity } from '../../services/dashboardDisplay';
import './StudioStatus.css';

export function AssessmentShell({ role, user, logout, links, displayTools, children }) {
  const { hash } = useLocation();
  const [density, setDensity] = useState(() => {
    try { return normalizeDashboardDensity(localStorage.getItem(dashboardDensityKey(role))); } catch { return 'comfortable'; }
  });
  useEffect(() => {
    try { localStorage.setItem(dashboardDensityKey(role), density); } catch { /* storage is optional */ }
  }, [density, role]);
  const current = hash.slice(1) || 'overview';
  const tools = displayTools ? cloneElement(displayTools, { density, onDensityChange: setDensity }) : null;
  return <main className="assessment-shell" data-density={density}>
    <aside className="assessment-sidebar">
      <a href="#overview" className="assessment-brand"><b>TF</b> TeamFit</a>
      <span className="assessment-role">{role} workspace</span>
      <nav aria-label={role + ' dashboard'}>
        {links.map(([id, label]) => <a key={id} href={'#' + id} aria-current={id === current ? 'location' : undefined}>{label}</a>)}
      </nav>
      <div className="assessment-account">
        <span className="assessment-avatar" aria-hidden="true">{user?.name?.slice(0, 2).toUpperCase() || 'TF'}</span>
        <div><strong>{user?.name}</strong><small>{role}</small></div>
        <button type="button" onClick={logout}>Log out</button>
      </div>
    </aside>
    <div className="assessment-main">{tools}{children}</div>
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
