import { describe, expect, it, vi } from 'vitest';
import { loadDocsPagePayload } from './docs-page.server';
import type { DocsSidebarNode } from './docs-tree';
import {
  getProductSidebarSource,
  withProductSidebar,
} from './product-rest-sidebar';
import { realtimeMediaApiReferenceLinks } from './realtime-media-api-reference-links';

async function load(path: string) {
  const [locale, tab, ...slug] = path.slice(1).split('/');
  const page = await loadDocsPagePayload(locale, tab, slug);
  if (!page || 'redirectUrl' in page)
    throw new Error('Missing document: ' + path);
  return page;
}

function flatten(nodes: DocsSidebarNode[]): DocsSidebarNode[] {
  return nodes.flatMap((n) =>
    n.type === 'page' ? [n] : [n, ...flatten(n.children)],
  );
}

describe('English product REST menus', () => {
  it.each(realtimeMediaApiReferenceLinks.filter((p) => 'restUrl' in p))(
    'embeds the existing reference for $productSlug',
    async (product) => {
      const deep = ['iot', 'agora-analytics', 'flexible-classroom'].includes(
        product.productSlug,
      );
      const path =
        '/en/realtime-media/' +
        product.productSlug +
        (deep ? '/product-overview' : '');
      const page = await load(path);
      const menu = flatten(page.sidebar).find((n) => n.title === 'RESTful API');
      if (menu?.type !== 'section') throw new Error('Missing menu for ' + path);
      expect(menu.collapsible).toBe(true);
      const children = flatten(menu.children);
      const urls = children.filter((n) => n.type === 'page').map((n) => n.url);
      expect(urls).toContain(product.restUrl);
      expect(new Set(urls).size).toBe(urls.length);
      expect(
        children.every((n) =>
          n.type === 'section'
            ? typeof n.collapsible === 'boolean'
            : n.search?.from === path && !n.external,
        ),
      ).toBe(true);
      if (product.productSlug === 'iot')
        expect(urls).toContain(
          '/en/api-reference/api-ref/rtc/query-channel-list',
        );
      if (product.productSlug === 'im')
        expect(
          menu.children.some(
            (n) =>
              n.type === 'section' && n.title === 'Manage messaging and users',
          ),
        ).toBe(true);
    },
  );

  it('keeps Preview groups, method labels, and the product sidebar on its own endpoints only', async () => {
    const product = await load('/en/ai/platform');
    const api = await load(
      '/en/api-reference/api-ref/conversational-ai/platform/create-agent',
    );
    const groups = flatten(product.sidebar).filter(
      (n) => n.title === 'Agents' && n.type === 'section',
    );
    expect(groups).toHaveLength(1);
    const links = flatten(product.sidebar).filter(
      (n) => n.type === 'page' && n.url === api.activePath,
    );
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({
      method: 'POST',
      search: { from: product.activePath },
    });
    const fetchProduct = vi.fn(async () => product);
    expect(await withProductSidebar(api, undefined, fetchProduct)).toBe(api);
    expect(fetchProduct).not.toHaveBeenCalled();
    const restored = await withProductSidebar(
      api,
      product.activePath,
      fetchProduct,
    );
    if (restored.navigation.next) {
      expect(
        new URL(
          restored.navigation.next.url,
          'https://docs.test',
        ).searchParams.get('from'),
      ).toBe(product.activePath);
    }
    expect(
      await withProductSidebar(api, product.activePath, fetchProduct),
    ).toMatchObject({
      activePath: api.activePath,
      activeTab: 'ai',
      sidebar: product.sidebar,
      body: api.body,
    });
    const unrelated = await load(
      '/en/api-reference/api-ref/rtc/create-ban-rule',
    );
    expect(
      await withProductSidebar(unrelated, product.activePath, fetchProduct),
    ).toBe(unrelated);
    expect(getProductSidebarSource('//example.com')).toBeUndefined();
    expect(
      getProductSidebarSource('/en/ai/../../api-reference'),
    ).toBeUndefined();
  });
  it('shows one Main edition REST menu without Preview endpoints', async () => {
    const page = await load('/en/ai');
    const entries = flatten(page.sidebar).filter((n) =>
      /^REST(ful)? API$/.test(n.title),
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].type).toBe('section');
    const nodes = flatten(page.sidebar);
    expect(
      nodes.some(
        (n) => n.type === 'page' && n.url.endsWith('/conversational-ai/join'),
      ),
    ).toBe(true);
    expect(
      nodes.some(
        (n) => n.type === 'page' && n.url.endsWith('/platform/create-agent'),
      ),
    ).toBe(false);
  });
});

