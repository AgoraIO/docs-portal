import { MACHINE_READABLE_LOCALE } from './machine-readable-docs';
import {
  isUnlistedCnDocPath,
  toCnPublicSearchUrl,
} from './search/cn-search-urls.mjs';
import { isPrimaryArticle } from './shared-articles';
import { DOCS_REGION, type DocsRegion } from './site-region';

type SitemapPage = {
  url: string;
};

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';
const URLSET_OPEN =
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
const URLSET_CLOSE = '</urlset>';
const PUBLIC_DOCS_BASE_URLS = {
  global: 'https://docs.agora.io',
  cn: 'https://docs.shengwang.cn',
};

export function getSitemapBaseUrl(region: DocsRegion = DOCS_REGION) {
  const viteEnv = (
    import.meta as ImportMeta & {
      env?: Record<string, string | undefined>;
    }
  ).env;
  const baseUrl =
    process.env.SITE_URL ||
    viteEnv?.VITE_SITE_URL ||
    process.env.VITE_SITE_URL ||
    process.env.PUBLIC_SITE_URL ||
    PUBLIC_DOCS_BASE_URLS[region];

  return baseUrl.replace(/\/+$/, '').replace(/\/en$/, '');
}

export function getSitemapUrls({
  baseUrl = getSitemapBaseUrl(),
  openApiPages = [],
  pages,
}: {
  baseUrl?: string;
  openApiPages?: SitemapPage[];
  pages: SitemapPage[];
}) {
  return Array.from(
    new Set(
      [...pages, ...openApiPages]
        .filter(isPrimaryArticle)
        .map((page) => page.url)
        .filter((url) => url.startsWith(`/${MACHINE_READABLE_LOCALE}/`))
        .filter((url) => !isUnlistedCnDocPath(url))
        .filter((url) => !url.endsWith('.md'))
        .filter((url) => !url.includes('/llms.mdx/'))
        .map(
          (url) =>
            `${baseUrl}${DOCS_REGION === 'cn' ? toCnPublicSearchUrl(url) : url}`,
        ),
    ),
  ).sort();
}

export function createSitemapXml(urls: string[]) {
  return [
    XML_HEADER,
    URLSET_OPEN,
    ...urls.map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`),
    URLSET_CLOSE,
    '',
  ].join('\n');
}

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
