'use client';

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
} from 'react';
import {
  type ApiReadingState,
  resolveReadingApi,
  sameReadingApi,
} from '@/lib/api-correspondence/reading';
import type { ApiPageContext } from '@/lib/api-correspondence/types';
import { readDocsReadingFrame, subscribeDocsReading } from '@/lib/docs-reading';

export function createApiReadingStore(context?: ApiPageContext) {
  let snapshot: ApiReadingState = context?.members.length
    ? { status: 'initializing' }
    : { status: 'ready', member: null };
  const initial = snapshot;
  const listeners = new Set<() => void>();
  const update = (next: ApiReadingState) => {
    if (!sameReadingApi(snapshot, next)) {
      snapshot = next;
      for (const listener of listeners) listener();
    }
  };
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    readNow: () => {
      if (context) update(resolveReadingApi(context, readDocsReadingFrame()));
      return snapshot;
    },
    connect: () =>
      context
        ? subscribeDocsReading((frame) =>
            update(resolveReadingApi(context, frame)),
          )
        : () => {},
  };
}
export type ApiReadingStore = ReturnType<typeof createApiReadingStore>;
const Context = createContext<ApiReadingStore | null>(null);
export function ApiReadingProvider({
  context,
  children,
}: {
  context?: ApiPageContext;
  children: ReactNode;
}) {
  const store = useMemo(() => createApiReadingStore(context), [context]);
  useEffect(() => store.connect(), [store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useApiReadingStore() {
  return useContext(Context);
}
