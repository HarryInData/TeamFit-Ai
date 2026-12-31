import test from 'node:test';
import assert from 'node:assert/strict';
import { isRequestAborted } from '../src/services/requestErrors.js';

test('recognizes a fetch AbortError', () => {
  assert.equal(isRequestAborted(Object.assign(new Error('cancelled'), { name: 'AbortError' })), true);
});

test('recognizes a signal that was aborted during a request', () => {
  assert.equal(isRequestAborted(new TypeError('fetch failed'), { aborted: true }), true);
});

test('does not classify ordinary network failures as cancellation', () => {
  assert.equal(isRequestAborted(new TypeError('fetch failed'), { aborted: false }), false);
});
