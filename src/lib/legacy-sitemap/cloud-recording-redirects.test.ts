import { readFileSync } from 'node:fs';
import { getTransformedRoutes } from '@vercel/routing-utils';
import { describe, expect, it } from 'vitest';
import { getPublicDocsMarkdownResponse } from '../docs-markdown.server';
import { loadDocsPagePayload } from '../docs-page.server';
import { preserveRedirectSearch } from '../docs-redirect-url';
import { getContentDocsPrerenderPaths } from '../prerender-content-routes';
import { isPublishedDocsPath } from '../site-region';
import { resolveLegacySitemapRedirectPath } from './redirects';
import { resolveStaticLegacySitemapRedirect } from './static-redirects';

// Read the migration inventory as text. Importing the script runs the migration.
const buildPages =
  readFileSync('scripts/migrate-cloud-recording.mjs', 'utf8').match(
    /const buildPages\s*=\s*\[([^\]]+)\]/,
  )?.[1] ?? '';
const paths = Array.from(
  buildPages.matchAll(/['"]([^'"]+)\.mdx?['"]/g),
  ([, path]) => `/en/cloud-recording/${path}`,
);
const product = '/en/realtime-media/cloud-recording';
const published = getContentDocsPrerenderPaths().filter(
  (path) =>
    path.startsWith(`${product}/`) && isPublishedDocsPath(path, 'global'),
);
const search = '?tag=a%2Bb&tag=a%252Fb&empty=&q=%E5%BD%95%E5%88%B6%20%26%3D';

function compileHtmlRoutes() {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const { routes, error } = getTransformedRoutes(config);
  if (error) throw new Error(error.message);
  const compiled = (routes ?? []).flatMap((route) => {
    if ('handle' in route || route.continue) return [];
    // Exclude Markdown negotiation, but surface any conflicting query rules.
    if (
      route.has?.some(
        (field) => field.type === 'header' && field.key === 'Accept',
      )
    )
      return [];
    return [{ pattern: new RegExp(route.src), route }];
  });
  const bulk = JSON.parse(readFileSync(config.bulkRedirectsPath, 'utf8')) as {
    source: string;
    destination: string;
    statusCode: number;
    preserveQueryParams: boolean;
  }[];
  return (path: string) => [
    ...compiled
      .filter(({ pattern }) => pattern.test(path))
      .map(({ route }) => ({
        status: route.status,
        destination: route.headers?.Location,
        has: route.has,
      })),
    ...bulk
      .filter((rule) => rule.source === path)
      .map((rule) => {
        expect(rule.preserveQueryParams, path).toBe(true);
        return { status: rule.statusCode, destination: rule.destination };
      }),
  ];
}

describe('English Cloud Recording migration', () => {
  const match = compileHtmlRoutes();

  it('covers every distinct Build source in the migration', () => {
    expect(paths).toHaveLength(19);
    expect(new Set(paths).size).toBe(19);
  });

  it.each(paths)(
    'redirects both spellings of %s to one published article',
    async (path) => {
      const slug = path.split('/').at(-1);
      const folder = slug === 'individual-nontranscoding' ? 'v1' : 'build';
      const candidates = published.filter(
        (url) =>
          url.startsWith(`${product}/${folder}/`) && url.endsWith(`/${slug}`),
      );
      expect(candidates).toHaveLength(1);
      const [target] = candidates;
      expect(match(target)).toEqual([]);
      expect(match(`${target}.md`)).toEqual([]);
      expect(resolveStaticLegacySitemapRedirect(target, search)).toBeNull();
      const slugs = target.split('/').slice(3);
      const page = await loadDocsPagePayload(
        'en',
        'realtime-media',
        slugs,
        search,
      );
      expect(page).toMatchObject({
        body: { kind: 'mdx' },
        markdownUrl: `${target}.md`,
        title: expect.any(String),
      });
      const response = await getPublicDocsMarkdownResponse({
        locale: 'en',
        tab: 'realtime-media',
        slugSegments: [...slugs.slice(0, -1), `${slug}.md`],
      });
      expect(response?.status).toBe(200);
      const markdown = await response?.text();
      expect(markdown).toContain('## ');
      if (slug === 'individual-mode') {
        expect(target).toBe(
          `${product}/build/start-a-recording/individual-mode`,
        );
        expect(markdown).toContain('/mode/raw/start');
      }
      if (slug === 'individual-nontranscoding') {
        expect(markdown).toContain('/mode/individual/start');
        expect(markdown).toContain('"streamMode": "original"');
      }

      for (const source of [path, `${path}/`]) {
        expect(match(source), source).toEqual([
          { status: 301, destination: target },
        ]);
        for (const searchStr of ['', search]) {
          const redirect = resolveStaticLegacySitemapRedirect(
            source,
            searchStr,
          );
          if (!redirect) throw new Error(`Missing redirect for ${source}`);
          expect(redirect).toEqual({
            redirectUrl: target,
            preserveSearch: true,
          });
          expect(
            await loadDocsPagePayload(
              'en',
              'cloud-recording',
              source.split('/').slice(3),
              searchStr,
            ),
          ).toEqual(redirect);
          expect(
            preserveRedirectSearch(
              redirect.redirectUrl,
              { searchStr },
              redirect.preserveSearch,
            ),
          ).toBe(target + searchStr);
        }
      }
    },
  );

  it.each([
    '/en/cloud-recording/develop/unknown',
    '/en/cloud-recording/develop/layout/extra',
    '/en/cloud-recording/develop/layout.md',
    '/en/cloud-recording/develop/webpage-best-practices',
    '/en/other-product/develop/layout',
  ])('does not capture %s', (path) => {
    expect(match(path)).toEqual([]);
    expect(resolveStaticLegacySitemapRedirect(path)).toBeNull();
    expect(resolveLegacySitemapRedirectPath(path)).toBeNull();
  });
});
