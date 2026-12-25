import type { Root } from 'fumadocs-core/page-tree';
import { describe, expect, it, vi } from 'vitest';
import { zhCNApiReferenceCards } from './api-reference-cards-data.zh-cn';
import {
  applyApiReferenceContext,
  collectApiSharedPages,
  resolveApiReferenceContext,
  sharedApiDestination,
  withApiSidebarReferences,
} from './api-reference-context.zh-cn';
import type { DocsSidebarNode } from './docs-tree';

function fixture(
  productId = 'rtc-server-sdk',
  common = '/zh-CN/api-reference/rtc-server-sdk/error-code',
) {
  const catalogs = zhCNApiReferenceCards.all.filter(
    (e) => e.productId === productId && e.apiType !== 'restful-api',
  );
  const root: Root = {
    name: 'Docs',
    children: catalogs.map((entry) => ({
      type: 'folder',
      name: entry.sourceLabel,
      index: { type: 'page', name: entry.platform, url: entry.href },
      children: [
        { type: 'page', name: entry.platform, url: entry.href },
        { type: 'page', name: 'Shared reference', url: common },
      ],
    })),
  };
  const sharedPages = collectApiSharedPages(root);
  const context = resolveApiReferenceContext(common, { sharedPages });
  if (!context) throw Error('Missing context');
  const payload = {
    activePath: common,
    title: 'Shared reference',
    body: { kind: 'mdx', contentPath: 'shared.mdx' },
    sidebar: [
      {
        id: 'accidental',
        type: 'page' as const,
        title: 'Wrong first SDK',
        url: catalogs[0].href,
      },
    ],
    sidebarHeader: { title: 'Wrong first SDK', apiNavigation: context },
  };
  return { catalogs, root, sharedPages, context, payload, common };
}
const select = (href: string) => `?apiCatalog=${encodeURIComponent(href)}`;

describe('effective directory ownership', () => {
  it.each(['rtc-server-sdk', 'cloud-recording'])(
    'retains a single owning directory for unclassified %s pages',
    (product) => {
      const f = fixture(
        product,
        `/zh-CN/api-reference/${product}/unclassified-topic`,
      );
      const context = resolveApiReferenceContext(f.common, {
        sharedPages: [
          { url: f.common, title: 'Topic', catalogHrefs: [f.catalogs[0].href] },
        ],
      });
      expect(context?.navigationCatalog?.href).toBe(f.catalogs[0].href);
      expect(context?.articleCatalog).toBeUndefined();
    },
  );

  it.each(['rtc-server-sdk', 'cloud-recording'])(
    'validates %s cross-references against the effective source directory',
    async (product) => {
      const f = fixture(product);
      const [source, target] = f.catalogs;
      const article = resolveApiReferenceContext(target.href);
      const sourceSidebar: DocsSidebarNode[] = [
        {
          id: 'configured-section',
          type: 'section',
          title: 'Configured override',
          children: [
            {
              id: 'cross-reference',
              type: 'page',
              title: 'Other SDK',
              url: target.href,
            },
          ],
        },
      ];
      const sourceContext = withApiSidebarReferences(
        resolveApiReferenceContext(source.href),
        sourceSidebar,
      );
      const load = vi.fn(async () => ({
        activePath: source.href,
        sidebar: sourceSidebar,
        sidebarHeader: { title: 'Source', apiNavigation: sourceContext },
      }));
      const payload = {
        activePath: target.href,
        body: { source: 'Actual target' },
        sidebar: [],
        sidebarHeader: { title: 'Target', apiNavigation: article },
      };
      const result = await applyApiReferenceContext(
        payload,
        select(source.href),
        load,
      );
      expect(result.sidebarHeader.apiNavigation?.navigationCatalog?.href).toBe(
        source.href,
      );
      expect(result.sidebarHeader.apiNavigation?.articleCatalog?.href).toBe(
        target.href,
      );
      expect(result.body).toBe(payload.body);
      expect(load).toHaveBeenCalledOnce();

      const unrelated = vi.fn(async () => ({
        activePath: source.href,
        sidebar: [],
        sidebarHeader: {
          title: 'Source',
          apiNavigation: resolveApiReferenceContext(source.href),
        },
      }));
      const rejected = await applyApiReferenceContext(
        payload,
        select(source.href),
        unrelated,
      );
      expect(
        rejected.sidebarHeader.apiNavigation?.navigationCatalog?.href,
      ).toBe(target.href);
    },
  );

  it('removes raw-tree applicability when the effective source directory omits the cross-reference', async () => {
    const f = fixture();
    const source = f.catalogs[0];
    const effective = withApiSidebarReferences(
      resolveApiReferenceContext(source.href, { sharedPages: f.sharedPages }),
      [],
    );
    expect(
      effective?.sharedPages.some((page) =>
        page.catalogHrefs.includes(source.href),
      ),
    ).toBe(false);
    const result = await applyApiReferenceContext(
      f.payload,
      select(source.href),
      async () => ({
        activePath: source.href,
        sidebar: [],
        sidebarHeader: { title: 'Source' },
      }),
    );
    expect(
      result.sidebarHeader.apiNavigation?.navigationCatalog?.href,
    ).not.toBe(source.href);
  });

  it('keeps a single intrinsic directory stable when its explicit context is repeated', async () => {
    const f = fixture();
    const source = f.catalogs[0];
    const context = resolveApiReferenceContext(f.common, {
      sharedPages: [
        { url: f.common, title: 'Unlisted topic', catalogHrefs: [source.href] },
      ],
    });
    const payload = {
      ...f.payload,
      sidebarHeader: { ...f.payload.sidebarHeader, apiNavigation: context },
    };
    const load = async () => ({
      activePath: source.href,
      sidebar: [],
      sidebarHeader: { title: 'Source' },
    });
    const direct = await applyApiReferenceContext(payload, '', load);
    const explicit = await applyApiReferenceContext(
      payload,
      select(source.href),
      load,
    );
    expect(direct.sidebarHeader.apiNavigation?.navigationCatalog?.href).toBe(
      source.href,
    );
    expect(explicit.sidebarHeader.apiNavigation?.navigationCatalog?.href).toBe(
      source.href,
    );
    expect(explicit.body).toBe(payload.body);
  });
});

