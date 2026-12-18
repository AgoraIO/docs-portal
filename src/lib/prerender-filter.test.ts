import { describe, expect, it } from 'vitest';
import { getOpenApiPrerenderPaths } from './openapi/lanes';
import { shouldPrerenderRoute } from './prerender-filter';
import { createDocsPrerenderPaths } from './prerender-pages';

describe('shouldPrerenderRoute', () => {
  it('never emits a cached response for runtime API routes', () => {
    expect(shouldPrerenderRoute('/api/search')).toBe(false);
    expect(shouldPrerenderRoute('/api/health')).toBe(false);
    expect(shouldPrerenderRoute('/api')).toBe(false);
  });
  it('keeps ordinary docs pages in the crawler output', () => {
    expect(shouldPrerenderRoute('/en/introduction/about-agora')).toBe(true);
    expect(shouldPrerenderRoute('/zh-CN/ai/quick-start')).toBe(true);
  });

  it('does not special-case legacy raw markdown routes', () => {
    expect(shouldPrerenderRoute('/en/introduction/about-agora.md')).toBe(true);
  });

  it('includes openapi endpoint canonical routes for static generation', () => {
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/conversational-ai/v2/join',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/zh-CN/api-reference/api-ref/conversational-ai/join',
    );
  });

  it('seeds canonical source pages instead of relying on crawled links', () => {
    const paths = createDocsPrerenderPaths({
      openApiPaths: ['/en/api-reference/api-ref/conversational-ai/v2/join'],
      pages: [
        { url: '/zh-CN/ai/domain-overview' },
        { url: '/en/introduction/about-agora' },
      ],
    });

    expect(paths).toEqual([
      '/',
      '/en/api-reference/api-ref/conversational-ai/v2/join',
      '/en/introduction/about-agora',
    ]);
    expect(paths).toContain('/en/introduction/about-agora');
    expect(paths).not.toContain('/zh-CN/ai/domain-overview');
    expect(paths).toContain('/en/api-reference/api-ref/conversational-ai/v2/join');
  });
});
