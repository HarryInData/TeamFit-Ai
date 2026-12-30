import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorkspacePosition, saveWorkspacePosition } from '../src/services/workspacePosition.js';

const storageKey = 'teamfit_workspace:user-1:session-1';

function useStorage({ value = null, getError, setError } = {}) {
  const values = new Map(value === null ? [] : [[storageKey, value]]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(key) {
        if (getError) throw getError;
        return values.get(key) ?? null;
      },
      setItem(key, nextValue) {
        if (setError) throw setError;
        values.set(key, nextValue);
      },
    },
  });
  return values;
}

test('workspace position round-trips through browser storage', () => {
  useStorage();
  const position = { questionId: 'q-1', languageId: 71, editorFontSize: 14 };

  saveWorkspacePosition('user-1', 'session-1', position);

  assert.deepEqual(getWorkspacePosition('user-1', 'session-1'), position);
});

test('missing, malformed, and non-object stored values return an empty position', () => {
  for (const value of ['not-json', 'null', '[]', '"text"', '42']) {
    useStorage({ value });
    assert.deepEqual(getWorkspacePosition('user-1', 'session-1'), {});
  }
});

test('storage read failures do not interrupt workspace initialization', () => {
  useStorage({ getError: new Error('storage blocked') });

  assert.deepEqual(getWorkspacePosition('user-1', 'session-1'), {});
});

test('storage write failures do not interrupt workspace interaction', () => {
  useStorage({ setError: new Error('quota exceeded') });

  assert.doesNotThrow(() => {
    saveWorkspacePosition('user-1', 'session-1', { questionId: 'q-2' });
  });
});