describe('directory-driven API previous/next links', () => {
  it.each(['rtc-server-sdk', 'cloud-recording'])(
    'uses the selected %s directory, including nested sections and duplicate indexes',
    async (productId) => {
      const f = fixture(
        productId,
        `/zh-CN/api-reference/${productId}/shared-topic`,
      );
      const catalog = f.catalogs[1];
      const previous = { title: 'Before', url: `${catalog.href}/before` };
      const next = { title: 'After', url: `${catalog.href}/after` };
      const page = (link: { title: string; url: string }) => ({
        ...link,
        id: link.url,
        type: 'page' as const,
      });
      const directory = [
        {
          id: 'sdk',
          type: 'section' as const,
          title: 'SDK',
          url: catalog.href,
          children: [
            page({ title: 'Repeated index', url: catalog.href }),
            page(previous),
            {
              ...page({ title: 'External', url: 'https://example.com' }),
              external: true,
            },
            page({ title: 'Shared', url: f.common }),
            page({ title: 'Repeated shared link', url: f.common }),
            page(next),
          ],
        },
      ];
      const result = await applyApiReferenceContext(
        {
          ...f.payload,
          navigation: {
            previous: { title: 'Wrong SDK', url: f.catalogs[0].href },
            next: { title: 'Wrong SDK', url: f.catalogs[0].href },
          },
        },
        select(catalog.href),
        async () => ({
          activePath: catalog.href,
          sidebar: directory,
          sidebarHeader: { title: 'SDK' },
        }),
      );
      expect(result.navigation).toEqual({ previous, next });
      expect(result.body).toEqual(f.payload.body);
    },
  );

  it('carries the selected catalog when a regular SDK page links forward into a shared article', async () => {
    const f = fixture();
    const catalog = f.catalogs[1];
    const context = resolveApiReferenceContext(catalog.href, {
      sharedPages: f.sharedPages,
    });
    const payload = {
      ...f.payload,
      activePath: catalog.href,
      sidebarHeader: { title: 'SDK', apiNavigation: context },
      sidebar: [
        { id: 'sdk', type: 'page' as const, title: 'SDK', url: catalog.href },
        {
          id: 'shared',
          type: 'page' as const,
          title: 'Shared',
          url: f.common,
          search: { view: 'details' },
        },
      ],
      navigation: { next: { title: 'Shared', url: f.common } },
    };
    const result = await applyApiReferenceContext(payload, '', vi.fn());
    expect(result.navigation).toEqual({
      previous: undefined,
      next: {
        title: 'Shared',
        url: f.common,
        search: { view: 'details', apiCatalog: catalog.href },
      },
    });
  });

  it('drops arbitrary SDK neighbours on a neutral shared entrance', async () => {
    const f = fixture();
    const result = await applyApiReferenceContext(
      {
        ...f.payload,
        navigation: {
          previous: { title: 'Wrong SDK', url: f.catalogs[0].href },
        },
      },
      '',
      vi.fn(),
    );
    expect(result.navigation).toEqual({});
  });
});

