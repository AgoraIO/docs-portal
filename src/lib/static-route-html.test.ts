import { describe, expect, it } from 'vitest';
import { createStaticRouteHtml } from './static-route-html';
import { createStaticSeoManifest } from './static-seo';

const QUICKSTART_PAGE = {
  canonicalUrl: 'https://docs.agora.io/en/ai/get-started/quickstart',
  description: 'Build a voice agent.',
  imageUrl: 'https://assets-docs.agora.io/og/voice-agent.png',
  title: 'Voice agent quickstart | Agora Docs',
  url: '/en/ai/get-started/quickstart',
};
const SPA_HTML =
  '<html><head><title>Agora Docs</title></head><body><div id="root"></div><script src="/assets/app.js"></script></body></html>';

describe('static route HTML', () => {
  it('keeps a prerendered article body while applying route metadata', () => {
    const result = createStaticRouteHtml({
      page: QUICKSTART_PAGE,
      routeHtml:
        '<html><head><title>Agora Docs</title></head><body><main><article><div data-static-docs-body>Install Agora skills</div></article></main></body></html>',
      spaHtml: SPA_HTML,
    });

    expect(result).toContain(
      '<div data-static-docs-body>Install Agora skills</div>',
    );
    expect(result).toContain(
      '<title>Voice agent quickstart | Agora Docs</title>',
    );
  });

  it('prioritizes render-blocking CSS ahead of speculative preloads', () => {
    const result = createStaticRouteHtml({
      page: QUICKSTART_PAGE,
      routeHtml:
        '<html><head><link rel="preload" as="image" href="/agora-logo.png"><link rel="preload" as="image" href="/hero.png"><link crossorigin rel="stylesheet" href="/assets/app.css"><link rel="modulepreload" href="/assets/app.js"><link rel="modulepreload" href="/assets/route.js" fetchpriority="high"></head><body><article><div data-static-docs-body>Install Agora skills</div></article></body></html>',
      spaHtml: SPA_HTML,
    });

    expect(result).toContain(
      '<link rel="preload" as="image" href="/agora-logo.png" fetchpriority="low">',
    );
    expect(result).toContain(
      '<link rel="preload" as="image" href="/hero.png">',
    );
    expect(result).toContain(
      '<link crossorigin rel="stylesheet" href="/assets/app.css" fetchpriority="high">',
    );
    expect(result).toContain(
      '<link rel="modulepreload" href="/assets/app.js" fetchpriority="low">',
    );
    expect(result).toContain(
      '<link rel="modulepreload" href="/assets/route.js" fetchpriority="low">',
    );
  });

  it('fails when a production canonical route has no prerendered HTML', () => {
    expect(() =>
      createStaticRouteHtml({
        page: QUICKSTART_PAGE,
        spaHtml: SPA_HTML,
      }),
    ).toThrow('Missing prerendered HTML for canonical route');
  });

  it('rejects an existing route file that still contains only the SPA shell', () => {
    expect(() =>
      createStaticRouteHtml({
        page: QUICKSTART_PAGE,
        routeHtml: SPA_HTML,
        spaHtml: SPA_HTML,
      }),
    ).toThrow('Missing prerendered HTML for canonical route');
  });

  it('rejects a canonical route whose marked docs body is empty', () => {
    expect(() =>
      createStaticRouteHtml({
        page: QUICKSTART_PAGE,
        routeHtml:
          '<html><head><title>Agora Docs</title></head><body><main><article><div data-static-docs-body></div></article></main></body></html>',
        spaHtml: SPA_HTML,
      }),
    ).toThrow('Missing prerendered HTML for canonical route');
  });

  it('rejects a canonical route that only rendered the content skeleton', () => {
    expect(() =>
      createStaticRouteHtml({
        page: QUICKSTART_PAGE,
        routeHtml:
          '<html><head><title>Agora Docs</title></head><body><main><article><div data-static-docs-body><div data-testid="docs-content-skeleton"><span></span></div></div></article></main></body></html>',
        spaHtml: SPA_HTML,
      }),
    ).toThrow('Missing prerendered HTML for canonical route');
  });

  it.each(['en', 'zh-CN'])(
    'preserves a declared empty source page in %s',
    (locale) => {
      const [page] = createStaticSeoManifest({
        pages: [
          {
            title: 'Common',
            url: `/${locale}/api-reference/common`,
            migrationWarnings: [{ code: 'empty-source-body' }],
          },
        ],
      });
      const routeHtml =
        '<html><head></head><body><article><header>Common</header><div data-static-docs-body><!--$--><div class="docs-body"></div><!--/$--></div></article></body></html>';

      const result = createStaticRouteHtml({
        page,
        routeHtml,
        spaHtml: SPA_HTML,
      });

      expect(result).toContain('<div class="docs-body"></div>');
      expect(result).not.toContain('<div id="root"></div>');
    },
  );

  it.each([
    undefined,
    SPA_HTML,
    '<html><head></head><body><article>Common</article></body></html>',
    '<html><head></head><body><article><div data-static-docs-body><div data-testid="docs-content-skeleton"></div></div></article></body></html>',
  ])(
    'still rejects incomplete rendering for a declared empty source page (%#)',
    (routeHtml) => {
      expect(() =>
        createStaticRouteHtml({
          page: { ...QUICKSTART_PAGE, allowEmptyBody: true },
          routeHtml,
          spaHtml: SPA_HTML,
        }),
      ).toThrow('Missing prerendered HTML for canonical route');
    },
  );

  it.each([
    '<aside>本页目录</aside>',
    '<aside><img src="/toc.png"></aside>',
    '<footer><pre>Page controls</pre></footer>',
  ])(
    'does not count article controls outside the docs body (%#)',
    (controls) => {
      expect(() =>
        createStaticRouteHtml({
          page: QUICKSTART_PAGE,
          routeHtml: `<html><head></head><body><article><div data-static-docs-body><div></div></div>${controls}</article></body></html>`,
          spaHtml: SPA_HTML,
        }),
      ).toThrow('Missing prerendered HTML for canonical route');
    },
  );

  it('accepts nested media inside the docs body', () => {
    expect(() =>
      createStaticRouteHtml({
        page: QUICKSTART_PAGE,
        routeHtml:
          '<html><head></head><body><article><div data-static-docs-body><div><img src="/diagram.png"></div></div></article></body></html>',
        spaHtml: SPA_HTML,
      }),
    ).not.toThrow();
  });

  it('allows the SPA shell for routes omitted by a focused build', () => {
    const result = createStaticRouteHtml({
      allowSpaFallback: true,
      page: {
        ...QUICKSTART_PAGE,
        canonicalUrl: 'https://docs.agora.io/en/ai/build/start-stop-agent',
        description: 'Control an agent.',
        title: 'Start and stop an agent | Agora Docs',
        url: '/en/ai/build/start-stop-agent',
      },
      spaHtml: SPA_HTML,
    });

    expect(result).toContain('<script src="/assets/app.js"></script>');
    expect(result).toContain(
      '<title>Start and stop an agent | Agora Docs</title>',
    );
  });
});
