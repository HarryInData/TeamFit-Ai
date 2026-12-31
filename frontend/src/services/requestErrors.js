export function normalizeFetchError(error) {
  if (error && typeof error === 'object' && error.name === 'AbortError') {
    return error;
  }

  return new Error('Server unavailable. Please check your connection.');
}
