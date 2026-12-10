import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { load } from 'cheerio';
import type { SearchEntry } from '../../src/lib/docs-search';
import { getStaticDocsPayloadPath } from '../../src/lib/docs-static-manifest';
import type { PublishedDocsRoute } from '../../src/lib/published-docs-routes';
import { getCnOpenApiPageSource } from '../../src/lib/search/cn-openapi-record';
import { exportPublishedCnRecords } from '../../src/lib/search/cn-records.server';
import {
  toCnContentSearchUrl,
  toCnPublicSearchUrl,
} from '../../src/lib/search/cn-search-urls.mjs';

import {
  findCnRestReferencePages,
  findLinkedSdkPages,
} from './linked-sdk-pages.mjs';

const { values } = parseArgs({
  options: {
    public: { type: 'string', default: 'dist/client' },
    out: { type: 'string', default: 'dist/search/cn-records.json' },
  },
  strict: true,
});
const publicRoot = path.resolve(values.public);
const readJson = async (name: string) =>
  JSON.parse(await readFile(path.join(publicRoot, '__static', name), 'utf8'));
// The sitemap is built from pages with real payloads, excluding redirect aliases.
const sitemap = load(
  await readFile(path.join(publicRoot, 'sitemap.xml'), 'utf8'),
  { xmlMode: true },
);
const publishedUrls = new Set(
  sitemap('loc')
    .map((_, element) =>
      toCnPublicSearchUrl(new URL(sitemap(element).text()).pathname),
    )
    .get(),
);
const routes: PublishedDocsRoute[] = (
  await readJson('docs-routes.json')
).filter((route: PublishedDocsRoute) =>
  publishedUrls.has(toCnPublicSearchUrl(route.url)),
);
// Platform variants share their canonical page payload and keep separate rendered routes.
const canonicalUrls = new Set(
  routes.map((route) => toCnPublicSearchUrl(route.canonicalPath)),
);
const pages = new Map<string, SearchEntry>(
  (await readJson('docs-search/zh-CN.json'))
    .filter((page: SearchEntry) =>
      canonicalUrls.has(toCnPublicSearchUrl(page.url)),
    )
    .map((page: SearchEntry) => [toCnPublicSearchUrl(page.url), page]),
);
// Handwritten REST references can sit outside the guide navigation tree. Their
// maintained REST platform publishes them; their links are followed like navigation.
const restPages = findCnRestReferencePages(routes);
const linkedPages = await findLinkedSdkPages(publicRoot, routes, [
  ...pages.keys(),
  ...restPages,
]);
const searchRoutes = routes.filter(
  (route) =>
    pages.has(toCnPublicSearchUrl(route.canonicalPath)) ||
    restPages.has(toCnPublicSearchUrl(route.url)) ||
    linkedPages.has(toCnPublicSearchUrl(route.url)) ||
    (route.searchableSdkPage && route.version),
);
const pageUrls = new Set(
  searchRoutes.map((route) => toCnPublicSearchUrl(route.canonicalPath)),
);
const records = await exportPublishedCnRecords({
  routes: searchRoutes,
  pages: await Promise.all(
    Array.from(pageUrls, async (url) => {
      const page = pages.get(url);
      const [locale, tab, ...slugSegments] = toCnContentSearchUrl(url)
        .split('/')
        .filter(Boolean);
      const payloadPath = getStaticDocsPayloadPath({
        locale,
        tab,
        slugSegments,
      });
      const payload = await readJson(payloadPath.replace(/^\/__static\//, ''));
      return {
        ...page,
        url: page?.url ?? url,
        title: page?.title ?? payload.title,
        description: page?.description ?? payload.description,
        objectType:
          page?.objectType ??
          (payload.body?.kind === 'openapi' ? 'openapi' : 'docs'),
        titlePlatforms: payload.titlePlatforms,
        searchAliases: payload.searchAliases,
        // Endpoint identity and schema come from the page's own render input.
        openApi: getCnOpenApiPageSource(payload.body),
      };
    }),
  ),
  readMarkdown: (markdownPath) => {
    const file = path.resolve(publicRoot, `.${markdownPath}`);
    if (!file.startsWith(`${publicRoot}${path.sep}`))
      throw new Error('Invalid published Markdown path');
    return readFile(file, 'utf8');
  },
  // 验收同一次构建的真实 HTML 锚点，不能只相信 Markdown/TOC 的标记。
  readRenderedHtml: (url) => {
    const file = path.resolve(publicRoot, `.${url}/index.html`);
    if (!file.startsWith(`${publicRoot}${path.sep}`))
      throw new Error('Invalid published HTML path');
    return readFile(file, 'utf8');
  },
});
await mkdir(path.dirname(values.out), { recursive: true });
await writeFile(values.out, `${JSON.stringify(records)}\n`);
console.log(
  `Exported ${records.length} sections from ${new Set(records.map((record) => record.url.split('#')[0])).size} CN pages to ${values.out}`,
);
