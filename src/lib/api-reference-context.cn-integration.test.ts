import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { zhCNApiReferenceCards } from './api-reference-cards-data.zh-cn';
import {
  collectApiSharedPages,
  resolveApiReferenceContext,
} from './api-reference-context.zh-cn';
import { loadDocsPagePayload } from './docs-page.server';
import { source } from './source';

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
