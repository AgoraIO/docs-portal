import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useLocation,
} from '@tanstack/react-router';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/components/providers/AppProviders';
import { SidebarProvider } from '@/components/ui/sidebar';
import { revealActiveSidebarPath } from '@/lib/docs-page.server';
import { parseProductSidebarContext } from '@/lib/docs-sidebar-context';
import type { DocsSidebarNode } from '@/lib/docs-tree';
import { DocsShell } from './DocsShell';
import { DocsSidebarTree } from './DocsSidebarTree';

const productPath = '/zh-CN/realtime-media/whiteboard';
const apiPath = '/zh-CN/api-reference/api-ref/whiteboard/restful/create-room';
const scopes = ['whiteboard-sdk', 'fastboard-sdk'] as const;
const nodes: DocsSidebarNode[] = scopes.map((scope, index) => ({
  id: scope,
  title: index === 0 ? '互动白板 SDK' : 'Fastboard SDK',
  type: 'section',
  collapsible: true,
  defaultOpen: false,
  children: [
    {
      id: `${scope}-api`,
      title: '服务端 API',
      type: 'section',
      collapsible: true,
      defaultOpen: false,
      children: [
        {
          id: `${scope}-create-room`,
          title: '创建房间',
          type: 'page',
          url: apiPath,
          search: { from: productPath, fromScope: `${productPath}/${scope}` },
        },
      ],
    },
  ],
}));

function renderScopeSidebar(mobile = false, initialEntry = productPath) {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const docsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/$locale/$tab/$',
    component: () => {
      const location = useLocation();
      const context = parseProductSidebarContext(location.searchStr, 'zh-CN');
      const sidebar = revealActiveSidebarPath(
        nodes,
        location.pathname,
        context?.pathname,
        context?.sidebarScope,
      );
      return (
        <AppProviders>
          {mobile ? (
            <DocsShell
              activePath={location.pathname}
              activeTab="realtime-media"
              locale="zh-CN"
              localeLinks={[]}
              loadPages={async () => []}
              sidebar={sidebar}
              tabs={[
                { id: 'realtime-media', title: '实时互动', url: productPath },
              ]}
              toc={[]}
            >
              <article>Shared API</article>
            </DocsShell>
          ) : (
            <SidebarProvider>
              <DocsSidebarTree
                activePath={location.pathname}
                nodes={sidebar}
                onSelectPath={() => {}}
              />
            </SidebarProvider>
          )}
        </AppProviders>
      );
    },
  });
  const history = createMemoryHistory({ initialEntries: [initialEntry] });
  const router = createRouter({
    routeTree: rootRoute.addChildren([docsRoute]),
    history,
  });
  render(<RouterProvider router={router} />);
  return { history, router };
}

