import { isNotFound, isRedirect } from '@tanstack/react-router';
import { describe, expect, it, vi } from 'vitest';
import type { DocsPagePayload } from '@/lib/docs-page.server';
import { preserveRedirectSearch } from '@/lib/docs-redirect-url';
import { shouldUseStaticDocsPayload } from '@/lib/docs-static-manifest';
import { productOrigin } from '@/lib/product-rest-sidebar';

vi.mock('@/lib/docs-static-manifest', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/docs-static-manifest')>();
  return { ...actual, shouldUseStaticDocsPayload: vi.fn(() => false) };
});

vi.mock('@/lib/docs-route-preload', () => ({
  preloadDocsPageContent: vi.fn(),
}));

vi.mock('@/lib/docs-page', () => ({
  getDocsPagePayload: async ({
    data,
  }: {
    data: {
      locale: string;
      search?: string;
      slugSegments: string[];
      tab: string;
    };
  }) => {
    const { loadDocsPagePayload } = await import('@/lib/docs-page.server');

    return loadDocsPagePayload(
      data.locale,
      data.tab,
      data.slugSegments,
      data.search,
    );
  },
  getDocsTabIndex: async ({
    data,
  }: {
    data: { locale: string; tab: string };
  }) => {
    const { loadDocsTabIndex } = await import('@/lib/docs-page.server');

    return loadDocsTabIndex(data.locale, data.tab);
  },
}));

import {
  Route as DocPageRoute,
  getKnownPlatformSearchParam,
  payloadSupportsPlatform,
} from './$locale/$tab/$';
import { Route as TabIndexRoute } from './$locale/$tab/index';
import { Route as LocaleIndexRoute } from './$locale/index';
import { Route as LegacyDocRoute } from './doc/$';
import { Route as LlmsSectionRoute } from './llms/$';
import { Route as LlmsTextRoute } from './llms[.]txt';

const REAL_DOCS_ROUTE_TIMEOUT = 300_000;

it('hydrates static English product links with the prerendered API match ID', () => {
  const deps = DocPageRoute.options.loaderDeps;
  if (!deps) throw new Error('Missing route loader dependencies');
  const from = '/en/realtime-media/marketplace';
  const search = { from, fromScope: from + '/build' };
  const pathname = '/en/api-reference/api-ref/extensions-marketplace/usage';
  const query = new URLSearchParams(search).toString();

  vi.mocked(shouldUseStaticDocsPayload).mockReturnValue(true);
  try {
    expect(deps({ search } as never)).toEqual(deps({ search: {} } as never));
    expect(productOrigin(pathname, query)).toEqual(search);
    expect(productOrigin('/zh-CN/api-reference/rtc', query)).toBeUndefined();
    expect(productOrigin(pathname, '?from=//example.com')).toBeUndefined();
    const cn = { from: '/zh-CN/realtime-media/rtc' };
    expect(deps({ search: cn } as never)).toMatchObject(cn);
  } finally {
    vi.mocked(shouldUseStaticDocsPayload).mockReturnValue(false);
  }
  expect(deps({ search } as never)).toEqual(search);
});

describe('consolidated English MCP routes', () => {
  it.each([false, true])(
    'returns 301 with query and hash preserved (static payload: %s)',
    async (staticPayload) => {
      vi.mocked(shouldUseStaticDocsPayload).mockReturnValue(staticPayload);
      try {
        for (const path of [
          'ai/get-started/mcp-integrate',
          'ai/device-kit/get-started/mcp',
          'realtime-media/on-premise-recording/mcp',
          'realtime-media/broadcast-streaming/mcp',
          'realtime-media/transcoding/mcp',
          'realtime-media/video/mcp',
          'realtime-media/rtc/mcp',
          'realtime-media/rtmp-gateway/build/mcp',
          'realtime-media/cloud-recording/mcp',
          'realtime-media/im/get-started/mcp',
          'realtime-media/voice/mcp',
          'realtime-media/media-pull/build/mcp',
          'realtime-media/media-push/build/mcp',
          'realtime-media/whiteboard/build/mcp',
        ]) {
          const [tab, ...segments] = path.split('/');
          await expect(
            getLoader(DocPageRoute)({
              location: {
                pathname: `/en/${path}`,
                searchStr: '?from=legacy',
                hash: '#installation',
              },
              params: { locale: 'en', tab, _splat: segments.join('/') },
            } as never),
          ).rejects.toMatchObject({
            options: {
              href: '/en/introduction/agora-mcp?from=legacy#installation',
              statusCode: 301,
            },
            status: 301,
          });
        }
      } finally {
        vi.mocked(shouldUseStaticDocsPayload).mockReturnValue(false);
      }
    },
  );
});

