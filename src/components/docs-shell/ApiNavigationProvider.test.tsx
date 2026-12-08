import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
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
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ApiReferenceCardEntry,
  zhCNApiReferenceCards,
} from '@/lib/api-reference-cards-data.zh-cn';
import { useApiSwitchFeedback } from '@/lib/api-reference-context.react';
import type { ApiReferenceContext } from '@/lib/api-reference-context.zh-cn';
import { resolveApiReferenceContext } from '@/lib/api-reference-context.zh-cn';
import { ApiNavigationProvider } from './ApiNavigationProvider';

vi.mock('./ApiSwitchToast', () => ({
  default: ({ notice }: { notice: { title: string; description: string } }) => (
    <div role="status">
      {notice.title}
      <span>{notice.description}</span>
    </div>
  ),
}));
afterEach(cleanup);

const source =
  '/zh-CN/api-reference/rtc/macos/audio/audio-prenpost/spatial-audio';
const otherSource =
  '/zh-CN/api-reference/rtc/macos/audio/audio-prenpost/sound-position';
const web = zhCNApiReferenceCards.all.find(
  (entry) => entry.productId === 'rtc' && entry.platform === 'Web',
);
if (!web) throw Error('Missing Web catalog');
const target = web;
type FixturePage = {
  activePath: string;
  title: string;
  context: ApiReferenceContext | undefined;
};

function Controls() {
  const request = useApiSwitchFeedback();
  return (
    <>
      <Link
        to={target.href}
        params={{}}
        search={{}}
        onClick={() =>
          request?.({
            kind: 'overview',
            catalog: target,
            targetUrl: target.href,
            correspondenceReady: true,
          })
        }
      >
        Switch to Web
      </Link>
      <button
        type="button"
        onClick={() =>
          request?.({
            kind: 'overview',
            catalog: target,
            targetUrl: target.href,
            correspondenceReady: true,
          })
        }
      >
        Prepare only
      </button>
    </>
  );
}

function SharedControls({
  common,
  catalog: targetCatalog,
}: {
  common: string;
  catalog: ApiReferenceCardEntry;
}) {
  const request = useApiSwitchFeedback();
  const search: Record<string, string> = { apiCatalog: targetCatalog.href };
  return (
    <Link
      to={common}
      params={{}}
      search={search}
      onClick={() =>
        request?.({
          kind: 'shared',
          catalog: targetCatalog,
          targetUrl: common,
        })
      }
    >
      Choose Java
    </Link>
  );
}

function setup({
  gate,
  enabled = true,
}: {
  gate?: Promise<void>;
  enabled?: boolean;
} = {}) {
  const root = createRootRoute({ component: () => <Outlet /> });
  const route = createRoute({
    getParentRoute: () => root,
    path: '/$locale/api-reference/$',
    loader: async ({ params }) => {
      const path = `/${params.locale}/api-reference/${params._splat}`;
      if (path === target.href) await gate;
      return {
        activePath: path,
        title: path === source ? '空间音频' : 'Target page',
        context: enabled ? resolveApiReferenceContext(path) : undefined,
      };
    },
    component: () => {
      const page = route.useLoaderData() as FixturePage;
      return (
        <ApiNavigationProvider context={page.context}>
          <Controls />
          <article>{page.activePath}</article>
        </ApiNavigationProvider>
      );
    },
  });
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: [source] }),
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe('API selection feedback lifecycle', () => {
  it('announces the confirmed result only after the requested page resolves', async () => {
    let resolve: () => void = () => {};
    const gate = new Promise<void>((done) => {
      resolve = done;
    });
    const router = setup({ gate });
    fireEvent.click(await screen.findByRole('link', { name: 'Switch to Web' }));
    expect(screen.queryByRole('status')).toBeNull();
    await act(async () => {
      resolve();
      await gate;
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      '已打开 Web API 概览',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      '未找到「空间音频」的对应章节',
    );
    expect(router.state.location.pathname).toBe(target.href);
  });

  it('does not announce a click that never navigates', async () => {
    setup();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Prepare only' }),
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('confirms a query-only platform change and does not replay the notice on Back/Forward', async () => {
    const common = '/zh-CN/api-reference/rtc-server-sdk/error-code';
    const catalogs = zhCNApiReferenceCards.all.filter(
      (entry) => entry.productId === 'rtc-server-sdk',
    );
    const go = catalogs.find((entry) => entry.platformId === 'go');
    const java = catalogs.find((entry) => entry.platformId === 'java');
    if (!go || !java) throw Error('Missing maintained SDKs');
    const initialCatalog = go;
    const targetCatalog = java;
    const sharedPages = [
      {
        url: common,
        title: 'Errors',
        catalogHrefs: catalogs.map((entry) => entry.href),
      },
    ];
    const root = createRootRoute({ component: () => <Outlet /> });
    const route = createRoute({
      getParentRoute: () => root,
      path: '/$locale/api-reference/$',
      loaderDeps: ({ search }) => ({
        apiCatalog: (search as Record<string, unknown>).apiCatalog,
      }),
      loader: ({ location }) => ({
        activePath: common,
        title: 'Errors',
        context: resolveApiReferenceContext(common, {
          sharedPages,
          search: location.searchStr,
        }),
      }),
      component: () => {
        const page = route.useLoaderData() as FixturePage;
        return (
          <ApiNavigationProvider context={page.context}>
            <SharedControls common={common} catalog={targetCatalog} />
          </ApiNavigationProvider>
        );
      },
    });
    const router = createRouter({
      routeTree: root.addChildren([route]),
      history: createMemoryHistory({
        initialEntries: [
          common +
            '?' +
            new URLSearchParams({ apiCatalog: initialCatalog.href }),
        ],
      }),
    });
    render(<RouterProvider router={router} />);
    fireEvent.click(await screen.findByRole('link', { name: 'Choose Java' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      '已切换至 Java 目录',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      '当前文档为各平台共用',
    );
    await act(async () => {
      router.history.back();
    });
    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({
        apiCatalog: initialCatalog.href,
      }),
    );
    expect(screen.queryByRole('status')).toBeNull();
    await act(async () => {
      router.history.forward();
    });
    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({
        apiCatalog: targetCatalog.href,
      }),
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('cancels stale intent when navigation goes elsewhere, including a later independent visit', async () => {
    let resolve: () => void = () => {};
    const gate = new Promise<void>((done) => {
      resolve = done;
    });
    const router = setup({ gate });
    fireEvent.click(await screen.findByRole('link', { name: 'Switch to Web' }));
    await act(async () => {
      await router.navigate({ href: otherSource });
    });
    await act(async () => {
      resolve();
      await gate;
    });
    expect(screen.queryByRole('status')).toBeNull();
    await act(async () => {
      await router.navigate({ href: target.href });
    });
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(target.href),
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('clears an old result before another article is shown', async () => {
    const router = setup();
    fireEvent.click(await screen.findByRole('link', { name: 'Switch to Web' }));
    await screen.findByRole('status');
    await act(async () => {
      await router.navigate({ href: otherSource });
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps pages without Chinese API context free of the feedback UI', async () => {
    const router = setup({ enabled: false });
    fireEvent.click(await screen.findByRole('link', { name: 'Switch to Web' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(target.href),
    );
    expect(screen.queryByRole('status')).toBeNull();
  });
});
