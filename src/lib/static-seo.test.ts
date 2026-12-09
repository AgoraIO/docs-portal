import { describe, expect, it } from 'vitest';
import {
  createStaticSeoHead,
  createStaticSeoManifest,
  getDocsOgImageUrl,
  injectStaticSeoHead,
} from './static-seo';

describe('static SEO metadata', () => {
  it('allows empty bodies only for the exact empty-source-body migration warning', () => {
    const pages = createStaticSeoManifest({
      pages: [
        {
          url: '/zh-CN/api-reference/empty',
          migrationWarnings: [{ code: 'empty-source-body' }],
        },
        {
          url: '/en/api-reference/empty',
          migrationWarnings: [{ code: 'empty-source-body' }],
        },
        { url: '/zh-CN/api-reference/ordinary' },
        {
          url: '/zh-CN/api-reference/other-warning',
          migrationWarnings: [{ code: 'source-empty' }],
        },
      ],
    });

    expect(
      pages.filter((page) => page.allowEmptyBody).map((page) => page.url),
    ).toEqual(['/en/api-reference/empty', '/zh-CN/api-reference/empty']);
    expect(
      pages.find((page) => page.url.endsWith('/ordinary')),
    ).not.toHaveProperty('allowEmptyBody');
    expect(
      pages.find((page) => page.url.endsWith('/other-warning')),
    ).not.toHaveProperty('allowEmptyBody');
  });

  it('creates page-specific crawler metadata from docs pages', () => {
    expect(
      createStaticSeoManifest({
        baseUrl: 'https://docs.example.com',
        pages: [
          {
            description: ' Build with Agora. ',
            title: 'Introduction',
            url: '/en/introduction',
          },
          {
            description: 'Readable only.',
            title: 'Markdown',
            url: '/en/introduction.md',
          },
        ],
      }),
    ).toEqual([
      {
        canonicalUrl: 'https://docs.example.com/en/introduction',
        description: 'Build with Agora.',
        imageUrl:
          'https://assets-docs.agora.io/og/agora-docs-og-introduction.png',
        markdownUrl: 'https://docs.example.com/en/introduction.md',
        title: 'Introduction | Agora Docs',
        url: '/en/introduction',
      },
    ]);
  });

  it('brands Chinese titles and sharing metadata as Shengwang', () => {
    const head = createStaticSeoHead({
      title: '快速开始',
      url: '/zh-CN/ai/get-started/quick-start',
    });
    expect(head.meta).toContainEqual({ title: '快速开始 | 声网文档中心' });
    expect(head.meta).toContainEqual({
      property: 'og:site_name',
      content: '声网文档中心',
    });
    expect(head.meta).toContainEqual({
      property: 'og:image',
      content: 'https://docs.agora.io/shengwang-docs-og.png',
    });
    const homeHead = createStaticSeoHead({
      title: '声网文档中心',
      url: '/zh-CN/introduction',
    });
    expect(homeHead.meta).toContainEqual({ title: '声网文档中心' });
    expect(homeHead.meta).toContainEqual({
      name: 'description',
      content:
        '声网文档中心：对话式 AI、实时音视频、实时消息、SDK 下载与 API 参考。',
    });
  });

  it('injects route metadata into the static SPA shell', () => {
    const html = [
      '<html>',
      '<head>',
      '<title>Agora Docs</title>',
      '<meta name="description" content="Global description">',
      '<meta property="og:title" content="Global">',
      '<link type="text/markdown" rel="alternate" href="https://old.example.com/page.md">',
      '</head>',
      '<body></body>',
      '</html>',
    ].join('');

    const result = injectStaticSeoHead(html, {
      description: 'Use <video> safely & quickly.',
      title: 'Video "Quickstart"',
      url: '/en/realtime-media/video',
    });

    expect(result).toContain(
      '<title>Video &quot;Quickstart&quot; | Agora Docs</title>',
    );
    expect(result).toContain(
      '<meta name="description" content="Use &lt;video&gt; safely &amp; quickly.">',
    );
    expect(result).toContain(
      '<link rel="canonical" href="https://docs.agora.io/en/realtime-media/video">',
    );
    expect(result).toContain(
      '<link rel="alternate" type="text/markdown" href="https://docs.agora.io/en/realtime-media/video.md">',
    );
    expect(result.match(/type="text\/markdown"/g)).toHaveLength(1);
    expect(result).toContain(
      '<meta property="og:url" content="https://docs.agora.io/en/realtime-media/video">',
    );
    expect(result).toContain(
      '<meta name="twitter:card" content="summary_large_image">',
    );
    expect(result).toContain(
      '<meta property="og:image" content="https://assets-docs.agora.io/og/agora-docs-og-realtime-media.png">',
    );
    expect(result).not.toContain('Global description');
  });

  it('selects OG images by docs category with a fallback', () => {
    expect(getDocsOgImageUrl('/en/ai/get-started/quickstart')).toBe(
      'https://assets-docs.agora.io/og/agora-docs-og-voice-agent.png',
    );
    expect(getDocsOgImageUrl('/zh-CN/realtime-media/rtc/android')).toBe(
      'https://docs.agora.io/shengwang-docs-og.png',
    );
    expect(
      getDocsOgImageUrl('/en/api-reference/api-ref/server-sdk/python'),
    ).toBe('https://assets-docs.agora.io/og/agora-docs-og-reference.png');
    expect(getDocsOgImageUrl('/en/unknown-section/page')).toBe(
      'https://assets-docs.agora.io/og/agora-docs-og-overview.png',
    );
  });

  it('uses the same category image for Open Graph and Twitter cards', () => {
    const head = createStaticSeoHead({
      title: 'Video calling',
      url: '/en/realtime-media/video',
    });
    const ogImage = head.meta.find(
      (entry) => 'property' in entry && entry.property === 'og:image',
    );
    const twitterImage = head.meta.find(
      (entry) => 'name' in entry && entry.name === 'twitter:image',
    );

    expect(ogImage).toEqual({
      property: 'og:image',
      content:
        'https://assets-docs.agora.io/og/agora-docs-og-realtime-media.png',
    });
    expect(twitterImage).toEqual({
      name: 'twitter:image',
      content:
        'https://assets-docs.agora.io/og/agora-docs-og-realtime-media.png',
    });
  });

  it('injects public docs URLs when no site URL env is configured', () => {
    const previousSiteUrl = process.env.SITE_URL;
    const previousViteSiteUrl = process.env.VITE_SITE_URL;
    const previousPublicSiteUrl = process.env.PUBLIC_SITE_URL;

    delete process.env.SITE_URL;
    delete process.env.VITE_SITE_URL;
    delete process.env.PUBLIC_SITE_URL;

    try {
      const result = injectStaticSeoHead(
        '<html><head></head><body></body></html>',
        {
          title: 'Introduction',
          url: '/en/introduction',
        },
      );

      expect(result).toContain(
        '<link rel="canonical" href="https://docs.agora.io/en/introduction">',
      );
      expect(result).toContain(
        '<meta property="og:url" content="https://docs.agora.io/en/introduction">',
      );
      expect(result).not.toContain('agora-docs-portal.vercel.app');
      expect(result).not.toContain('docs-legacy.agora.io');
    } finally {
      restoreEnvValue('SITE_URL', previousSiteUrl);
      restoreEnvValue('VITE_SITE_URL', previousViteSiteUrl);
      restoreEnvValue('PUBLIC_SITE_URL', previousPublicSiteUrl);
    }
  });

  it('injects manifest metadata without normalizing titles twice', () => {
    const result = injectStaticSeoHead(
      '<html><head></head><body></body></html>',
      {
        canonicalUrl: 'https://docs.example.com/en/introduction',
        description: 'Intro docs.',
        imageUrl: 'https://docs.example.com/og/docs.png',
        title: 'Introduction | Agora Docs',
        url: '/en/introduction',
      },
    );

    expect(result).toContain('<title>Introduction | Agora Docs</title>');
    expect(result).not.toContain('Introduction | Agora Docs | Agora Docs');
  });

  it('keeps platform views canonical to the parent and links platform markdown', () => {
    const [page] = createStaticSeoManifest({
      baseUrl: 'https://docs.example.com',
      pages: [
        {
          canonicalPath: '/en/api-reference/api-ref/uikit-sdk',
          markdownPath: '/en/api-reference/api-ref/uikit-sdk/ios.md',
          title: 'Fastboard API',
          url: '/en/api-reference/api-ref/uikit-sdk/ios',
        },
      ],
    });

    expect(page).toMatchObject({
      canonicalUrl:
        'https://docs.example.com/en/api-reference/api-ref/uikit-sdk',
      markdownUrl:
        'https://docs.example.com/en/api-reference/api-ref/uikit-sdk/ios.md',
      url: '/en/api-reference/api-ref/uikit-sdk/ios',
    });
    if (!page) {
      throw new Error('Expected platform SEO metadata');
    }

    const head = createStaticSeoHead(page);
    expect(head.links).toContainEqual({
      href: 'https://docs.example.com/en/api-reference/api-ref/uikit-sdk',
      rel: 'canonical',
    });
    expect(head.links).toContainEqual({
      href: 'https://docs.example.com/en/api-reference/api-ref/uikit-sdk/ios.md',
      rel: 'alternate',
      type: 'text/markdown',
    });
  });
});

function restoreEnvValue(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
    return;
  }

  process.env[key] = value;
}
