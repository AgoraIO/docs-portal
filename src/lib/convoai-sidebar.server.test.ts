import { describe, expect, it } from 'vitest';
import {
  getDocVersionCatalogPages,
  getDocVersionCatalogScope,
  hasDocVersionCatalog,
} from './doc-version-navigation';
import { loadDocsPagePayload } from './docs-page.server';
import { type DocsSidebarNode, getSidebarBreadcrumb } from './docs-tree';

function sidebarUrls(nodes: DocsSidebarNode[]): string[] {
  return nodes.flatMap((node) =>
    node.type === 'page' ? [node.url] : sidebarUrls(node.children),
  );
}

describe('real ConvoAI edition sidebars', () => {
  describe.each([
    { prefix: [], product: 'Agora Conversational AI Platform' },
    { prefix: ['v2'], product: 'Agora Voice Agent API (v2 Engine)' },
  ])('$product', ({ prefix, product }) => {
    it.each(['asr', 'llm', 'tts'])(
      'identifies the edition and role of OpenAI %s with a short sidebar label',
      async (stage) => {
        const payload = await loadDocsPagePayload('en', 'ai', [
          ...prefix,
          'models',
          stage,
          'openai',
        ]);
        if (!payload || 'redirectUrl' in payload)
          throw new Error('Expected an OpenAI model guide');
        expect(payload.title).toBe(`OpenAI ${stage.toUpperCase()}`);
        expect(payload.description).toContain(product);
        const trail = getSidebarBreadcrumb(payload.sidebar, payload.activePath);
        expect(trail.at(-1)?.title).toBe('OpenAI');
      },
    );
  });

  it.each([[], ['api-ref', 'server-sdk', 'go']])(
    'has a version-aware Voice Agents catalog for %s',
    async (...slug) => {
      const payload = await loadDocsPagePayload('en', 'api-reference', slug);
      if (!payload || 'redirectUrl' in payload)
        throw new Error('Expected Reference content');
      expect(hasDocVersionCatalog(payload.sidebar, payload.activePath)).toBe(
        true,
      );
      const catalog = payload.sidebar.find(
        (node) =>
          node.type === 'section' &&
          getDocVersionCatalogScope(payload.activePath, node.id),
      );
      if (catalog?.type !== 'section')
        throw new Error('Missing Voice Agents section');
      const scope = getDocVersionCatalogScope(payload.activePath, catalog.id);
      if (!scope) throw new Error('Missing catalog registration');
      const platformUrls = sidebarUrls(
        getDocVersionCatalogPages(catalog.children, scope, 'v2'),
      );
      const legacyUrls = sidebarUrls(
        getDocVersionCatalogPages(catalog.children, scope, 'v1'),
      );
      for (const language of ['python', 'typescript', 'go']) {
        expect(platformUrls).toContain(
          `/en/api-reference/api-ref/server-sdk/${language}`,
        );
        expect(legacyUrls).toContain(
          `/en/api-reference/api-ref/server-sdk/v2/${language}`,
        );
      }
      expect(platformUrls).toContain(
        '/en/api-reference/api-ref/conversational-ai',
      );
      expect(legacyUrls).toContain(
        '/en/api-reference/api-ref/conversational-ai/v2',
      );
    },
  );

  it.each([{ slug: ['v2'] }, { slug: ['v2', 'build', 'managed-mode'] }])(
    'scopes the legacy sidebar to the legacy guides for $slug',
    async ({ slug }) => {
      const payload = await loadDocsPagePayload('en', 'ai', slug);
      if (!payload || 'redirectUrl' in payload)
        throw new Error('Expected a legacy guide');
      expect(payload.sidebar.map((node) => node.title)).toEqual([
        'Voice Agent overview',
        'Release notes',
        'Get started',
        'Agent Studio',
        'Build',
        'Best practices',
        'Models',
        'Reference',
      ]);
      expect(payload.sidebarHeader).toBeUndefined();
      const urls = sidebarUrls(payload.sidebar);
      expect(urls).toContain('/en/ai/v2/studio/quickstart');
      expect(urls).not.toContain('/en/ai');
      expect(
        urls.filter((url) => url === '/en/ai/v2/reference/pricing'),
      ).toHaveLength(1);
      expect(urls.some((url) => url.startsWith('/en/ai/device-kit'))).toBe(
        false,
      );
      expect(urls.some((url) => url.includes('/platform'))).toBe(false);
    },
  );

  it('keeps Platform SDK links and Device Kit, and excludes legacy and deferred content', async () => {
    const payload = await loadDocsPagePayload('en', 'ai', []);
    if (!payload || 'redirectUrl' in payload)
      throw new Error('Expected a Platform guide');
    const urls = sidebarUrls(payload.sidebar);
    for (const language of ['python', 'typescript', 'go']) {
      expect(urls).toContain(
        `/en/api-reference/api-ref/server-sdk/${language}`,
      );
    }
    expect(urls).toContain('/en/api-reference/api-ref/conversational-ai');
    expect(urls).toContain('/en/ai/reference/pricing');
    expect(urls).toContain('/en/ai/studio/quickstart');
    expect(urls).toContain('/en/ai/device-kit/build/device-controls');
    expect(urls).not.toContain('/en/ai/models/tts/generic-http');
    expect(urls.some((url) => url.startsWith('/en/ai/v2'))).toBe(false);
    expect(payload.sidebarHeader).toBeUndefined();
  });

  it('keeps the API selector context while removing retired operations', async () => {
    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'api-ref',
      'conversational-ai',
      'start-session',
    ]);
    if (!payload || 'redirectUrl' in payload)
      throw new Error('Expected a Platform API page');
    const urls = sidebarUrls(payload.sidebar);
    expect(urls).toContain(
      '/en/api-reference/api-ref/conversational-ai/start-session',
    );
    for (const operation of ['speak', 'inject-context', 'interrupt']) {
      expect(urls).not.toContain(
        `/en/api-reference/api-ref/conversational-ai/${operation}`,
      );
    }
    expect(urls.some((url) => url.includes('/conversational-ai/v2'))).toBe(
      false,
    );
    expect(payload.sidebarHeader).not.toHaveProperty('backHref');
  });
});
