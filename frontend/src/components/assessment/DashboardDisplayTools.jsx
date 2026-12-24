import { DASHBOARD_DENSITIES, normalizeDashboardDensity, formatDashboardRefreshTime } from '../../services/dashboardDisplay';
import StudioIcon from './StudioIcon';

export default function DashboardDisplayTools({ density, onDensityChange, refreshedAt, refreshing, onRefresh, motionPaused, onMotionChange }) {
  const selectedDensity = normalizeDashboardDensity(density);
  const description = formatDashboardRefreshTime(refreshedAt);
  return <div className="dashboard-display-tools" aria-label="Dashboard display controls">
    <button type="button" className="kinetic-icon" onClick={onRefresh} disabled={refreshing}
      aria-label="Refresh data" title={'Refresh data · ' + description}>
      <StudioIcon name="refresh" size={18} className={refreshing ? 'kinetic-spin' : undefined} />
    </button>
    <details className="kinetic-menu kinetic-settings">
      <summary className="kinetic-icon" aria-label="Display settings" title="Display settings"><StudioIcon name="settings" /></summary>
      <div><strong>Display settings</strong>
        <label>Spacing<select value={selectedDensity} onChange={(event) => onDensityChange(normalizeDashboardDensity(event.target.value))}>
          {DASHBOARD_DENSITIES.map(option => <option key={option} value={option}>{option === 'comfortable' ? 'Comfortable' : 'Compact'}</option>)}
        </select></label>
        <label className="kinetic-pause"><input type="checkbox" checked={motionPaused} onChange={event => onMotionChange(event.target.checked)} /> Pause animations</label>
        <small>{description}</small>
      </div>
    </details>
  </div>;
}
