/** Return whether a fetch failure represents an intentional cancellation. */
export function isRequestAborted(error, signal) {
  return signal?.aborted === true || error?.name === 'AbortError';
}