describe('shared API sidebar source selection', () => {
  describe.each([false, true])(
    'normalized origins with mobile=%s',
    (mobile) => {
      const origins: Record<string, string>[] = [
        { from: `${productPath}/fastboard-sdk` },
        { from: `${productPath}/fastboard-sdk/reference/downloads` },
        { from: `${productPath}/`, fromScope: `${productPath}/fastboard-sdk` },
        {
          from: `${productPath}/whiteboard-sdk`,
          fromScope: `${productPath}/fastboard-sdk`,
        },
      ];
      it.each(origins)(
        'reveals and selects only the normalized source %j',
        async (search) => {
          renderScopeSidebar(
            mobile,
            `${apiPath}?${new URLSearchParams(search)}`,
          );
          let root: HTMLElement;
          if (mobile) {
            fireEvent.click(
              await screen.findByRole('button', {
                name: /打开导航|Open navigation/,
              }),
            );
            root = await screen.findByTestId('docs-mobile-sidebar-sheet');
          } else {
            root = document.body;
          }
          const menu = within(root);
          const selected = await menu.findByRole('link', { name: '创建房间' });
          expect(selected.getAttribute('href')).toContain('fastboard-sdk');
          expect(selected).toHaveAttribute('aria-current', 'page');
          const whiteboard = menu.getByRole('button', { name: /互动白板 SDK/ });
          expect(whiteboard).toHaveAttribute('aria-expanded', 'false');
          fireEvent.click(whiteboard);
          const apiToggle = menu
            .getAllByRole('button', { name: /服务端 API/ })
            .find((b) => b.getAttribute('aria-expanded') === 'false');
          if (!apiToggle)
            throw new Error('Missing collapsed service API group');
          fireEvent.click(apiToggle);
          const links = menu.getAllByRole('link', { name: '创建房间' });
          expect(links).toHaveLength(2);
          expect(links[0]).not.toHaveAttribute('aria-current');
          expect(links[1]).toHaveAttribute('aria-current', 'page');
          expect(root.querySelectorAll('a[aria-current="page"]')).toHaveLength(
            1,
          );
        },
      );
    },
  );

  it('selects only the matching source after reopening the mobile navigation', async () => {
    const { router } = renderScopeSidebar(
      true,
      `${apiPath}?${new URLSearchParams({
        from: productPath,
        fromScope: `${productPath}/whiteboard-sdk`,
      })}`,
    );
    const openNavigation = async () => {
      fireEvent.click(
        await screen.findByRole('button', { name: /打开导航|Open navigation/ }),
      );
      const sheet = await screen.findByTestId('docs-mobile-sidebar-sheet');
      const menu = within(sheet);
      for (const name of ['互动白板 SDK', 'Fastboard SDK']) {
        const toggle = menu.getByRole('button', { name: new RegExp(name) });
        if (toggle.getAttribute('aria-expanded') === 'false')
          fireEvent.click(toggle);
      }
      for (const toggle of menu.getAllByRole('button', {
        name: /服务端 API/,
      })) {
        if (toggle.getAttribute('aria-expanded') === 'false')
          fireEvent.click(toggle);
      }
      return { sheet, links: menu.getAllByRole('link', { name: '创建房间' }) };
    };
    const first = await openNavigation();
    expect(first.links[0]).toHaveAttribute('aria-current', 'page');
    expect(first.links[1]).not.toHaveAttribute('aria-current');
    fireEvent.click(first.links[1]);
    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({
        fromScope: `${productPath}/fastboard-sdk`,
      });
      expect(screen.queryByTestId('docs-mobile-sidebar-sheet')).toBeNull();
    });
    const second = await openNavigation();
    expect(second.links[0]).not.toHaveAttribute('aria-current');
    expect(second.links[1]).toHaveAttribute('aria-current', 'page');
    expect(
      second.sheet.querySelectorAll('a[aria-current="page"]'),
    ).toHaveLength(1);
  });

  it('moves the only current item when only fromScope changes, keeping both groups open', async () => {
    const { history, router } = renderScopeSidebar();
    fireEvent.click(
      await screen.findByRole('button', { name: '互动白板 SDK' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fastboard SDK' }));
    for (const toggle of screen.getAllByRole('button', {
      name: '服务端 API',
    })) {
      fireEvent.click(toggle);
    }
    const [whiteboard, fastboard] = screen.getAllByRole('link', {
      name: '创建房间',
    });
    fireEvent.click(whiteboard);
    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({
        from: productPath,
        fromScope: `${productPath}/whiteboard-sdk`,
      });
    });
    expect(whiteboard).toHaveAttribute('aria-current', 'page');

    fireEvent.click(fastboard);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(apiPath);
      expect(router.state.location.search).toMatchObject({
        from: productPath,
        fromScope: `${productPath}/fastboard-sdk`,
      });
      expect(fastboard).toHaveAttribute('aria-current', 'page');
      expect(whiteboard).not.toHaveAttribute('aria-current');
      expect(whiteboard).toHaveAttribute('data-active', 'false');
      expect(document.querySelectorAll('a[aria-current="page"]')).toHaveLength(
        1,
      );
    });
    for (const toggle of screen.getAllByRole('button', {
      name: '服务端 API',
    })) {
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
    }

    await act(async () => history.back());
    await waitFor(() => {
      expect(whiteboard).toHaveAttribute('aria-current', 'page');
      expect(fastboard).not.toHaveAttribute('aria-current');
      expect(document.querySelectorAll('a[aria-current="page"]')).toHaveLength(
        1,
      );
    });
  });
});
