import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import { liteClient } from 'algoliasearch/lite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/components/providers/AppProviders';
import {
  createEnglishOpenApiLookup,
  loadEnglishOpenApiLookup,
} from '@/lib/search/english-openapi-lookup';
import { DocsSearchDialog } from './DocsSearchDialog';

vi.mock('@/lib/analytics/posthog', () => ({
  captureDocsSearchCompleted: vi.fn(),
  captureDocsSearchFinalized: vi.fn(),
  captureDocsSearchOpened: vi.fn(),
  captureDocsSearchResultClicked: vi.fn(),
  captureDocsSearchResultsImpressed: vi.fn(),
  initializePostHog: vi.fn(),
  queueDocsPageView: vi.fn(),
}));
vi.mock('algoliasearch/lite', () => ({ liteClient: vi.fn() }));
vi.mock('@/lib/search/english-openapi-lookup', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/lib/search/english-openapi-lookup')
  >()),
  loadEnglishOpenApiLookup: vi.fn(),
}));

const definition = {
  url: '/en/api-reference/api-ref/widgets/archive',
  title: 'Archive a widget',
  method: 'POST',
  path: '/v9/widgets/{id}/archive',
  operationId: 'archive-widget',
  product: 'widgets',
  tab: 'api-reference',
  platform: [],
  breadcrumbs: ['Reference', 'Widgets'],
};

describe('DocsSearchDialog OpenAPI exact lookup', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_ALGOLIA_APP_ID', 'test-app');
    vi.stubEnv('VITE_ALGOLIA_SEARCH_API_KEY', 'test-search-key');
    vi.mocked(loadEnglishOpenApiLookup).mockResolvedValue(
      createEnglishOpenApiLookup([definition]),
    );
    // The hosted index ranks an SDK member first and lacks the operation.
    vi.mocked(liteClient).mockReturnValue({
      searchForHits: vi.fn().mockResolvedValue({
        results: [
          {
            hits: [
              {
                objectID: 'guide',
                title: 'Archiving guide',
                url: '/en/widgets/archiving',
              },
            ],
          },
          {
            hits: [
              {
                objectID: 'sdk',
                hierarchy: {
                  lvl0: 'API Reference ❯ Widget SDK',
                  lvl1: 'archive',
                },
                url: 'https://api-ref.agora.io/en/widget-sdk/web/archive.html',
              },
            ],
          },
        ],
      }),
    } as never);
  });

  it('shows the published operation as the first documentation result', async () => {
    const rootRoute = createRootRoute({ component: () => <Outlet /> });
    const docsRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/$locale/$tab/$slug',
      component: () => (
        <AppProviders>
          <DocsSearchDialog
            loadPages={async () => []}
            locale="en"
            mode="desktop"
          />
        </AppProviders>
      ),
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([docsRoute]),
      history: createMemoryHistory({
        initialEntries: ['/en/introduction/about-agora'],
      }),
    });
    const navigate = vi.spyOn(router, 'navigate');
    render(<RouterProvider router={router} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Search docs' }));
    fireEvent.input(
      await screen.findByPlaceholderText('Search docs, APIs, guides...'),
      { target: { value: 'archive-widget' } },
    );

    // The footer repeats the active row's title, so take the result row.
    const [row] = await screen.findAllByText('Archive a widget', undefined, {
      timeout: 3000,
    });
    const options = screen
      .getAllByRole('option')
      .map((item) => item.textContent);
    expect(options[0]).toContain('Archive a widget');
    expect(options[1]).toContain('Archiving guide');
    const text = document.body.textContent ?? '';
    expect(text.indexOf('Documentation')).toBeLessThan(
      text.indexOf('API Reference'),
    );

    fireEvent.click(row);
    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({ to: definition.url }),
    );
  });
});
