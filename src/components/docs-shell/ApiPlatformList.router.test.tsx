import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { toPublicApiUrl } from '@/lib/api-correspondence/types';
import { zhCNApiReferenceCards } from '@/lib/api-reference-cards-data.zh-cn';
import { resolveApiReferenceContext } from '@/lib/api-reference-context.zh-cn';
import { ApiPlatformList } from './ApiPlatformList';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('shared-document platform links with the real router', () => {
  it.each([
    [
      'online-ktv',
      'ios',
      'android',
      '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center',
      '切换域名操作',
    ],
    [
      'rtc-server-sdk',
      'go',
      'java',
      '/zh-CN/api-reference/rtc-server-sdk/error-code',
      'errors',
    ],
  ] as const)(
    'preserves other search values, fragment and history for %s',
    async (product, from, to, common, hash) => {
      const catalogs = zhCNApiReferenceCards.all.filter(
        (entry) =>
          entry.productId === product &&
          (product !== 'online-ktv' || entry.solutionId === 'scenario-api') &&
          entry.apiType !== 'restful-api',
      );
      const source = catalogs.find((entry) => entry.platformId === from);
      const target = catalogs.find((entry) => entry.platformId === to);
      if (!source || !target) throw Error('Missing maintained catalogs');
      const initialEntry = `${toPublicApiUrl(common)}?${new URLSearchParams({
        apiCatalog: source.href,
        utm_source: 'review',
        filter: JSON.stringify(['one', 'two']),
        term: '平台 & SDK',
      })}#${encodeURIComponent(hash)}`;
      window.history.replaceState(null, '', initialEntry);
      const root = createRootRoute({ component: () => <Outlet /> });
      const route = createRoute({
        getParentRoute: () => root,
        path: '/api-reference/$',
        component: () => {
          const location = route.useSearch() as Record<string, unknown>;
          const context = resolveApiReferenceContext(common, {
            sharedPages: [
              {
                url: common,
                title: 'Shared',
                catalogHrefs: catalogs.map((entry) => entry.href),
              },
            ],
            search: new URLSearchParams({
              apiCatalog: String(location.apiCatalog),
            }).toString(),
          });
          return (
            <ApiPlatformList
              platforms={catalogs}
              currentCatalogHref={context?.navigationCatalog?.href}
              navigationContext={context}
              mode="desktop"
              onSelect={() => {}}
            />
          );
        },
      });
      const router = createRouter({
        routeTree: root.addChildren([route]),
        history: createMemoryHistory({ initialEntries: [initialEntry] }),
      });
      render(<RouterProvider router={router} />);
      const link = await screen.findByRole('link', { name: target.platform });
      const href = new URL(link.getAttribute('href') ?? '', 'http://localhost');
      expect(href.searchParams.get('utm_source')).toBe('review');
      expect(href.searchParams.getAll('apiCatalog')).toEqual([target.href]);
      expect(href.searchParams.get('term')).toBe('平台 & SDK');
      expect(decodeURIComponent(href.hash.slice(1))).toBe(hash);
      fireEvent.click(link);
      await waitFor(() =>
        expect(router.state.location.search).toMatchObject({
          apiCatalog: target.href,
          utm_source: 'review',
          filter: ['one', 'two'],
          term: '平台 & SDK',
        }),
      );
      expect(decodeURIComponent(router.state.location.hash)).toBe(hash);
      expect(router.state.location.pathname).toBe(toPublicApiUrl(common));
      await act(async () => router.history.back());
      await waitFor(() =>
        expect(router.state.location.search).toMatchObject({
          apiCatalog: source.href,
          utm_source: 'review',
        }),
      );
      await act(async () => router.history.forward());
      await waitFor(() =>
        expect(router.state.location.search).toMatchObject({
          apiCatalog: target.href,
          utm_source: 'review',
        }),
      );
    },
  );
});
