import type { PageWithSource } from './source.server';

// Explicit English entry points, not redirects. Each entry keeps its own
// Fumadocs navigation slot but the target owns the MDX, TOC and public identity.
const marketplaceBuild =
  '/en/realtime-media/marketplace/build/connect-to-agora-services';
const marketplaceApi = '/en/api-reference/api-ref/extensions-marketplace';

export const sharedArticles: ReadonlyMap<string, string> = new Map([
  [
    '/en/ai/device-kit/build/demo-server-apis',
    '/en/ai/device-kit/reference/demo-server-apis',
  ],
  ...['provisioning', 'signature-algorithm', 'usage'].map(
    (slug): [string, string] => [
      `${marketplaceBuild}/${slug}`,
      `${marketplaceApi}/${slug}`,
    ],
  ),
]);

export function articleSource(
  page: PageWithSource,
  source: {
    getPage(slugs: string[], language: string): PageWithSource | undefined;
  },
) {
  const url = sharedArticles.get(page.url);
  if (!url) return page;
  const primary = source.getPage(url.split('/').slice(2), 'en');
  if (
    primary?.type !== 'docs' ||
    primary.url !== url ||
    sharedArticles.has(url)
  ) {
    throw new Error('Invalid shared article target: ' + url);
  }
  return primary;
}

export function isPrimaryArticle(page: { url: string }) {
  return !sharedArticles.has(page.url);
}

// Use the same product origin as REST menus, with a distinct Build scope.
export function sharedArticleLink(entry: string) {
  const url = sharedArticles.get(entry);
  if (!url) return;
  if (!url.startsWith('/en/api-reference/')) return { url };
  const from = entry.split('/').slice(0, 4).join('/');
  return {
    url,
    search: { from, fromScope: entry.split('/').slice(0, 5).join('/') },
  };
}

const buildEntries = new Map(
  Array.from(sharedArticles, ([entry, target]) => [target, entry]),
);

export function sharedBuildEntry(
  target: string,
  from: string,
  fromScope?: string,
) {
  const entry = buildEntries.get(target);
  const origin = entry && sharedArticleLink(entry)?.search;
  return origin && origin.from === from && origin.fromScope === fromScope
    ? entry
    : undefined;
}

export function referenceOrigin(
  target: string,
  from: string,
): Record<string, string> {
  const entry = buildEntries.get(target);
  const origin = entry && sharedArticleLink(entry)?.search;
  if (origin && (from === origin.from || from.startsWith(origin.from + '/'))) {
    return { from: origin.from, fromScope: origin.from + '/reference' };
  }
  return { from };
}

export function sharedArticleHref(href: string) {
  const path = href.split(/[?#]/, 1)[0];
  const link = sharedArticleLink(path);
  if (!link) return href;
  const url = new URL(href, 'https://docs.invalid');
  for (const [key, value] of Object.entries(link.search ?? {})) {
    url.searchParams.set(key, value);
  }
  return link.url + url.search + url.hash;
}
