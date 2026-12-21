import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isRetiredCnDocsPath } from '../retired-cn-docs.mjs';
import gscObservedRedirects from './gsc-observed-redirects.json';
import posthogObservedRedirects from './posthog-observed-redirects.json';
import posthogRevalidatedRedirects from './posthog-revalidated-404s.json';
import redirectsConfig from './redirects.json';
import staticRedirects from './static-redirects.json';

type LegacySitemapRedirectRule = {
  legacyPath: string;
  legacySearch?: string;
  preserveSearch: boolean;
  target: string;
};

type StaticRedirectRule = {
  p: string;
  q?: string;
  s?: 0;
  t: string;
};

type VercelRedirect = {
  destination: string;
  has?: Array<{
    key: string;
    type: string;
    value: string;
  }>;
  preserveQueryParams?: boolean;
  source: string;
  statusCode: number;
};

type VercelRoute = {
  continue?: boolean;
  dest?: string;
  has?: Array<{
    key: string;
    type: string;
    value: string;
  }>;
  headers?: Record<string, string>;
  src: string;
  status?: number;
};

describe('legacy redirect Vercel artifacts', () => {
  const legacyRules = redirectsConfig.rules as LegacySitemapRedirectRule[];
  const vercelConfig = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    bulkRedirectsPath: string;
    redirects?: VercelRedirect[];
    rewrites?: unknown[];
    routes?: VercelRoute[];
  };
  it('does not redirect into the retired RTC product folders', () => {
    const retiredFolder =
      /^\/en\/realtime-media\/(video|voice|interactive-live-streaming|broadcast-streaming)(\/|$)/;
    const destinations = [
      ...(vercelConfig.redirects ?? []).map((rule) => rule.destination),
      ...(vercelConfig.routes ?? []).flatMap((route) => [
        route.dest ?? '',
        route.headers?.Location ?? '',
      ]),
      ...bulkRedirects.map((rule) => rule.destination),
      ...(staticRedirects as StaticRedirectRule[]).map((rule) => rule.t),
    ];

    expect(
      destinations.filter((destination) => retiredFolder.test(destination)),
    ).toEqual([]);
  });

  const bulkRedirects = JSON.parse(
    readFileSync('vercel-legacy-redirects.json', 'utf8'),
  ) as VercelRedirect[];
  const publishedRedirects = [
    ...bulkRedirects,
    ...(vercelConfig.redirects ?? []),
  ];

  it('keeps the committed artifacts aligned with the legacy redirect rules', () => {
    expect(staticRedirects).toHaveLength(
      [
        ...legacyRules,
        ...gscObservedRedirects,
        ...posthogRevalidatedRedirects,
        ...posthogObservedRedirects,
      ].filter(
        (rule) =>
          !isRetiredCnDocsPath(rule.legacyPath) &&
          !isRetiredCnDocsPath(rule.target),
      ).length,
    );
    expect(vercelConfig.bulkRedirectsPath).toBe('vercel-legacy-redirects.json');
    expect(vercelConfig.rewrites).toBeUndefined();
  });

  it('stays within Vercel redirect limits and schema', () => {
    expect(bulkRedirects.length).toBeLessThanOrEqual(1_000);
    expect(vercelConfig.redirects?.length ?? 0).toBeLessThanOrEqual(2_048);
    expect(vercelConfig.redirects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ preserveQueryParams: expect.anything() }),
      ]),
    );
  });

  it('negotiates canonical docs URLs to markdown before filesystem routing', () => {
    expect(vercelConfig.routes).toContainEqual({
      dest: '/en.md',
      has: [
        {
          key: 'Accept',
          type: 'header',
          value: '.*text/markdown.*',
        },
      ],
      src: '^/(?:en/?)?$',
    });
    expect(vercelConfig.routes).toContainEqual({
      dest: '/en/$1.md',
      has: [
        {
          key: 'Accept',
          type: 'header',
          value: '.*text/markdown.*',
        },
      ],
      src: '^/en/((?!.*\\.md/?$).+?)/?$',
    });

    expect(
      vercelConfig.routes?.filter((route) =>
        route.has?.some((condition) => condition.key === 'Accept'),
      ),
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: expect.stringContaining('zh-CN') }),
      ]),
    );
  });

  it('negotiates only English entry requests that explicitly accept markdown', () => {
    expect(resolveVercelRoute(vercelConfig.routes, '/', 'text/markdown')).toBe(
      '/en.md',
    );
    expect(
      resolveVercelRoute(vercelConfig.routes, '/en', 'text/markdown'),
    ).toBe('/en.md');
    expect(
      resolveVercelRoute(vercelConfig.routes, '/en/', 'text/markdown'),
    ).toBe('/en.md');
    expect(
      resolveVercelRoute(vercelConfig.routes, '/', 'text/html'),
    ).toBeNull();
    expect(
      resolveVercelRoute(vercelConfig.routes, '/en', 'text/html'),
    ).toBeNull();
    expect(
      resolveVercelRoute(vercelConfig.routes, '/en.md', 'text/markdown'),
    ).toBeNull();
    expect(
      resolveVercelRoute(vercelConfig.routes, '/zh-CN', 'text/markdown'),
    ).toBeNull();
  });

  it('uses Vercel HTTP 301 redirects as the primary production path', () => {
    const ipAllowlistRedirect =
      bulkRedirects.find(
        (rule) => rule.source === '/en/agora-chat/develop/ip_allowlist',
      ) ??
      vercelConfig.redirects?.find(
        (rule) => rule.source === '/en/agora-chat/develop/ip_allowlist',
      );

    expect(ipAllowlistRedirect).toMatchObject({
      destination:
        '/en/realtime-media/im/build/secure-access-and-authentication/ip-allowlist',
      source: '/en/agora-chat/develop/ip_allowlist',
      statusCode: 301,
    });
    expect(ipAllowlistRedirect?.preserveQueryParams ?? true).toBe(true);
  });

  it('redirects the legacy Chat RESTful overview to the API reference overview in production', () => {
    expect(
      publishedRedirects.find(
        (rule) => rule.source === '/en/agora-chat/restful-api/restful-overview',
      ),
    ).toMatchObject({
      destination: '/en/api-reference/api-ref/im',
      source: '/en/agora-chat/restful-api/restful-overview',
      statusCode: 301,
    });
  });

  it('redirects the moved AI release notes page in production', () => {
    expect(
      publishedRedirects.find(
        (rule) => rule.source === '/en/ai/reference/release-notes',
      ),
    ).toMatchObject({
      destination: '/en/ai/release-notes',
      source: '/en/ai/reference/release-notes',
      statusCode: 301,
    });
  });

  it('matches legacy Agora Platform URLs with encoded spaces in production', () => {
    expect(publishedRedirects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: '/en/Agora%20Platform/downloads',
          destination: '/en/api-reference/sdks',
          statusCode: 301,
        }),
        expect.objectContaining({
          source: '/en/Agora%20Platform/sampleapps',
          destination: '/en/api-reference/recipes',
          statusCode: 301,
        }),
      ]),
    );

    expect(vercelConfig.routes).toEqual(
      expect.arrayContaining([
        {
          src: '^/en/Agora%20Platform/get_appid_token/?$',
          headers: {
            Location: '/en/introduction/account#generate-temporary-tokens',
          },
          has: [
            {
              key: 'platform',
              type: 'query',
              value: 'All Platforms',
            },
          ],
          status: 301,
        },
        {
          src: '^/en/Agora%20Platform/terms/?$',
          headers: {
            Location: '/en/introduction/core-concepts#app-id',
          },
          has: [
            {
              key: 'platform',
              type: 'query',
              value: 'All Platforms',
            },
          ],
          status: 301,
        },
      ]),
    );
  });

  it('redirects high-traffic legacy English URLs to their current pages', () => {
    const expectedRedirects = [
      {
        destination: '/en/api-reference/sdks',
        source: '/en/sdks',
      },
      {
        destination: '/en/api-reference/faq/integration/acquire_file_directory',
        source: '/en/help/integration-issues/acquire_file_directory',
      },
      {
        destination: '/en/api-reference/faq/other/android_noaudio',
        source: '/en/help/other-issues/android_noaudio',
      },
      {
        destination: '/en/api-reference/faq/quality/track_ended',
        source: '/en/help/quality-issues/track_ended',
      },
      {
        destination: '/en/api-reference/faq/account/console_account_faq',
        source: '/en/help/account-and-billing/console_account_faq',
      },
      {
        destination: '/en/realtime-media/rtc',
        source: '/en/solutions/interactive-live-streaming/product-overview',
      },
      {
        destination:
          '/en/realtime-media/flexible-classroom/reference/supported-platforms',
        source: '/en/flexible-classroom/overview/supported-platforms',
      },
      {
        destination:
          '/en/realtime-media/rtc/build/optimize-and-operate/autoplay',
        source: '/en/Voice/autoplay_policy_web_ng',
      },
      {
        destination:
          '/en/realtime-media/whiteboard/build/authenticate-users/authentication-workflow',
        source: '/en/interactive-whiteboard/develop/authentication-workflow',
      },
    ];

    for (const expected of expectedRedirects) {
      expect(
        publishedRedirects.find((rule) => rule.source === expected.source),
      ).toEqual({
        ...expected,
        preserveQueryParams: true,
        statusCode: 301,
      });
    }
  });

  it('redirects locale-less conversational AI model overview links before app routing', () => {
    expect(vercelConfig.redirects).toEqual(
      expect.arrayContaining([
        {
          destination: '/en/ai/models/asr/deepgram',
          source: '/conversational-ai/models/asr/overview',
          statusCode: 301,
        },
        {
          destination: '/en/ai/models/llm/openai',
          source: '/conversational-ai/models/llm/overview',
          statusCode: 301,
        },
        {
          destination: '/en/ai/v2/models/mllm/openai',
          source: '/conversational-ai/models/mllm/overview',
          statusCode: 301,
        },
        {
          destination: '/en/ai/models/tts/openai',
          source: '/conversational-ai/models/tts/overview',
          statusCode: 301,
        },
      ]),
    );
  });

  it('keeps legacy passthrough routes working without a catch-all SPA rewrite', () => {
    expect(vercelConfig.redirects).toEqual(
      expect.arrayContaining([
        {
          destination: 'https://doc.shengwang.cn/doc/:path*',
          source: '/doc/:path*',
          statusCode: 308,
        },
      ]),
    );
    const apiFallbacks = (vercelConfig.redirects ?? []).filter(
      (rule: { destination: string }) =>
        rule.destination === 'https://doc.shengwang.cn/api-ref/:path*',
    );
    expect(apiFallbacks.length).toBeGreaterThan(0);
    for (const rule of apiFallbacks) {
      const matcher = new RegExp(`^${rule.source.replace(':path(', '(')}$`);
      expect(matcher.test('/api-ref/rtc/windows/API/rtc_api_overview')).toBe(
        true,
      );
      expect(matcher.test('/api-ref/rtc/windows/API/toc_media_push.html')).toBe(
        false,
      );
    }
  });

  it('redirects observed legacy URLs with trailing slashes before app routing', () => {
    expect(publishedRedirects).toEqual(
      expect.arrayContaining([
        {
          destination:
            '/en/realtime-media/whiteboard/build/set-up-and-build-your-first-app/get-started-uikit',
          preserveQueryParams: true,
          source: '/en/interactive-whiteboard/get-started/get-started-uikit/',
          statusCode: 301,
        },
        {
          destination: '/en/realtime-media/rtc/core-concepts',
          preserveQueryParams: true,
          source: '/en/voice-calling/overview/core-concepts/',
          statusCode: 301,
        },
      ]),
    );
  });

  it('publishes confirmed GSC 404 targets as bulk redirects', () => {
    expect(publishedRedirects).toContainEqual({
      destination: '/en/api-reference/faq/product/browser_support',
      preserveQueryParams: true,
      source: '/en/help/general-product-inquiry/browser_support',
      statusCode: 301,
    });
  });

  it('publishes confirmed PostHog 404 targets as production redirects', () => {
    expect(publishedRedirects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          destination: 'https://discord.com/invite/QfgBCvuX4d',
          source: '/en/AgoraPlatform/community/',
          statusCode: 301,
        }),
        expect.objectContaining({
          destination: '/en/api-reference/recipes',
          source: '/en/AgoraPlatform/sampleapps/',
          statusCode: 301,
        }),
        expect.objectContaining({
          destination: '/en/api-reference',
          source: '/en/api_reference',
          statusCode: 301,
        }),
      ]),
    );
  });

  it('maps legacy Voice release notes queries to platform routes', () => {
    expect(vercelConfig.routes).toContainEqual({
      headers: {
        Location: '/en/realtime-media/rtc/reference/release-notes/flutter',
      },
      has: [
        {
          key: 'platform',
          type: 'query',
          value: 'flutter',
        },
      ],
      src: '^/en/voice-calling/overview/release-notes/?$',
      status: 301,
    });
  });

  it('strips legacy queries with conditional Vercel redirect routes', () => {
    expect(
      bulkRedirects.some(
        (rule) =>
          rule.source === '/en/broadcast-streaming/overview/release-notes',
      ),
    ).toBe(false);
    expect(vercelConfig.routes).toContainEqual({
      headers: {
        Location: '/en/realtime-media/rtc/reference/release-notes/react-js',
      },
      has: [
        {
          key: 'platform',
          type: 'query',
          value: 'react-js',
        },
      ],
      src: '^/en/broadcast-streaming/overview/release-notes/?$',
      status: 301,
    });
  });

  it('keeps the client fallback manifest compact and audit-free', () => {
    const sample = (staticRedirects as StaticRedirectRule[]).find(
      (rule) => rule.p === '/en/agora-chat/develop/ip_allowlist',
    );

    expect(sample).toEqual({
      p: '/en/agora-chat/develop/ip_allowlist',
      t: '/en/realtime-media/im/build/secure-access-and-authentication/ip-allowlist',
    });
    expect(Object.keys(sample ?? {}).sort()).toEqual(['p', 't']);
  });
});

function resolveVercelRoute(
  routes: VercelRoute[] | undefined,
  pathname: string,
  accept: string,
) {
  for (const route of routes ?? []) {
    if (!new RegExp(route.src).test(pathname)) {
      continue;
    }

    const acceptsRequest = (route.has ?? []).every((condition) =>
      condition.type === 'header' && condition.key.toLowerCase() === 'accept'
        ? new RegExp(condition.value).test(accept)
        : false,
    );

    if (acceptsRequest && !route.continue) {
      return route.dest;
    }
  }

  return null;
}
