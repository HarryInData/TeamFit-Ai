export const DASHBOARD_DENSITIES = Object.freeze(['comfortable', 'compact']);

export function normalizeDashboardDensity(value) {
  return DASHBOARD_DENSITIES.includes(value) ? value : 'comfortable';
}

export function dashboardDensityKey(role) {
  return `teamfit_dashboard_density_${String(role || 'workspace').toLowerCase()}`;
}

export function formatDashboardRefreshTime(timestamp, now = Date.now()) {
  if (!timestamp) return 'Not refreshed yet';
  const elapsed = Math.max(0, now - timestamp);
  if (elapsed < 60_000) return 'Updated just now';
  if (elapsed < 3_600_000) return `Updated ${Math.floor(elapsed / 60_000)}m ago`;
  return `Updated ${Math.floor(elapsed / 3_600_000)}h ago`;
}
