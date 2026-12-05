import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDashboardRefreshTime, normalizeDashboardDensity } from './dashboardDisplay.js';

test('defaults unknown dashboard density to comfortable', () => {
  assert.equal(normalizeDashboardDensity('unknown'), 'comfortable');
});

test('formats a missing refresh timestamp', () => {
  assert.equal(formatDashboardRefreshTime(0), 'Not refreshed yet');
});