describe('consolidated English Skills routes', () => {
  it.each([false, true])(
    'returns 301 with query and hash preserved (static payload: %s)',
    async (staticPayload) => {
      vi.mocked(shouldUseStaticDocsPayload).mockReturnValue(staticPayload);
      try {
        for (const path of [
          'ai/get-started/skills-integrate',
          'ai/device-kit/get-started/skills',
          'realtime-media/on-premise-recording/skills',
          'realtime-media/broadcast-streaming/skills',
          'realtime-media/transcoding/skills',
          'realtime-media/video/skills',
          'realtime-media/rtc/skills',
          'realtime-media/rtmp-gateway/build/skills',
          'realtime-media/cloud-recording/skills',
          'realtime-media/im/get-started/skills',
          'realtime-media/voice/skills',
          'realtime-media/media-pull/build/skills',
          'realtime-media/media-push/build/skills',
          'realtime-media/whiteboard/build/skills',
        ]) {
          const [tab, ...segments] = path.split('/');
          await expect(
            getLoader(DocPageRoute)({
              location: {
                pathname: `/en/${path}`,
                searchStr: '?from=legacy',
                hash: '#installation',
              },
              params: { locale: 'en', tab, _splat: segments.join('/') },
            } as never),
          ).rejects.toMatchObject({
            options: {
              href: '/en/introduction/agora-skills?from=legacy#installation',
              statusCode: 301,
            },
            status: 301,
          });
        }
      } finally {
        vi.mocked(shouldUseStaticDocsPayload).mockReturnValue(false);
      }
    },
  );
});

function getLoader(route: { options: { loader?: unknown } }) {
  return route.options.loader as (context: never) => Promise<unknown> | unknown;
}

function getGetHandler(route: { options: { server?: unknown } }) {
  return (
    route.options.server as {
      handlers: {
        GET: (context: never) => Promise<unknown> | unknown;
      };
    }
  ).handlers.GET;
}

function createPlatformPayload(platforms: string): DocsPagePayload {
  return {
    activePath: '/en/realtime-media/rtm/build/presence',
    activeTab: 'realtime-media',
    analyticsPageContext: {
      contentId: 'realtime-media/rtm/build/presence',
      journeyStage: 'unknown',
      navSection: 'unknown',
      navSectionTitle: 'unknown',
      pageType: 'task-guide',
      pathname: '/en/realtime-media/rtm/build/presence',
      product: 'unknown',
      title: 'Presence',
      version: 'current',
    },
    analyticsPageType: 'task-guide',
    body: {
      contentPath: 'en/realtime-media/rtm/build/presence.mdx',
      kind: 'mdx',
      platformTabs: {
        canonicalPlatform: 'web',
        defaultPlatform: 'web',
        initialPlatform: undefined,
        platforms,
      },
    },
    breadcrumb: [],
    contentPath: 'en/realtime-media/rtm/build/presence.mdx',
    description: undefined,
    hideToc: false,
    lastUpdated: {
      formatted: '2026/07/06 13:32:13',
      iso: '2026-07-06T13:32:13.000Z',
      source: 'git',
    },
    layoutMode: 'docs',
    localeLinks: [],
    markdownUrl: '/en/realtime-media/rtm/build/presence.md',
    navigation: {},
    productScopes: [],
    sidebar: [],
    sidebarHeader: {
      backHref: '/en/realtime-media/overview',
      backLabel: 'RTC',
      title: 'Signaling',
    },
    slug: 'presence',
    tabs: [],
    title: 'Presence',
    toc: [],
  };
}

