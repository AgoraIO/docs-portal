import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { zhCNApiReferenceCards } from './api-reference-cards-data.zh-cn';
import {
  collectApiSharedPages,
  resolveApiReferenceContext,
} from './api-reference-context.zh-cn';
import { loadDocsPagePayload } from './docs-page.server';
import { source } from './source';

const ktvService =
  '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center';

const ktvCatalogs = zhCNApiReferenceCards.all.filter(
  (entry) =>
    entry.productId === 'online-ktv' &&
    entry.apiType === 'client-api' &&
    ['scenario-api', 'paas'].includes(entry.solutionId ?? ''),
);

it.each(ktvCatalogs)(
  'keeps both footer directions inside $sourceLabel',
  async (catalog) => {
    const expectedPrevious =
      catalog.solutionId === 'paas'
        ? catalog.href.replace(/rtc-api$/, 'lyrics-api')
        : catalog.href.replace(/ktv-api$/, 'rtc-api');
    const service = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      ktvService.split('/').slice(3),
      `?apiCatalog=${encodeURIComponent(catalog.href)}`,
    );
    if (!service || 'redirectUrl' in service)
      throw Error('Missing service article');
    expect(service.navigation.previous?.url).toBe(expectedPrevious);
    expect(service.navigation.next).toBeUndefined();
    const sdkPage = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      expectedPrevious.split('/').slice(3),
    );
    if (!sdkPage || 'redirectUrl' in sdkPage)
      throw Error('Missing SDK article');
    expect(sdkPage.navigation.next).toMatchObject({
      url: ktvService,
      search: { apiCatalog: catalog.href },
    });
  },
);

it.each(
  zhCNApiReferenceCards.all.filter(
    (entry) => entry.productId === 'rtc-server-sdk',
  ),
)(
  'uses $platform neighbours for the common server SDK error reference',
  async (catalog) => {
    const common = '/zh-CN/api-reference/rtc-server-sdk/error-code';
    const errors = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      common.split('/').slice(3),
      `?apiCatalog=${encodeURIComponent(catalog.href)}`,
    );
    if (!errors || 'redirectUrl' in errors)
      throw Error('Missing error reference');
    expect(errors.navigation.previous?.url).toMatch(
      new RegExp(`^${catalog.href.slice(0, catalog.href.lastIndexOf('/'))}/`),
    );
    expect(errors.navigation.next).toBeUndefined();
    const previousLink = errors.navigation.previous;
    if (!previousLink) throw Error('Missing SDK neighbour');
    const previous = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      previousLink.url.split('/').slice(3),
    );
    if (!previous || 'redirectUrl' in previous)
      throw Error('Missing preceding SDK article');
    expect(previous.navigation.next).toMatchObject({
      url: common,
      search: { apiCatalog: catalog.href },
    });
  },
);

it.each(['', `?apiCatalog=${encodeURIComponent(ktvService)}`])(
  'retains all four published KTV sidebar entries on a standalone REST entrance (%s)',
  async (search) => {
    const payload = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      ktvService.split('/').filter(Boolean).slice(2),
      search,
    );
    if (!payload || 'redirectUrl' in payload)
      throw Error('Expected the actual KTV service article');
    expect(payload.sidebar.map((node) => node.title)).toEqual([
      '场景化 API',
      '歌词打分组件 API',
      '实时互动 API',
      '服务端 API',
    ]);
    expect(payload.sidebarHeader?.apiNavigation).toMatchObject({
      articleCatalog: { apiType: 'restful-api' },
      navigationCatalog: { platformId: 'restful-api' },
    });
    expect(payload.activePath).toBe(ktvService);
    expect(payload.body).toEqual({
      kind: 'mdx',
      contentPath:
        'zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center.mdx',
    });
  },
);

it('validates maintained shared navigation across every Chinese product against real payloads', async () => {
  const tree = source.getPageTree('zh-CN');
  const sharedPages = collectApiSharedPages(
    tree,
    (node) => source.getNodeMeta(node, 'zh-CN')?.path,
  );
  const local = zhCNApiReferenceCards.all.filter((entry) =>
    entry.href.startsWith('/zh-CN/'),
  );
  for (const entry of local) {
    const context = resolveApiReferenceContext(entry.href, { sharedPages });
    expect(context?.productId, entry.href).toBe(entry.productId);
    expect(context?.navigationCatalog?.href, entry.href).toBe(entry.href);
  }
  const rows = [];
  for (const page of sharedPages) {
    const segments = page.url.split('/').filter(Boolean);
    const direct = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      segments.slice(2),
    );
    expect(direct, page.url).toBeTruthy();
    if (!direct || 'redirectUrl' in direct) continue;
    for (const catalog of page.catalogHrefs) {
      const payload = await loadDocsPagePayload(
        'zh-CN',
        'api-reference',
        segments.slice(2),
        `?apiCatalog=${encodeURIComponent(catalog)}`,
      );
      expect(payload, `${page.url} from ${catalog}`).toBeTruthy();
      if (!payload || 'redirectUrl' in payload) continue;
      expect(payload.activePath).toBe(direct.activePath);
      expect(payload.body).toEqual(direct.body);
      const context = payload.sidebarHeader?.apiNavigation;
      if (direct.sidebarHeader?.apiNavigation) {
        expect(
          context?.navigationCatalog?.href,
          `${page.url} from ${catalog}`,
        ).toBe(catalog);
        expect(context?.productId).toBe(
          direct.sidebarHeader.apiNavigation.productId,
        );
        expect(context?.articleCatalog).toEqual(
          direct.sidebarHeader.apiNavigation.articleCatalog,
        );
        expect(payload.sidebarHeader?.platform?.id).toBe(
          context?.navigationCatalog?.platformId,
        );
      } else {
        expect(payload.sidebarHeader).toEqual(direct.sidebarHeader);
      }
      rows.push({
        url: page.url,
        catalog,
        contextBytes: new TextEncoder().encode(JSON.stringify(context ?? null))
          .byteLength,
      });
    }
  }
  expect(rows.length).toBeGreaterThan(4);
  if (process.env.API_NAV_CONTEXT_AUDIT_OUTPUT) {
    writeFileSync(
      process.env.API_NAV_CONTEXT_AUDIT_OUTPUT,
      JSON.stringify(
        {
          localCatalogs: new Set(local.map((entry) => entry.href)).size,
          products: new Set(local.map((entry) => entry.productId)).size,
          sharedPages: sharedPages.length,
          rows,
        },
        null,
        2,
      ),
    );
  }
}, 120_000);
