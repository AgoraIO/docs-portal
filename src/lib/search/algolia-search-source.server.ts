import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { loader, multiple } from 'fumadocs-core/source';
import * as yaml from 'js-yaml';
import { docsMetaSchema } from '../docs-meta-schema';
import { buildDocPath, parseSourceSlugs } from '../docs-routing';
import { getProductScopes, getTabSummaries } from '../docs-tree';
import type { AppLocale } from '../i18n/i18n-config';
import {
  createLocalizedOpenApiSource,
  getOpenApiLoaderPlugin,
} from '../openapi/fumadocs-source.server';
import {
  extendPlatformGroupPanelSearchNavigation,
  filterPlatformGroupPanelNodes,
  getPlatformGroupPanelUrls,
} from '../platforms/platform-group-pages';
import { docsRoute } from '../shared';
import { getDefaultDocsLocale } from '../site-region';
import { buildDocsSearchNavigation } from './docs-search-navigation';
import { readEnglishPublication } from './english-publication.server';

type StaticDocsPageData = {
  _openapi?: Record<string, unknown>;
  defaultPlatform?: string;
  description?: string;
  layout?: 'platform-group';
  platforms?: string[];
  title?: string;
};

export async function getAlgoliaSearchPublication(
  locales: readonly AppLocale[],
) {
  const { source, excludedRoots } = await createAlgoliaSearchSource(locales);

  const publishedUrls = new Set<string>();
  const englishScopes: { label: string; id: string; root: string }[] = [];
  const navigationByLocale = new Map(
    locales.map((locale) => {
      const pages = source.getPages(locale);
      for (const page of pages) publishedUrls.add(page.url);
      const pageTree = filterPlatformGroupPanelNodes(
        source.getPageTree(locale),
        getPlatformGroupPanelUrls(pages),
      );

      if (locale === 'en') {
        const tabs = getTabSummaries(pageTree);
        for (const { label, group, scope } of getProductScopes(pageTree)) {
          const parents = tabs.filter((tab) => tab.title === group);
          if (scope.field === 'product' && parents.length !== 1) continue;
          const root =
            scope.field === 'tab'
              ? `/en/${scope.value}`
              : `/en/${parents[0].id}/${scope.value}`;
          englishScopes.push({ root, label, id: scope.value });
        }
      }
      return [
        locale,
        extendPlatformGroupPanelSearchNavigation(
          buildDocsSearchNavigation(pageTree),
          pages,
        ),
      ] as const;
    }),
  );
  return { navigationByLocale, publishedUrls, englishScopes, excludedRoots };
}

export async function getEnglishSearchPublication() {
  return readEnglishPublication(
    (await getAlgoliaSearchPublication(['en'])).excludedRoots,
  );
}

// Count expected destinations from the site build, independently of the search export.
export async function getEnglishSearchSourceCoverage(
  indexedUrls: ReadonlySet<string>,
  publication?: ReadonlyMap<string, string>,
) {
  const { pages, excludedPages } = publication
    ? { pages: publication, excludedPages: [] }
    : await getEnglishSearchPublication();
  const missing = [...pages]
    .filter(([url]) => !indexedUrls.has(url))
    .map(([url, title]) => ({ url, title }))
    .sort((a, b) => a.url.localeCompare(b.url));
  return {
    canonicalPages: pages.size + excludedPages.length,
    excludedPages,
    sourcePages: pages.size,
    exportedPages: indexedUrls.size,
    matchedPages: pages.size - missing.length,
    missing,
    extra: [...indexedUrls].filter((url) => !pages.has(url)).sort(),
  };
}

export function requireEnglishSearchCoverage(
  coverage: Awaited<ReturnType<typeof getEnglishSearchSourceCoverage>>,
) {
  if (!coverage.sourcePages || coverage.missing.length || coverage.extra.length)
    throw new Error(
      `English search publication mismatch. Expected ${coverage.sourcePages} pages, missing ${coverage.missing.length}, unexpected ${coverage.extra.length}.`,
    );
}

async function createAlgoliaSearchSource(locales: readonly AppLocale[]) {
  const defaultLocale = getDefaultDocsLocale('global');
  const docsSource = await createStaticDocsSource(locales);
  const openApiSource = await createLocalizedOpenApiSource(locales);

  const source = loader({
    source: multiple({ docs: docsSource, openapi: openApiSource }),
    baseUrl: docsRoute,
    i18n: {
      defaultLanguage: defaultLocale,
      hideLocale: 'never',
      languages: [...locales],
      parser: 'dir',
    },
    url: (slugs, locale) => {
      const route = parseSourceSlugs(slugs);
      return buildDocPath(
        locale ?? defaultLocale,
        route.tab,
        route.slugSegments,
      );
    },
    plugins: [getOpenApiLoaderPlugin()],
  });
  const excludedRoots = new Set<string>();
  for (const file of docsSource.files) {
    if (file.type !== 'meta') continue;
    const sourcePath = file.path
      .split(path.sep)
      .filter((part) => !/^\(.+\)$/.test(part))
      .join('/');
    if (!sourcePath.startsWith('en/')) continue;
    const directory = path.posix.dirname(sourcePath);
    for (const entry of file.data.pages ?? []) {
      if (entry.startsWith('!')) {
        const url = path.posix
          .join('/', directory, entry.slice(1))
          .replace(/\/index$/, '');
        excludedRoots.add(url);
      }
    }
  }
  return { source, excludedRoots };
}

async function createStaticDocsSource(locales: readonly AppLocale[]) {
  const docsRoot = path.join(process.cwd(), 'content/docs');
  const files = await Promise.all(
    locales.map((locale) => scanContentFiles(path.join(docsRoot, locale))),
  );
  const pages = await Promise.all(
    files
      .flatMap((group) => group.pages)
      .map(async (filePath) => ({
        type: 'page' as const,
        path: path.relative(docsRoot, filePath),
        data: parseFrontmatter(await readFile(filePath, 'utf8')),
      })),
  );
  const metas = await Promise.all(
    files
      .flatMap((group) => group.metas)
      .map(async (filePath) => ({
        type: 'meta' as const,
        path: path.relative(docsRoot, filePath),
        data: docsMetaSchema.parse(yaml.load(await readFile(filePath, 'utf8'))),
      })),
  );

  return { files: [...pages, ...metas] };
}

async function scanContentFiles(dir: string): Promise<{
  metas: string[];
  pages: string[];
}> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        return scanContentFiles(entryPath);
      }

      if (entry.isFile() && /\.(md|mdx)$/.test(entry.name)) {
        return { metas: [], pages: [entryPath] };
      }

      if (entry.isFile() && /^meta\.(json|yaml)$/.test(entry.name)) {
        return { metas: [entryPath], pages: [] };
      }

      return { metas: [], pages: [] };
    }),
  );

  return {
    metas: nested.flatMap((item) => item.metas),
    pages: nested.flatMap((item) => item.pages),
  };
}

function parseFrontmatter(raw: string) {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(raw);

  return match ? ((yaml.load(match[1]) ?? {}) as StaticDocsPageData) : {};
}
