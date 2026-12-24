import { useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import StudioIcon from './StudioIcon';

function plot(rows) {
  const height = 154;
  const gutter = 28;
  const width = 560;
  const points = rows.map((row, index) => ({
    ...row,
    x: rows.length === 1 ? width / 2 : gutter + (width - gutter - 8) * index / (rows.length - 1),
    y: height - (row.value ?? 0) * height / 100,
  }));
  const path = points.map(({ x, y }, index) => {
    if (!index) return `M ${x} ${y}`;
    const prev = points[index - 1];
    const mid = (prev.x + x) / 2;
    return `C ${mid} ${prev.y}, ${mid} ${y}, ${x} ${y}`;
  }).join(' ');
  return { points, path, width, height, gutter };
}

export default function StudioTrend({ rows, title, subtitle, children, empty, footer }) {
  const gradientId = useId();
  const [hovered, setHovered] = useState('');
  const { pathname, search } = useLocation();
  const { points, path, width, height, gutter } = plot(rows);
  const active = points.find(row => row.id === hovered) || points.at(-1);
  function marks(id) {
    const params = new URLSearchParams(search);
    params.set('marks', id);
    return { pathname, search: '?' + params.toString(), hash: '#marks-report' };
  }

  return <section className="portal-panel kinetic-history" id="performance">
    <div className="portal-panel-heading">
      <h2>{title}</h2>
      {children}
    </div>
    <p className="assessment-note">{subtitle}</p>
    {!active ? <p className="portal-empty">{empty}</p> : <>
      <div className="kinetic-reading" aria-live="polite" aria-atomic="true">
        <strong>{active.value}%</strong>
        <span title={active.label + (active.submittedAt ? ' · ' + new Date(active.submittedAt).toLocaleDateString() : '')}>{active.label}</span>
        <small>{active.detail}</small>
        <Link to={marks(active.id)} aria-label={'View marks for ' + active.label}><StudioIcon name="open" size={18} /></Link>
      </div>
      <div role="group" aria-label="Exam scores, oldest to newest" className="kinetic-plot" onPointerLeave={event => {
        const focused = document.activeElement;
        setHovered(event.currentTarget.contains(focused) ? focused.dataset.exam : '');
      }}>
        <svg viewBox={`0 -10 ${width + 8} ${height + 20}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".34" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
          </linearGradient></defs>
          {[0, 25, 50, 75, 100].map((mark) => <line key={mark} x1={gutter} x2={width}
            y1={height * (1 - mark / 100)} y2={height * (1 - mark / 100)} className="kinetic-guide" />)}
          {points.length > 1 && <>
            <path fill={`url(#${gradientId})`} d={path + ` L ${points.at(-1).x} ${height} L ${gutter} ${height} Z`} />
            <path className="kinetic-curve" fill="none" d={path} pathLength="1" />
          </>}
        </svg>
        {[0, 25, 50, 75, 100].map(mark => <span key={mark} className="kinetic-scale" style={{top: (10 + height * (1 - mark / 100)) / (height + 20) * 100 + '%'}}>{mark}%</span>)}
        {points.map((point, index) => <Link key={point.id} to={marks(point.id)} className="kinetic-dot"
          aria-label={`${point.label} · ${point.value}% · ${point.detail} · View marks`}
          title={point.label + ' · ' + point.value + '%'}
          style={{left: point.x / (width + 8) * 100 + '%', top: (point.y + 10) / (height + 20) * 100 + '%'}}
          onPointerEnter={event => { if (event.pointerType !== 'touch') setHovered(point.id); }} onFocus={() => setHovered(point.id)} onBlur={() => setHovered('')}
          data-exam={point.id} data-highlight={active.id === point.id} data-position={index + 1} />)}
      </div>
      <div className="kinetic-chart-labels" aria-hidden="true">
        {points.map((row, index) => <span key={row.id} title={row.label}>{points.length <= 4 ? row.label : index + 1}</span>)}
      </div>
    </>}
    {footer}
  </section>;
}
