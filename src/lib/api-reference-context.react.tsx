'use client';

import { createContext, type ReactNode, useContext } from 'react';
import type { ApiReferenceContext } from './api-reference-context.zh-cn';

const ApiNavigation = createContext<ApiReferenceContext | undefined>(undefined);
export function ApiReferenceContextProvider({
  context,
  children,
}: {
  context?: ApiReferenceContext;
  children: ReactNode;
}) {
  return (
    <ApiNavigation.Provider value={context}>{children}</ApiNavigation.Provider>
  );
}
export function useApiReferenceContext() {
  return useContext(ApiNavigation);
}
