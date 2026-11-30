import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AppProviders } from '@/components/providers/AppProviders';
import { DocsMainColumn } from './DocsMainColumn';

it.each([undefined, '/en/realtime-media/im'])(
  'keeps footer navigation consistent with origin %s',
  async (from) => {
    const target = new URL(
      '/en/api-reference/api-ref/im/contact-management#contacts',
      'https://docs.test',
    );
    if (from) target.searchParams.set('from', from);
    const root = createRootRoute({ component: Outlet });
    const route = createRoute({
      getParentRoute: () => root,
      path: '/$',
      component: () => (
        <AppProviders>
          <DocsMainColumn
            locale="en"
            next={{
              title: 'Contact management',
              url: target.pathname + target.search + target.hash,
            }}
          >
            Article
          </DocsMainColumn>
        </AppProviders>
      ),
    });
    const router = createRouter({
      routeTree: root.addChildren([route]),
      history: createMemoryHistory({
        initialEntries: ['/en/api-reference/api-ref/im/message-management'],
      }),
    });
    await router.load();
    render(<RouterProvider router={router} />);
    const link = await screen.findByRole('link', {
      name: /Next.*Contact management/i,
    });
    const href = link.getAttribute('href');
    if (!href) throw new Error('Missing footer target');
    const actual = new URL(href, 'https://docs.test');
    expect(actual.searchParams.get('from')).toBe(from ?? null);
    expect(actual.hash).toBe('#contacts');
    fireEvent.click(link);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(target.pathname),
    );
    expect((router.state.location.search as { from?: string }).from).toBe(from);
    expect(router.state.location.hash).toBe('contacts');
  },
);