describe('unified Chinese API navigation context', () => {
  it('knows product ownership without inventing a selected platform', () => {
    const f = fixture();
    expect(f.sharedPages).toHaveLength(1);
    expect(f.context.productId).toBe('rtc-server-sdk');
    expect(f.context.navigationCatalog).toBeUndefined();
    expect(f.context.productDocsHref).toBe(
      '/zh-CN/realtime-media/rtc-server-sdk',
    );
    expect(f.context.applicableCatalogHrefs).toHaveLength(4);
  });
  it('uses the same rules for another product and arbitrary shared topic', () => {
    const f = fixture(
      'cloud-recording',
      '/zh-CN/api-reference/cloud-recording/shared-limits',
    );
    expect(f.context.applicableCatalogHrefs).toHaveLength(2);
    expect(sharedApiDestination(f.context, f.catalogs[0].href)?.url).toBe(
      f.common,
    );
  });
  it('preserves an explicit SDK across serialization and refresh', async () => {
    const f = fixture();
    const java = f.catalogs.find((e) => e.platformId === 'java');
    if (!java) throw Error('Java');
    const load = vi.fn(async () => ({
      activePath: java.href,
      title: 'Java',
      sidebar: [
        {
          id: 'java',
          type: 'page' as const,
          title: 'Java index',
          url: java.href,
        },
        { id: 'shared', type: 'page' as const, title: 'Shared', url: f.common },
      ],
      sidebarHeader: { title: 'Java' },
    }));
    const result = await applyApiReferenceContext(
      JSON.parse(JSON.stringify(f.payload)) as typeof f.payload,
      select(java.href),
      load,
    );
    expect(result.sidebarHeader).toMatchObject({
      platform: { id: 'java' },
      apiNavigation: { navigationCatalog: { href: java.href } },
      productDocsHref: '/zh-CN/realtime-media/rtc-server-sdk',
    });
    expect(result.body).toEqual(f.payload.body);
    expect(
      result.sidebar.find((n) => n.type === 'page' && n.url === f.common),
    ).toMatchObject({ search: { apiCatalog: java.href } });
    expect(load).toHaveBeenCalledOnce();
  });
  it.each([
    '?apiCatalog=https%3A%2F%2Fevil.example',
    '?apiCatalog=%2Fen%2Fapi-reference%2Frtc%2Fandroid',
    '?apiCatalog=%2Fzh-CN%2Fapi-reference%2Frtc%2Fandroid%2Frtc-api-overview',
    '?apiCatalog=a&apiCatalog=b',
  ])('ignores foreign, external and repeated context %s', (search) => {
    const f = fixture();
    expect(
      resolveApiReferenceContext(f.common, {
        sharedPages: f.sharedPages,
        search,
      })?.navigationCatalog,
    ).toBeUndefined();
  });
  it('direct shared entry drops accidental SDK versions and keeps a neutral product sidebar', async () => {
    const f = fixture();
    const load = vi.fn();
    const result = await applyApiReferenceContext(f.payload, '', load);
    expect(result.sidebarHeader).toMatchObject({
      title: 'RTC 服务端 SDK',
      productTitle: 'RTC 服务端 SDK',
    });
    expect(result.sidebarHeader).not.toHaveProperty('platform.id');
    expect(result.sidebarHeader).toMatchObject({ versionSwitcher: undefined });
    expect(result.sidebar).toHaveLength(1);
    expect(load).not.toHaveBeenCalled();
  });
  it('does not create a sidebar or context for an English or unscoped layout', async () => {
    expect(
      resolveApiReferenceContext('/en/api-reference/rtc-server-sdk/error-code'),
    ).toBeUndefined();
    const f = fixture();
    const { sidebarHeader: _header, ...without } = f.payload;
    const load = vi.fn();
    expect(
      await applyApiReferenceContext(without, select(f.catalogs[0].href), load),
    ).toBe(without);
    expect(load).not.toHaveBeenCalled();
  });
});

