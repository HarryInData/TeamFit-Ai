import { useLocation, Link } from 'react-router-dom';
import { cloneElement, useEffect, useState } from 'react';
import { dashboardDensityKey, normalizeDashboardDensity } from '../../services/dashboardDisplay';
import StudioIcon from './StudioIcon';
import { useTheme } from '../../context/useTheme';
import './StudioStatus.css';

export function AssessmentShell({ role, user, logout, links, displayTools, children }) {
  const { hash, pathname, search } = useLocation();
  const [motionPaused, setMotionPaused] = useState(() => {
    try { return localStorage.getItem('teamfit_pause_motion') === 'yes'; } catch { return false; }
  });
  const { theme, setTheme } = useTheme();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const [density, setDensity] = useState(() => {
    try { return normalizeDashboardDensity(localStorage.getItem(dashboardDensityKey(role))); } catch { return 'comfortable'; }
  });
  useEffect(() => {
    try { localStorage.setItem(dashboardDensityKey(role), density); } catch { /* storage is optional */ }
  }, [density, role]);
  const params = new URLSearchParams(search);
  params.delete('submission');
  const dashboardSearch = params.toString();
  const requested = hash.slice(1);
  const current = links.some(([id]) => id === requested) ? requested : 'overview';
  const activeLabel = links.find(([id]) => id === current)?.[1] || 'Overview';
  const mobileLabels = {overview: 'Home', 'exam-sessions': 'Exams', 'exam-overview': 'Analytics', 'exam-analysis': 'Ranks', 'exam-reports': 'Reports', 'open-exams': 'Exams', performance: 'Progress', 'marks-report': 'Marks'};
  useEffect(() => {
    window.scrollTo({top: 0, behavior: 'instant'});
  }, [current]);
  useEffect(() => {
    function dismiss(event) {
      document.querySelectorAll('.kinetic-menu[open]').forEach(menu => {
        if (event.key === 'Escape') menu.querySelector('summary').focus();
        if (event.key === 'Escape' || !menu.contains(event.target)) menu.open = false;
      });
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, []);
  const tools = displayTools ? cloneElement(displayTools, {
    density, onDensityChange: setDensity, motionPaused, onMotionChange: (paused) => {
      setMotionPaused(paused);
      try { localStorage.setItem('teamfit_pause_motion', paused ? 'yes' : 'no'); } catch { /* Storage is optional. */ }
    },
  }) : null;
  return <main className="assessment-shell kinetic" aria-label={role + ' workspace'} data-motion={motionPaused ? "paused" : "on"} data-density={density} data-role={role.toLowerCase()} data-view={current}>
    <a href="#studio-content" className="kinetic-skip" onClick={event => { event.preventDefault(); document.getElementById('studio-content')?.focus(); }}>Skip to dashboard content</a>
    <header className="kinetic-top">
      <div className="kinetic-top-inner">
        <Link to={{pathname, search: dashboardSearch, hash: '#overview'}} className="assessment-brand">
          <b><StudioIcon name="code" size={25} /></b><span>TeamFit<span className="kinetic-ai"> AI</span></span>
        </Link>
        <nav aria-label={role + ' dashboard'}>
          {links.map(([id, label]) => <Link key={id} to={{ pathname, search: dashboardSearch, hash: '#' + id }} aria-current={id === current ? 'location' : undefined}>
            <StudioIcon name={id} size={17} />{label}
          </Link>)}
        </nav>
        <div className="kinetic-utilities">
          {tools}
          <button type="button" className="kinetic-icon" aria-label={'Switch to ' + nextTheme + ' mode'}
            title={'Switch to ' + nextTheme + ' mode'} onClick={() => setTheme(nextTheme)}>
            <StudioIcon name={nextTheme === 'dark' ? 'theme' : 'light'} />
          </button>
          <details className="kinetic-menu kinetic-account">
            <summary aria-label="Account menu">
              <span className="assessment-avatar" aria-hidden="true">{user?.name?.split(' ').filter(part => !part.startsWith('(')).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'TF'}</span>
              <StudioIcon name="expand" size={15} />
            </summary>
            <div><strong>{user?.name}</strong><small>{role}</small>
              <button type="button" onClick={logout}><StudioIcon name="logout" size={16} />Log out</button>
            </div>
          </details>
        </div>
      </div>
    </header>
    <div className="assessment-main" id="studio-content" tabIndex={-1}>
      {current !== 'overview' && <div className="studio-breadcrumb"><Link to={{pathname, search: dashboardSearch, hash:'#overview'}}>{role} workspace</Link>
        <StudioIcon name="next" size={14} /><strong>{activeLabel}</strong></div>}
      {children}
    </div>
    <nav className="studio-mobile-nav" aria-label={role + " mobile navigation"}>{links.map(([id,label]) => <Link key={id} to={{pathname, search: dashboardSearch, hash: "#" + id}} aria-current={id === current ? "location" : undefined} aria-label={label}><StudioIcon name={id} size={20} />{mobileLabels[id] || label}</Link>)}</nav>
  </main>;
}

export function MetricStrip({ items, icons = [], progress = [] }) {
  return <dl className="assessment-metrics" data-columns={items.length}>{items.map(([label, value, detail], index) =>
    <div key={label}>
      <dt>{icons[index] && <span className="kinetic-stat-icon"><StudioIcon name={icons[index]} size={20} /></span>}{label}</dt>
      <dd>{value}
        {progress[index] != null && <span aria-hidden="true" className="kinetic-gauge" style={{'--fill': progress[index] + '%'}} />}
      </dd>{detail && <small title={detail}>{detail}</small>}
    </div>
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
