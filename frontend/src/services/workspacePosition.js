export function getWorkspacePosition(userId, sessionId) {
  try {
    return JSON.parse(localStorage.getItem('teamfit_workspace:' + userId + ':' + sessionId)) || {};
  } catch {
    return {};
  }
}

export function saveWorkspacePosition(userId, sessionId, position) {
  try {
    localStorage.setItem('teamfit_workspace:' + userId + ':' + sessionId, JSON.stringify(position));
  } catch { /* The editor remains usable without browser storage. */ }
}