describe('authored REST method metadata in real English navigation', () => {
  it.each([
    ['media-pull', '', 'media-pull', 'restful-authentication'],
    ['media-push', '', 'media-push', 'restful-authentication'],
    [
      'agora-analytics',
      '/product-overview',
      'agora-analytics/analytics-rest-api',
      'analytics-restful-authentication',
    ],
  ])(
    'retains the configured overview/authentication order in the embedded %s menu',
    async (product, suffix, article, authentication) => {
      const productPage = await load(`/en/realtime-media/${product}${suffix}`);
      const rest = flatten(productPage.sidebar).find(
        (n) => n.type === 'section' && n.title === 'RESTful API',
      );
      if (rest?.type !== 'section')
        throw new Error('Missing embedded REST menu');
      const links = flatten(rest.children).filter((n) => n.type === 'page');
      expect(links[0]).toMatchObject({
        url: `/en/api-reference/api-ref/${article}`,
      });
      expect(links[1]).toMatchObject({
        url: `/en/api-reference/api-ref/${product}/${authentication}`,
      });
      expect(
        new Set(links.map((n) => (n.type === 'page' ? n.url : ''))).size,
      ).toBe(links.length);
    },
  );
  it('keeps Reference catalog REST entrances as links into their own directories', async () => {
    const catalog = await load('/en/api-reference');
    for (const title of [
      'Voice Agents',
      'RTC',
      'Signaling',
      'Chat',
      'Flexible Classroom',
      'Media Pull',
      'Media Push',
      'Analytics',
      'Console',
      'Extensions Marketplace',
    ]) {
      const group = catalog.sidebar.find((node) => node.title === title);
      if (group?.type !== 'section') throw new Error(`Missing ${title}`);
      const entrance = group.children.find((node) => node.title === 'REST API');
      expect(entrance, title).toMatchObject({ type: 'page' });
      expect(entrance, title).not.toHaveProperty('linked');
      expect(entrance, title).not.toHaveProperty('showNavigationArrow');
    }
  });

  it.each([
    ['media-push', '', 'media-push', 5],
    ['media-pull', '', 'media-pull', 4],
    [
      'flexible-classroom',
      '/product-overview',
      'flexible-classroom/classroom-rest-api',
      17,
    ],
    [
      'agora-analytics',
      '/product-overview',
      'agora-analytics/analytics-rest-api',
      14,
    ],
  ] as const)(
    'retains %s as one article with its operations in the TOC',
    async (product, suffix, article, count) => {
      const productPath = `/en/realtime-media/${product}${suffix}`;
      const referencePath = `/en/api-reference/api-ref/${article}`;
      const reference = await load(referencePath);
      const menu = flatten((await load(productPath)).sidebar);
      const links = menu.filter(
        (n) => n.type === 'page' && n.url.split('#')[0] === referencePath,
      );
      expect(links).toHaveLength(1);
      expect(links[0]).toMatchObject({
        url: referencePath,
        search: { from: productPath },
      });
      expect(links[0]).not.toHaveProperty('method');
      expect(reference.toc.length).toBeGreaterThanOrEqual(count);
    },
  );

  it.each(['v5', 'v6'])(
    'labels single-operation STT %s MDX pages without changing OpenAPI v7 methods',
    async (version) => {
      const reference = await load(
        `/en/api-reference/api-ref/speech-to-text/rest-api-${version}/start`,
      );
      const nodes = flatten(reference.sidebar);
      for (const [operation, method] of Object.entries({
        acquire: 'POST',
        start: 'POST',
        query: 'GET',
        stop: 'DELETE',
        update: 'PATCH',
      })) {
        expect(
          nodes.find(
            (n) =>
              n.type === 'page' &&
              n.url.endsWith(`/rest-api-${version}/${operation}`),
          ),
        ).toMatchObject({ method });
      }
      expect(
        nodes.find(
          (n) =>
            n.type === 'page' &&
            n.url === '/en/api-reference/api-ref/speech-to-text/join',
        ),
      ).toMatchObject({ method: 'POST' });
    },
  );
});
