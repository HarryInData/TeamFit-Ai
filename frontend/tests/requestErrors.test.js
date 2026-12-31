import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeFetchError } from '../src/services/requestErrors.js';

test('preserves AbortError so callers can handle intentional cancellation', () => {
  const abortError = new DOMException('The operation was aborted.', 'AbortError');

  assert.equal(normalizeFetchError(abortError), abortError);
});

test('normalizes ordinary fetch failures to the service-unavailable message', () => {
  const result = normalizeFetchError(new TypeError('Failed to fetch'));

  assert.ok(result instanceof Error);
  assert.equal(result.message, 'Server unavailable. Please check your connection.');
  assert.notEqual(result.name, 'AbortError');
});

test('normalizes non-Error rejection values safely', () => {
  const result = normalizeFetchError('network unavailable');

  assert.ok(result instanceof Error);
  assert.equal(result.message, 'Server unavailable. Please check your connection.');
});
