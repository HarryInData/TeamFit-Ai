
import { DASHBOARD_DENSITIES, normalizeDashboardDensity, formatDashboardRefreshTime } from '../../services/dashboardDisplay';

export default function DashboardDisplayTools({ density, onDensityChange, refreshedAt, refreshing, onRefresh }) {
  const selectedDensity = normalizeDashboardDensity(density);

  return <div className="dashboard-display-tools" aria-label="Dashboard display controls">
    <span className="dashboard-display-tools__updated">{formatDashboardRefreshTime(refreshedAt)}</span>
    <label>Spacing<select value={selectedDensity} onChange={(event) => onDensityChange(normalizeDashboardDensity(event.target.value))}>
      {DASHBOARD_DENSITIES.map((option) => <option key={option} value={option}>{option === 'comfortable' ? 'Comfortable' : 'Compact'}</option>)}
    </select></label>
    <button type="button" className="portal-button" onClick={onRefresh} disabled={refreshing}>
      {refreshing ? 'Refreshing…' : 'Refresh data'}
    </button>
  </div>;
}
