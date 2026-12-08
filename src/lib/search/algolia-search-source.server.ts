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
  const source = await createAlgoliaSearchSource(locales);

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
  return { navigationByLocale, publishedUrls, englishScopes };
}

// The release report lists source omissions and extra exported URLs separately.
export async function getEnglishSearchSourceCoverage(
  indexedUrls: ReadonlySet<string>,
) {
  const source = await createAlgoliaSearchSource(['en']);
  const pages = new Map(source.getPages('en').map((page) => [page.url, page]));
  const missing = [...pages.values()]
    .filter((page) => !indexedUrls.has(page.url))
    .map((page) => ({
      url: page.url,
      title: page.data.title,
      source: page.type,
    }))
    .sort((a, b) => a.url.localeCompare(b.url));
  return {
    sourcePages: pages.size,
    exportedPages: indexedUrls.size,
    matchedPages: pages.size - missing.length,
    missing,
    extra: [...indexedUrls].filter((url) => !pages.has(url)).sort(),
  };
}

async function createAlgoliaSearchSource(locales: readonly AppLocale[]) {
  const defaultLocale = getDefaultDocsLocale('global');
  const docsSource = await createStaticDocsSource(locales);
  const openApiSource = await createLocalizedOpenApiSource(locales);

  return loader({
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
