export function getWorkspacePosition(userId, sessionId) {
  try {
    const position = JSON.parse(localStorage.getItem('teamfit_workspace:' + userId + ':' + sessionId));
    return position && typeof position === 'object' && !Array.isArray(position) ? position : {};
  } catch {
    return {};
  }
}

export function saveWorkspacePosition(userId, sessionId, position) {
  try {
    localStorage.setItem('teamfit_workspace:' + userId + ':' + sessionId, JSON.stringify(position));
  } catch { /* The editor remains usable without browser storage. */ }
}
