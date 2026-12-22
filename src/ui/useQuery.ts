import { useEffect, useRef } from 'react';
import { useIsFocused } from 'expo-router';
import { create } from 'zustand';
import { useStore } from '../core/store';

const useToken = create<{ token: string }>(() => ({ token: '' }));

/** Re-reads the database token. Every focused useQuery recomputes if it moved. */
export const refreshData = () => {
  const token = useStore.getState().getDataToken();
  if (token !== useToken.getState().token) useToken.setState({ token });
};

/** Runs a write and brings the screen up to date with it. */
export const mutate = <T>(write: () => T): T => {
  try {
    return write();
  } finally {
    refreshData();
  }
};

/**
 * Reads from SQLite during render and keeps the answer until the data or `key` changes.
 *
 * Reads are synchronous, so there is no loading flash. A screen that is not in front
 * keeps its last answer and catches up when it is shown, so one logged set does not
 * re-run the queries of every tab behind it.
 */
export function useQuery<T>(read: () => T, key: string | number = ''): T {
  'use no memo';
  const focused = useIsFocused();
  const token = useToken((s) => s.token);
  const cache = useRef<{ token: string; key: string | number; value: T } | null>(null);

  useEffect(() => {
    if (focused) refreshData();
  }, [focused]);

  /* eslint-disable react-hooks/refs -- a cache of a pure read, which is what this hook is */
  if (!cache.current || cache.current.key !== key || (focused && cache.current.token !== token)) {
    cache.current = { token, key, value: read() };
  }
  return cache.current.value;
  /* eslint-enable react-hooks/refs */
}
