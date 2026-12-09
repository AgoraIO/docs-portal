'use client';

import { useRouter } from '@tanstack/react-router';
import {
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ApiReferenceContextProvider,
  ApiSwitchFeedbackContext,
} from '@/lib/api-reference-context.react';
import type { ApiReferenceContext } from '@/lib/api-reference-context.zh-cn';
import {
  type ApiSwitchNotice,
  type ApiSwitchSelection,
  matchesApiSwitchDestination,
  type PendingApiSwitch,
  prepareApiSwitchFeedback,
} from '@/lib/api-switch-feedback.zh-cn';

const ApiSwitchToast = lazy(() => import('./ApiSwitchToast'));

/** Selection is URL/server-owned; only transient feedback lives in this provider. */
export function ApiNavigationProvider({
  context,
  children,
}: {
  context?: ApiReferenceContext;
  children: ReactNode;
}) {
  const router = useRouter();
  const pending = useRef<PendingApiSwitch | undefined>(undefined);
  const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sequence = useRef(0);
  const [notice, setNotice] = useState<
    (ApiSwitchNotice & { sequence: number }) | null
  >(null);
  const clearPending = useCallback(() => {
    pending.current = undefined;
    clearTimeout(expiry.current);
  }, []);

  const request = useCallback(
    (selection: ApiSwitchSelection) => {
      const data: unknown = router.state.matches.at(-1)?.loaderData;
      const sourceTitle =
        data &&
        typeof data === 'object' &&
        'activePath' in data &&
        data.activePath === context?.pageUrl &&
        'title' in data &&
        typeof data.title === 'string'
          ? data.title
          : undefined;
      const prepared = prepareApiSwitchFeedback(
        context,
        selection,
        sourceTitle,
      );
      if (!prepared) return;
      clearPending();
      setNotice(null);
      pending.current = prepared;
      expiry.current = setTimeout(clearPending, 30_000);
    },
    [context, router, clearPending],
  );

  useEffect(() => {
    if (!context) return;
    return router.subscribe('onBeforeNavigate', (event) => {
      setNotice(null);
      if (
        pending.current &&
        !matchesApiSwitchDestination(pending.current, event.toLocation.href)
      )
        clearPending();
    });
  }, [router, context, clearPending]);

  useEffect(() => {
    if (!context) {
      clearPending();
      setNotice(null);
      return;
    }
    const next = pending.current;
    if (
      !next ||
      context.pageUrl !== next.targetUrl ||
      context.navigationCatalog?.href !== next.targetCatalogHref
    )
      return;
    clearPending();
    setNotice({ ...next.notice, sequence: ++sequence.current });
  }, [context, clearPending]);

  useEffect(() => clearPending, [clearPending]);

  return (
    <ApiReferenceContextProvider context={context}>
      <ApiSwitchFeedbackContext.Provider value={context ? request : undefined}>
        {children}
        {context && notice ? (
          <Suspense fallback={null}>
            <ApiSwitchToast notice={notice} />
          </Suspense>
        ) : null}
      </ApiSwitchFeedbackContext.Provider>
    </ApiReferenceContextProvider>
  );
}
