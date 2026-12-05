export function draftStatus(status, hasDraft) {
  if (status === 'load-error') return { tone: 'attention', label: 'Draft could not load' };
  if (status === 'save-error') return { tone: 'attention', label: 'Sync failed' };
  if (status === 'local-only') return { tone: 'attention', label: 'Saved on this browser' };
  if (status === 'saving') return { tone: 'progress', label: 'Syncing' };
  if (status === 'synced' && hasDraft) return { tone: 'success', label: 'Saved to account' };
  if (status === 'loading') return { tone: 'progress', label: 'Loading draft' };
  return { tone: 'neutral', label: 'Autosave on' };
}

export function examStatus(status) {
  if (status === 'open') return { tone: 'success', label: 'Open' };
  if (status === 'draft') return { tone: 'neutral', label: 'Draft' };
  if (status === 'closed') return { tone: 'neutral', label: 'Closed' };
  return { tone: 'neutral', label: 'Unknown status' };
}