describe('article classification is independent of solution/platform navigation', () => {
  const common =
    '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center';
  it.each(['scenario-api', 'paas'])(
    'retains %s and iOS on a shared REST article',
    async (solution) => {
      const f = fixture('online-ktv', common);
      const ios = f.catalogs.find(
        (e) => e.platformId === 'ios' && e.solutionId === solution,
      );
      if (!ios) throw Error('Missing iOS solution');
      const context = resolveApiReferenceContext(common, {
        sharedPages: f.sharedPages,
        search: select(ios.href),
      });
      expect(context?.articleCatalog?.apiType).toBe('restful-api');
      expect(context?.navigationCatalog).toMatchObject({
        platformId: 'ios',
        solutionId: solution,
      });
      const result = await applyApiReferenceContext(
        f.payload,
        select(ios.href),
        async () => ({
          activePath: ios.href,
          title: 'iOS',
          sidebar: [
            { id: 'service', type: 'page', title: 'Service', url: common },
          ],
          sidebarHeader: { title: 'iOS' },
        }),
      );
      expect(result.sidebarHeader).toMatchObject({
        platform: { id: 'ios' },
        apiNavigation: { navigationCatalog: { solutionId: solution } },
      });
      expect(result.body).toBe(f.payload.body);
      expect(result.activePath).toBe(common);
    },
  );
  it('keeps the REST identity on direct entry without recursive self-loading', async () => {
    const f = fixture('online-ktv', common);
    const load = vi.fn();
    const result = await applyApiReferenceContext(f.payload, '', load);
    expect(result.sidebarHeader).toMatchObject({
      platform: { id: 'restful-api' },
    });
    expect(load).not.toHaveBeenCalled();
    expect(
      result.sidebarHeader.apiNavigation.navigationCatalog?.solutionId,
    ).toBeUndefined();
  });
  it.each(['', select(common)])(
    'preserves the complete mixed sidebar when selecting standalone REST (%s)',
    async (search) => {
      const f = fixture('online-ktv', common);
      const sidebar = [
        {
          id: 'mixed-api',
          type: 'section' as const,
          title: 'SDK and service APIs',
          children: [
            ...f.payload.sidebar,
            {
              id: 'service-api',
              type: 'page' as const,
              title: 'Service API',
              url: common,
            },
          ],
        },
      ];
      const load = vi.fn();
      const result = await applyApiReferenceContext(
        JSON.parse(JSON.stringify({ ...f.payload, sidebar })),
        search,
        load,
      );
      expect(result.sidebar).toEqual(sidebar);
      expect(result.sidebarHeader.apiNavigation).toMatchObject({
        articleCatalog: { apiType: 'restful-api' },
        navigationCatalog: { platformId: 'restful-api' },
      });
      expect(result.body).toEqual(f.payload.body);
      expect(load).not.toHaveBeenCalled();
    },
  );
});

it('a maintained shared REST catalog applies to its endpoint descendants and keeps standalone REST navigation', async () => {
  const sharedRoot = '/zh-CN/api-reference/api-ref/whiteboard/restful';
  const f = fixture('whiteboard', sharedRoot);
  const android = f.catalogs.find(
    (e) => e.solutionId === 'whiteboard-sdk' && e.platformId === 'android',
  );
  if (!android) throw Error('Android SDK');
  const endpoint = `${sharedRoot}/join`;
  const context = resolveApiReferenceContext(endpoint, {
    sharedPages: f.sharedPages,
    search: select(android.href),
  });
  expect(context?.navigationCatalog?.href).toBe(android.href);
  expect(context?.articleCatalog?.apiType).toBe('restful-api');
  const rest = resolveApiReferenceContext(endpoint, {
    sharedPages: f.sharedPages,
  });
  if (!rest) throw Error('REST');
  const payload = {
    ...f.payload,
    activePath: endpoint,
    breadcrumb: [],
    sidebar: [
      { id: 'endpoint', type: 'page' as const, title: 'Join', url: endpoint },
    ],
    sidebarHeader: { title: 'REST', apiNavigation: rest },
  };
  const load = vi.fn();
  const result = await applyApiReferenceContext(payload, '', load);
  expect(result.sidebar).toEqual(payload.sidebar);
  expect(result.sidebarHeader).toMatchObject({
    platform: { id: 'restful-api' },
  });
  expect(load).not.toHaveBeenCalled();
});