describe('docs route locale guards', () => {
  it('rejects unsupported locale on the locale index route', async () => {
    try {
      await getLoader(LocaleIndexRoute)({
        params: {
          locale: 'docs',
        },
      } as never);
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
      return;
    }

    throw new Error('expected loader to reject with notFound');
  });

  it('rejects locales that are not published by the deployment region', async () => {
    try {
      await getLoader(LocaleIndexRoute)({
        params: {
          locale: 'zh-CN',
        },
      } as never);
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
      return;
    }

    throw new Error('expected global deployment to reject zh-CN');
  });

  it('rejects unsupported locale on the tab index route before content lookup', async () => {
    try {
      await getLoader(TabIndexRoute)({
        params: {
          locale: 'doc',
          tab: 'introduction',
        },
      } as never);
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
      return;
    }

    throw new Error('expected loader to reject with notFound');
  });

  it('rejects unsupported locale on the page route before page lookup', async () => {
    try {
      await getLoader(DocPageRoute)({
        deps: {},
        params: {
          _splat: 'index',
          locale: 'docs',
          tab: 'introduction',
        },
      } as never);
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
      return;
    }

    throw new Error('expected loader to reject with notFound');
  });

  it.each(['/en', '/en/'])(
    'permanently redirects %s with the original search and hash',
    async (pathname) => {
      expect.assertions(2);
      try {
        await getLoader(LocaleIndexRoute)({
          location: {
            pathname,
            searchStr: '?q=video%20call&tag=a&tag=b',
            hash: 'intro',
          },
          params: { locale: 'en' },
        } as never);
      } catch (error) {
        expect(isRedirect(error)).toBe(true);
        expect(error).toMatchObject({
          options: {
            href: '/en/introduction?q=video%20call&tag=a&tag=b#intro',
            statusCode: 301,
          },
          status: 301,
        });
      }
    },
  );

  it('redirects legacy root docs links to the public docs host', async () => {
    try {
      await getLoader(LegacyDocRoute)({
        params: {
          _splat: 'console/general/quickstart',
        },
      } as never);
    } catch (error) {
      expect(isRedirect(error)).toBe(true);
      expect(error).toMatchObject({
        options: {
          href: 'https://doc.shengwang.cn/doc/console/general/quickstart',
          statusCode: 308,
        },
        status: 308,
      });
      return;
    }

    throw new Error('expected loader to reject with redirect');
  });

  it('drops legacy fragments when redirecting query-specific legacy docs pages', () => {
    expect(
      preserveRedirectSearch(
        '/en/realtime-media/interactive-live-streaming/build/optimize-quality-and-connection/in-call-quality-monitoring',
        {
          hash: 'statistics-of-remote-video-streams',
          searchStr: '?platform=Windows',
        },
        false,
      ),
    ).toBe(
      '/en/realtime-media/interactive-live-streaming/build/optimize-quality-and-connection/in-call-quality-monitoring',
    );
  });

  it('recognizes legacy query-string platform values for docs pages', () => {
    expect(getKnownPlatformSearchParam('?platform=macos')).toBe('macos');
    expect(getKnownPlatformSearchParam('?foo=bar&platform=react-native')).toBe(
      'react-native',
    );
    expect(getKnownPlatformSearchParam('?platform=react-js')).toBe('react-js');
    expect(
      getKnownPlatformSearchParam(
        '?platform=javascript',
        '/en/realtime-media/rtc/get-started-sdk',
      ),
    ).toBe('react-js');
    expect(getKnownPlatformSearchParam('?platform=all')).toBeUndefined();
  });

  it('checks whether a docs payload supports a requested platform', () => {
    expect(
      payloadSupportsPlatform(
        createPlatformPayload('["web","macos"]'),
        'macos',
      ),
    ).toBe(true);

    expect(
      payloadSupportsPlatform(
        createPlatformPayload('["web","macos"]'),
        'android',
      ),
    ).toBe(false);
  });

  for (const platform of ['android', 'ios'] as const) {
    it(
      `loads /en/api-reference/api-ref/uikit-sdk/${platform} without redirect and selects ${platform}`,
      async () => {
        const payload = await getLoader(DocPageRoute)({
          deps: {},
          location: {
            hash: '',
            searchStr: '',
          },
          params: {
            _splat: `api-ref/uikit-sdk/${platform}`,
            locale: 'en',
            tab: 'api-reference',
          },
        } as never);

        expect(payload).toMatchObject({
          body: {
            kind: 'mdx',
            platformTabs: {
              initialPlatform: platform,
            },
          },
          markdownUrl: `/en/api-reference/api-ref/uikit-sdk/${platform}.md`,
        });
      },
      REAL_DOCS_ROUTE_TIMEOUT,
    );
  }

  it.each([
    [
      'rtc/get-started-sdk',
      301,
      '/en/realtime-media/rtc/get-started-sdk/react-js.md?src=old',
    ],
    ['rtc/reference/pricing', 404, null],
  ] as const)(
    'checks the legacy JavaScript Markdown route on %s',
    async (page, status, location) => {
      const slug = `${page}/javascript.md`;
      const pathname = `/en/realtime-media/${slug}`;
      const response = (await getGetHandler(DocPageRoute)({
        params: { locale: 'en', tab: 'realtime-media', _splat: slug },
        pathname,
        request: new Request(`https://docs.example.com${pathname}?src=old`),
      } as never)) as Response;
      expect(response.status).toBe(status);
      expect(response.headers.get('Location')).toBe(location);
    },
    REAL_DOCS_ROUTE_TIMEOUT,
  );

  it(
    'serves direct .md docs page URLs as markdown',
    async () => {
      const response = (await getGetHandler(DocPageRoute)({
        context: {},
        next: vi.fn(() => {
          throw new Error('expected .md request to be handled directly');
        }),
        params: {
          _splat: 'build/shape-the-conversation/filler-words.md',
          locale: 'en',
          tab: 'ai',
        },
        pathname: '/en/ai/build/shape-the-conversation/filler-words.md',
        request: new Request(
          'https://docs.example.com/en/ai/build/shape-the-conversation/filler-words.md',
        ),
      } as never)) as Response;

      const markdown = await response.text();

      expect(markdown).toContain(
        '# Talking while waiting (/en/ai/build/shape-the-conversation/filler-words)',
      );
      expect(markdown).toContain(
        '> For AI agents: see the complete documentation index at [llms.txt](/llms.txt).',
      );
      expect(response.headers.get('Content-Type')).toBe('text/markdown');
    },
    REAL_DOCS_ROUTE_TIMEOUT,
  );

  it('does not serve zh-CN direct .md docs page URLs', async () => {
    try {
      await getGetHandler(DocPageRoute)({
        context: {},
        next: vi.fn(() => {
          throw new Error('expected zh-CN .md request to be rejected');
        }),
        params: {
          _splat: 'build/shape-the-conversation/filler-words.md',
          locale: 'zh-CN',
          tab: 'ai',
        },
        pathname: '/zh-CN/ai/build/shape-the-conversation/filler-words.md',
        request: new Request(
          'https://docs.example.com/zh-CN/ai/build/shape-the-conversation/filler-words.md',
        ),
      } as never);
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
      return;
    }

    throw new Error('expected zh-CN .md request to reject with notFound');
  });

  it(
    'serves direct platform .md docs page URLs as markdown',
    async () => {
      const response = (await getGetHandler(DocPageRoute)({
        context: {},
        next: vi.fn(() => {
          throw new Error(
            'expected platform .md request to be handled directly',
          );
        }),
        params: {
          _splat: 'api-ref/uikit-sdk/android.md',
          locale: 'en',
          tab: 'api-reference',
        },
        pathname: '/en/api-reference/api-ref/uikit-sdk/android.md',
        request: new Request(
          'https://docs.example.com/en/api-reference/api-ref/uikit-sdk/android.md',
        ),
      } as never)) as Response;
      const markdown = await response.text();

      expect(response.headers.get('Content-Type')).toBe('text/markdown');
      expect(markdown).toContain(
        '# Fastboard API (/en/api-reference/api-ref/uikit-sdk/android)',
      );
      expect(markdown).toContain('## FastboardView class');
      expect(markdown).not.toContain('## createFastboard');
    },
    REAL_DOCS_ROUTE_TIMEOUT,
  );

  it('does not serve zh-CN direct platform .md docs page URLs', async () => {
    try {
      await getGetHandler(DocPageRoute)({
        context: {},
        next: vi.fn(() => {
          throw new Error('expected zh-CN platform .md request to be rejected');
        }),
        params: {
          _splat: 'api-ref/uikit-sdk/android.md',
          locale: 'zh-CN',
          tab: 'api-reference',
        },
        pathname: '/zh-CN/api-reference/api-ref/uikit-sdk/android.md',
        request: new Request(
          'https://docs.example.com/zh-CN/api-reference/api-ref/uikit-sdk/android.md',
        ),
      } as never);
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
      return;
    }

    throw new Error('expected zh-CN platform .md request to reject');
  });

  it(
    'keeps llms index feed English-only',
    async () => {
      const indexResponse = (await getGetHandler(LlmsTextRoute)({
        params: {},
      } as never)) as Response;

      const indexText = await indexResponse.text();
      const sectionPath = indexText.match(/\/llms\/([^)]+\.txt)/)?.[1];

      expect(sectionPath).toBeTruthy();
      expect(indexText).not.toContain('/zh-CN/');

      const sectionResponse = (await getGetHandler(LlmsSectionRoute)({
        params: { _splat: sectionPath },
      } as never)) as Response;
      const sectionText = await sectionResponse.text();

      expect(sectionText).toContain('/en/');
      expect(sectionText).not.toContain('/zh-CN/');
    },
    REAL_DOCS_ROUTE_TIMEOUT,
  );
});
