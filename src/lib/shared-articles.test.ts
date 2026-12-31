import { describe, expect, it } from 'vitest';
import { normalizeDocsHref } from './docs-link-normalize';
import { loadDocsPagePayload, loadDocsSearchIndex } from './docs-page.server';
import {
  isSidebarPageActive,
  resolveSidebarActiveSearch,
} from './docs-sidebar-context';
import type { DocsSidebarNode } from './docs-tree';
import { createMachineReadableDocsIndexes } from './llms-index';
import { withProductSidebar } from './product-rest-sidebar';
import { createPublishedDocsRoutes } from './published-docs-routes';
import { canonicalEnglishPages } from './search/english-publication.server';
import {
  sharedArticleHref,
  sharedArticleLink,
  sharedArticles,
} from './shared-articles';
import { getSitemapBaseUrl, getSitemapUrls } from './sitemap';
import { getLLMText, source } from './source.server';
import { createDocsRouteSeoHead, createStaticSeoManifest } from './static-seo';

async function load(url: string) {
  const [locale, tab, ...slugs] = url.slice(1).split('/');
  const p = await loadDocsPagePayload(locale, tab, slugs);
  if (!p || 'redirectUrl' in p) throw new Error(url);
  return p;
}

function links(
  nodes: DocsSidebarNode[],
): Extract<DocsSidebarNode, { type: 'page' }>[] {
  return nodes.flatMap((node) =>
    node.type === 'page' ? [node] : links(node.children),
  );
}

describe.skipIf(import.meta.env.VITE_DOCS_REGION === 'cn')(
  'English shared article entrances',
  () => {
    it.each([...sharedArticles])(
      'serves %s with the original navigation and a single source',
      async (entry, target) => {
        const alias = await load(entry);
        const primary = await load(target);
        expect(alias.activePath).toBe(entry);
        expect(alias.body).toMatchObject({
          kind: 'mdx',
          contentPath: primary.contentPath,
        });
        expect(alias.toc).toEqual(primary.toc);
        expect(primary.toc.length).toBeGreaterThan(0);
        expect(alias.markdownUrl).toBe(target + '.md');
        expect(createDocsRouteSeoHead(alias).links).toContainEqual({
          rel: 'canonical',
          href: getSitemapBaseUrl() + target,
        });
        const [seo] = createStaticSeoManifest({
          pages: [
            { url: entry, canonicalPath: entry, markdownPath: entry + '.md' },
          ],
        });
        expect(seo.canonicalUrl).toBe(getSitemapBaseUrl() + target);
        expect(seo.markdownUrl).toBe(seo.canonicalUrl + '.md');
        const a = source.getPage(entry.split('/').slice(2), 'en');
        const b = source.getPage(target.split('/').slice(2), 'en');
        if (!a || !b) throw new Error('Missing page');
        expect(await getLLMText(a)).toBe(await getLLMText(b));
      },
      30000,
    );
    it('publishes only the primary entries in discovery indexes', async () => {
      const urls = Array.from(sharedArticles).flat();
      const publishedRoutes = createPublishedDocsRoutes({
        canonicalPaths: urls,
        platformPages: [],
      });
      expect(publishedRoutes).toHaveLength(8);
      const sitemap = getSitemapUrls({ pages: publishedRoutes });
      const index = createMachineReadableDocsIndexes({
        baseUrl: 'https://docs.agora.io',
        docsIndex: '',
        locale: 'en',
        publishedRoutes,
      })
        .map((x) => x.content)
        .join('\n');
      const published = canonicalEnglishPages(
        createStaticSeoManifest({ pages: publishedRoutes }),
      ).pages;
      const search = (await loadDocsSearchIndex('en')).map((p) => p.url);
      for (const [entry, target] of sharedArticles) {
        expect(published.has(entry)).toBe(false);
        expect(published.has(target)).toBe(true);
        expect(
          publishedRoutes.find((route) => route.url === entry),
        ).toMatchObject({
          canonicalPath: target,
          markdownPath: target + '.md',
        });
        expect(search).not.toContain(entry);
        expect(search.filter((url) => url === target)).toHaveLength(1);
        expect(sitemap).not.toContain(getSitemapBaseUrl() + entry);
        expect(sitemap).toContain(getSitemapBaseUrl() + target);
        expect(index).not.toContain(entry + '.md');
        expect(index).toContain(target + '.md');
      }
    }, 60000);
    it('keeps the Build context distinct from the REST menu and propagates it to sibling links', async () => {
      const entry =
        '/en/realtime-media/marketplace/build/connect-to-agora-services/provisioning';
      const link = sharedArticleLink(entry);
      if (!link?.search) throw new Error('Missing product context');
      const product = await load(entry);
      const api = await load(link.url);
      const page = await withProductSidebar(
        api,
        link.search.from,
        ({ locale, tab, slugSegments }) =>
          load('/' + [locale, tab, ...slugSegments].join('/')),
        link.search.fromScope,
      );
      expect(page.breadcrumb).toEqual(product.breadcrumb);
      expect(page.navigation).toEqual(product.navigation);
      const rest = links(page.sidebar).find(
        (n) =>
          n.url === link.url && n.search?.fromScope?.endsWith('/reference'),
      );
      expect(rest?.search?.from).toBe(link.search.from);
      expect(
        links(page.sidebar).filter((n) =>
          isSidebarPageActive(n, link.url, rest?.search ?? {}),
        ),
      ).toEqual([rest]);
      const selected = resolveSidebarActiveSearch(
        page.sidebar,
        link.url,
        link.search,
      );
      expect(
        links(page.sidebar)
          .filter((n) => isSidebarPageActive(n, link.url, selected))
          .map((n) => n.search),
      ).toEqual([link.search]);
      if (page.body.kind !== 'mdx') throw new Error('Missing body');
      const next = normalizeDocsHref('./usage?a=1#usage', {
        contentPath: page.body.linkBase,
      });
      expect(next.href).toBe(
        sharedArticleHref(
          entry.replace('provisioning', 'usage') + '?a=1#usage',
        ),
      );
      expect(next.href).toContain('fromScope=');
      expect(
        normalizeDocsHref('./usage', { contentPath: api.contentPath }).href,
      ).toBe('/en/api-reference/api-ref/extensions-marketplace/usage');
      expect(
        sharedArticleHref('/zh-CN/ai/device-kit/build/demo-server-apis'),
      ).toBe('/zh-CN/ai/device-kit/build/demo-server-apis');
    });
  },
);