it('keeps SDK navigation for a REST document referenced by just one maintained SDK sidebar', async () => {
  const common =
    '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center';
  const catalog = zhCNApiReferenceCards.all.find(
    (e) =>
      e.productId === 'online-ktv' &&
      e.solutionId === 'scenario-api' &&
      e.platformId === 'android',
  );
  if (!catalog) throw Error('Scenario SDK');
  const root: Root = {
    name: 'Docs',
    children: [
      {
        type: 'folder',
        name: 'SDK',
        children: [
          { type: 'page', name: 'SDK', url: catalog.href },
          { type: 'page', name: 'REST', url: common },
        ],
      },
    ],
  };
  const sharedPages = collectApiSharedPages(root);
  const context = resolveApiReferenceContext(common, {
    sharedPages,
    search: select(catalog.href),
  });
  expect(context?.navigationCatalog?.href).toBe(catalog.href);
  expect(context?.articleCatalog?.apiType).toBe('restful-api');
  expect(sharedApiDestination(context, catalog.href)?.url).toBe(common);
});

it('separates an SDK reference in a sidebar from a universally shared document when explicitly switching platforms', () => {
  const react = '/zh-CN/api-reference/rtc/react-sdk/overview';
  const f = fixture('rtc', react);
  const web = f.catalogs.find(
    (e) => e.platformId === 'web' && e.platform === 'Web',
  );
  if (!web) throw Error('Web');
  const context = resolveApiReferenceContext(react, {
    sharedPages: f.sharedPages,
    search: select(web.href),
  });
  expect(context?.navigationCatalog?.href).toBe(web.href);
  expect(context?.articleCatalog?.href).toBe(react);
  expect(sharedApiDestination(context, web.href)).toBeUndefined();
  expect(sharedApiDestination(context, react)?.url).toBe(react);
});

it('keeps product SDK versions when a shared page has no selected SDK', async () => {
  const f = fixture();
  const versions = {
    '/zh-CN/api-reference/rtc-server-sdk/java/overview': 'v4.4.32',
  };
  const payload = {
    ...f.payload,
    sidebarHeader: { ...f.payload.sidebarHeader, platformVersions: versions },
  };
  const result = await applyApiReferenceContext(payload, '', vi.fn());
  expect(result.sidebarHeader.platformVersions).toEqual(versions);
});

it('contextual hrefs preserve source, other parameters and fragments without rewriting external or English links', async () => {
  const { contextualApiHref } = await import('./api-reference-context.zh-cn');
  const f = fixture();
  const catalog = f.catalogs.find((e) => e.platformId === 'java');
  if (!catalog) throw Error('Java');
  const context = resolveApiReferenceContext(catalog.href, {
    sharedPages: f.sharedPages,
  });
  const href = contextualApiHref(`${f.common}?q=details#code-2`, context);
  const parsed = new URL(href, 'https://docs.invalid');
  expect(parsed.searchParams.get('apiCatalog')).toBe(catalog.href);
  expect(parsed.searchParams.get('q')).toBe('details');
  expect(parsed.hash).toBe('#code-2');
  expect(contextualApiHref('https://external.example/path', context)).toBe(
    'https://external.example/path',
  );
  expect(
    contextualApiHref('/en/api-reference/rtc-server-sdk/error-code', context),
  ).toBe('/en/api-reference/rtc-server-sdk/error-code');
  expect(contextualApiHref('#code-2', context)).toBe('#code-2');
  expect(contextualApiHref(`${f.common}?apiCatalog=explicit`, context)).toBe(
    `${f.common}?apiCatalog=explicit`,
  );
});
