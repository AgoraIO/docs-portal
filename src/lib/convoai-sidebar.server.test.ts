import { describe, expect, it } from 'vitest';
import platform from '../../content/docs/en/ai/meta.json';
import legacy from '../../content/docs/en/ai/v2/meta.json';
import {
  getDocVersionCatalogPages,
  getDocVersionCatalogScope,
  hasDocVersionCatalog,
} from './doc-version-navigation';
import { loadDocsPagePayload } from './docs-page.server';
import { type DocsSidebarNode, getSidebarBreadcrumb } from './docs-tree';
import { source } from './source.server';

function sidebarUrls(nodes: DocsSidebarNode[]): string[] {
  return nodes.flatMap((node) =>
    node.type === 'page' ? [node.url] : sidebarUrls(node.children),
  );
}

describe('real ConvoAI edition sidebars', () => {
  describe.each([
    { prefix: [], product: 'Agora Conversational AI Platform', meta: platform },
    {
      prefix: ['v2'],
      product: 'Agora Voice Agent API (v2 Engine)',
      meta: legacy,
    },
  ])('$product', ({ prefix, product, meta }) => {
    it('keeps model titles and sidebar labels distinct within their scope', () => {
      const root = `${['/en/ai', ...prefix, 'models'].join('/')}/`;
      const guides = source
        .getPages('en')
        .filter((page) => page.url.startsWith(root));
      const labels: Record<string, string> = meta.sidebarLabels;
      const urls = new Set(guides.map((page) => page.url));
      for (const url of Object.keys(labels)) {
        if (url.includes('/models/')) expect(urls.has(url), url).toBe(true);
      }

      const titles = new Set<string>();
      const entries = new Set<string>();
      for (const { url, data } of guides) {
        const [category] = url.slice(root.length).split('/');
        const title = data.title;
        if (!title) throw new Error(`Missing model title at ${url}`);
        const label = labels[url] ?? title;
        expect(titles.has(title), url).toBe(false);
        titles.add(title);
        expect(data.description, url).toContain(product);
        if (category === 'mllm') {
          expect(label, url).toBe(title);
        } else {
          expect(label, url).not.toMatch(
            / (ASR|LLM|TTS|avatar|Speech-to-Text|Text-to-Speech)$/,
          );
        }
        const entry = `${category}/${label}`;
        expect(entries.has(entry), url).toBe(false);
        entries.add(entry);
      }
    });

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
        'Smart hardware',
        'Best practices',
        'Models',
        'Reference',
      ]);
      expect(payload.sidebarHeader).toBeUndefined();
      const urls = sidebarUrls(payload.sidebar);
      expect(urls).toContain('/en/ai/v2/studio/quickstart');
      expect(urls).toContain('/en/ai/v2/hardware/rokid');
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
