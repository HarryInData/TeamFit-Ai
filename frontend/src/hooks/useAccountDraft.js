import { useCallback, useEffect, useRef, useState } from 'react';
import { getAccountDraft, saveAccountDraft } from '../services/api';
import { isDemoPath } from '../services/demoStore';

const writes = new Map();
let draftRevision = 0;

function readPending(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export default function useAccountDraft(userId, path, canSave = true) {
  const key = userId && path ? 'teamfit_pending_draft:' + userId + ':' + path : '';
  const [entry, setEntry] = useState(null);
  const [dirty, setDirty] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [retry, setRetry] = useState(0);
  const unsynced = useRef(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    async function restore() {
      try {
        const pending = unsynced.current?.key === key ? unsynced.current.pending : readPending(key);
        const payload = pending || await getAccountDraft(path, controller.signal);
        if (controller.signal.aborted) return;
        setEntry({ key, draft: payload.draft });
        if (pending && canSave) setDirty({ key, pending });
        setFeedback(pending && !canSave ? { key, status: 'local-only' } : null);
      } catch {
        if (!controller.signal.aborted) setFeedback({ key, status: 'load-error' });
      }
    }
    restore();
    return () => controller.abort();
  }, [key, path, retry, canSave]);

  const send = useCallback((pending) => {
    // Serialize writes to a given draft, including across mounts in this tab.
    const previous = writes.get(key) || Promise.resolve();
    const next = previous.catch(() => {}).then(async () => {
      if (!isDemoPath()) {
        const account = JSON.parse(localStorage.getItem('teamfit_user') || 'null');
        if (account?.id !== userId) throw new Error('Sign-in changed');
      } else if (!userId.startsWith('teamfit-demo-')) throw new Error('Invalid demo account');
      await saveAccountDraft(path, pending.draft);
      if (unsynced.current?.pending.revision === pending.revision) unsynced.current = null;
      try { if (readPending(key)?.revision === pending.revision) localStorage.removeItem(key); } catch { /* Account copy is already saved. */ }
    });
    writes.set(key, next);
    const clear = () => { if (writes.get(key) === next) writes.delete(key); };
    next.then(clear, clear);
    return next;
  }, [key, path, userId]);

  useEffect(() => {
    if (!key || dirty?.key !== key || !canSave) return;
    let active = true;
    const pending = dirty.pending;
    let started = false;
    function flush() {
      started = true;
      send(pending).then(() => {
        if (active) setDirty((current) => current === dirty ? null : current);
      }, () => {
        if (active) setFeedback({ key, status: 'save-error' });
      });
    }
    const timer = window.setTimeout(flush, 650);
    return () => {
      active = false;
      window.clearTimeout(timer);
      const currentRevision = unsynced.current?.key === key ? unsynced.current.pending.revision : readPending(key)?.revision;
      if (!started && currentRevision === pending.revision) flush();
    };
  }, [canSave, dirty, key, send]);

  useEffect(() => {
    if (!canSave || feedback?.key !== key || feedback.status !== 'save-error') return;
    const retryOnConnect = () => setRetry((count) => count + 1);
    window.addEventListener('online', retryOnConnect);
    return () => window.removeEventListener('online', retryOnConnect);
  }, [canSave, feedback, key]);

  function update(draft) {
    if (!key || !canSave) return;
    const pending = { draft, revision: `${Date.now()}:${++draftRevision}` };
    try { localStorage.setItem(key, JSON.stringify(pending)); } catch { /* still try account storage */ }
    unsynced.current = { key, pending };
    setEntry({ key, draft });
    setDirty({ key, pending });
    setFeedback(null);
  }

  const status = feedback?.key === key ? feedback.status
    : dirty?.key === key ? 'saving'
      : entry?.key === key ? 'synced' : 'loading';
  return {
    draft: entry?.key === key ? entry.draft : null,
    ready: entry?.key === key,
    status,
    update,
    retry: () => setRetry((count) => count + 1),
  };
}
