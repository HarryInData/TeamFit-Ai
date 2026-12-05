import { useEffect, useState } from 'react';
import { dashboardDensityKey, DASHBOARD_DENSITIES, normalizeDashboardDensity, formatDashboardRefreshTime } from '../../services/dashboardDisplay';

export default function DashboardDisplayTools({ role, refreshedAt, refreshing, onRefresh }) {
  const key = dashboardDensityKey(role);
  const [density, setDensity] = useState(() => {
    try { return normalizeDashboardDensity(localStorage.getItem(key)); } catch { return 'comfortable'; }
  });

  useEffect(() => {
    try { localStorage.setItem(key, density); } catch { /* storage is optional */ }
  }, [density, key]);

  return <div className="dashboard-display-tools" aria-label="Dashboard display controls">
    <span className="dashboard-display-tools__updated">{formatDashboardRefreshTime(refreshedAt)}</span>
    <label>Spacing<select value={density} onChange={(event) => setDensity(normalizeDashboardDensity(event.target.value))}>
      {DASHBOARD_DENSITIES.map((option) => <option key={option} value={option}>{option === 'comfortable' ? 'Comfortable' : 'Compact'}</option>)}
    </select></label>
    <button type="button" className="portal-button" onClick={onRefresh} disabled={refreshing}>
      {refreshing ? 'Refreshing…' : 'Refresh data'}
    </button>
  </div>;
}
