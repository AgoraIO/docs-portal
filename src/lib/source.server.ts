import { docs } from 'collections/server';
import { type InferPageType, loader, multiple } from 'fumadocs-core/source';
import { withDocVersionMetadata } from './doc-versions';
import { normalizeDocsHref } from './docs-link-normalize';
import { buildDocPath, parseSourceSlugs } from './docs-routing';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from './i18n/i18n-config';
import { resolveStaticLegacySitemapRedirect } from './legacy-sitemap/static-redirects';
import { addAccordionHeadingsToTocText } from './mdx/accordion-toc';
import { markdownHeadingId, toLinkedDocsMarkdown } from './mdx/to-markdown';
import {
  createLocalizedOpenApiSource,
  getOpenApiLoaderPlugin,
} from './openapi/fumadocs-source.server';
import {
  filterPlatformGroupPanelNodes,
  getCanonicalSourcePages,
  getPlatformGroupPanelUrls,
  isPlatformGroupPanelPage,
  resolvePlatformGroupDefinition,
  resolvePlatformGroupParentPage,
} from './platforms/platform-group-pages';
import {
  buildCanonicalPlatformLLMText,
  buildPlatformLLMText,
  buildPlatformTocText,
  extractStructuredPlatformTabs,
} from './platforms/processed-text';
import {
  getPlatformLabel,
  isKnownPlatform,
  normalizePlatformKey,
  type PlatformKey,
} from './platforms/registry';
import { isRetiredCnDocsPath } from './retired-cn-docs.mjs';
import { filterRetiredCnDocsTree } from './retired-cn-docs-tree';
import { expandSdkCatalogMarkdown } from './sdk-catalog-markdown.server';
import { docsRoute, internationalDocsUrl } from './shared';

const openApiSource = await createLocalizedOpenApiSource();

const fumadocsSource = loader({
  source: multiple({
    docs: docs.toFumadocsSource(),
    openapi: openApiSource,
  }),
  baseUrl: docsRoute,
  i18n: {
    defaultLanguage: DEFAULT_LOCALE,
    hideLocale: 'never',
    languages: [...SUPPORTED_LOCALES],
    parser: 'dir',
  },
  url: (slugs, locale) => {
    const route = parseSourceSlugs(slugs);
    return buildDocPath(
      locale ?? DEFAULT_LOCALE,
      route.tab,
      route.slugSegments,
    );
  },
  plugins: [getOpenApiLoaderPlugin()],
});

const publishedPageLists = new Map<
  string | undefined,
  InferPageType<typeof fumadocsSource>[]
>();

export const source = Object.assign(Object.create(fumadocsSource), {
  getPages(language?: string) {
    let pages = publishedPageLists.get(language);
    if (!pages) {
      pages = fumadocsSource
        .getPages(language)
        .filter((page) => !isRetiredCnDocsPath(page.url));
      publishedPageLists.set(language, pages);
    }
    return [...pages];
  },
  getPageTree(language?: string) {
    const tree = fumadocsSource.getPageTree(language);
    return language === 'zh-CN' ? filterRetiredCnDocsTree(tree) : tree;
  },
  getPage(
    slugs: Parameters<typeof fumadocsSource.getPage>[0],
    language?: Parameters<typeof fumadocsSource.getPage>[1],
  ) {
    const page = fumadocsSource.getPage(slugs, language);

    if (page || !slugs) {
      return page && isRetiredCnDocsPath(page.url) ? undefined : page;
    }

    const encodedPage = fumadocsSource.getPage(
      slugs.map((segment) => encodeURI(segment)),
      language,
    );
    return encodedPage && isRetiredCnDocsPath(encodedPage.url)
      ? undefined
      : encodedPage;
  },
}) as typeof fumadocsSource;

export type PageWithSource = InferPageType<typeof source>;

export const canonicalSource = Object.assign(Object.create(source), {
  getLanguages() {
    return source.getLanguages().map((language) => ({
      ...language,
      pages: getCanonicalSourcePages(language.pages),
    }));
  },
  getPage(
    slugs: Parameters<typeof source.getPage>[0],
    language?: Parameters<typeof source.getPage>[1],
  ) {
    const page = source.getPage(slugs, language);

    if (!page) {
      return page;
    }

    return isPlatformGroupPanelPage(page, source.getPages(language))
      ? undefined
      : page;
  },
  getPages(language?: string) {
    return getCanonicalSourcePages(source.getPages(language));
  },
  getPageTree(language?: string) {
    const pages = source.getPages(language);

    return filterPlatformGroupPanelNodes(
      source.getPageTree(language),
      getPlatformGroupPanelUrls(pages),
    );
  },
}) as typeof source;

export function getPageMarkdownUrl(
  page: InferPageType<typeof source>,
  platform?: PlatformKey,
) {
  const pageUrl = resolveCanonicalMarkdownPageUrl(page);
  const url = platform ? `${pageUrl}/${platform}.md` : `${pageUrl}.md`;

  return {
    segments: url.split('/').filter(Boolean),
    url,
  };
}

function resolveCanonicalMarkdownPageUrl(page: InferPageType<typeof source>) {
  const locale = page.path.split('/').filter(Boolean)[0] ?? DEFAULT_LOCALE;
  const platformGroupParent = resolvePlatformGroupParentPage(
    page,
    source.getPages(locale),
  );

  return platformGroupParent?.url ?? page.url;
}

export async function getLLMText(page: PageWithSource) {
  return renderMarkdownExport(page, await readLLMText(page));
}

export async function renderMarkdownExport(
  page: PageWithSource,
  markdown: string,
  platform?: PlatformKey,
  platformsFor = getPagePlatformKeys,
) {
  if (!page.url.startsWith('/en/')) return markdown;

  const base = new URL(
    getPageMarkdownUrl(page, platform).url,
    internationalDocsUrl,
  );
  const body = await toLinkedDocsMarkdown(markdown, (href) =>
    resolveMarkdownHref(href, page.path, base, platform, platformsFor),
  );
  return withDocVersionMetadata(body, page.url);
}

async function resolveMarkdownHref(
  href: string,
  contentPath: string,
  base: URL,
  platform: PlatformKey | undefined,
  platformsFor: typeof getPagePlatformKeys,
) {
  // Nested exports add a directory. An index page loses one. Resolve against
  // the author's source file before comparing with the published URL.
  const normalized = normalizeDocsHref(href, { contentPath });
  if (normalized.kind !== 'internal-doc' && normalized.kind !== 'root')
    return href;
  const path = normalized.href.split(/[?#]/, 1)[0];
  if (!path.startsWith('/en/')) return href;
  const suffix = normalized.href.slice(path.length);
  const route = path.replace(/\.mdx?$/, '');
  const current = new URL(href, base).pathname;
  if (
    (current === route &&
      (normalized.kind === 'root' || !suffix.includes('#'))) ||
    current === `${route}.md` ||
    (normalized.kind === 'root' && resolveStaticLegacySitemapRedirect(current))
  ) {
    return href;
  }

  const slugs = route.slice(4).split('/');
  const leaf = normalizePlatformKey(slugs.at(-1) ?? '');
  let target = canonicalSource.getPage(slugs, 'en');
  if (!target && isKnownPlatform(leaf)) {
    const parent = canonicalSource.getPage(slugs.slice(0, -1), 'en');
    if (parent && (await platformsFor(parent)).includes(leaf)) {
      const url = getPageMarkdownUrl(parent, leaf).url;
      const hash = suffix.indexOf('#');
      if (
        hash < 0 ||
        !('getText' in parent.data) ||
        typeof parent.data.getText !== 'function'
      )
        return url + suffix;
      // An explicit platform heading can be valid on the web but have
      // a different local ID even in the default Markdown export.
      const processed = await parent.data
        .getText('processed')
        .catch(() => null);
      if (!processed) return route + suffix;
      const toc = buildPlatformTocText(processed, leaf);
      return (
        url +
        suffix.slice(0, hash + 1) +
        markdownHeadingId(toc, suffix.slice(hash + 1))
      );
    }
  }
  if (current === route) return href;
  if (!target) {
    const redirect = resolveStaticLegacySitemapRedirect(route)?.redirectUrl;
    if (!redirect?.startsWith('/en/') || /[?#]/.test(redirect)) return href;
    target = canonicalSource.getPage(redirect.slice(4).split('/'), 'en');
  }
  if (!target) return href;
  const requested = new URLSearchParams(suffix.split('#', 1)[0]).get(
    'platform',
  );
  const preferred = requested ? normalizePlatformKey(requested) : platform;
  const variant =
    preferred &&
    isKnownPlatform(preferred) &&
    (await platformsFor(target)).includes(preferred)
      ? preferred
      : undefined;
  return getPageMarkdownUrl(target, variant).url + suffix;
}

async function readLLMText(page: InferPageType<typeof source>) {
  const locale = page.path.split('/').filter(Boolean)[0] ?? DEFAULT_LOCALE;
  const platformGroupText = await getPlatformGroupLLMText(page);

  if (platformGroupText) {
    return locale === 'en'
      ? normalizeAgentMarkdown(platformGroupText)
      : addAccordionHeadingsToTocText(platformGroupText);
  }

  const processed =
    'getText' in page.data && typeof page.data.getText === 'function'
      ? await page.data.getText('processed')
      : '';

  if (locale !== 'en') {
    return addAccordionHeadingsToTocText(`# ${page.data.title} (${page.url})

${processed}`);
  }

  return normalizeAgentMarkdown(
    buildCanonicalPlatformLLMText({
      pageTitle: page.data.title,
      pageUrl: page.url,
      processedText: expandSdkCatalogMarkdown(processed),
    }),
  );
}

export async function getPlatformLLMText(
  page: InferPageType<typeof source>,
  platform: PlatformKey,
) {
  const markdown = await readPlatformLLMText(page, platform);
  return markdown === null
    ? null
    : renderMarkdownExport(page, markdown, platform);
}

async function readPlatformLLMText(
  page: InferPageType<typeof source>,
  platform: PlatformKey,
) {
  const locale = page.path.split('/').filter(Boolean)[0] ?? DEFAULT_LOCALE;
  const pages = source.getPages(locale);
  const platformGroup = resolvePlatformGroupDefinition(page, pages);

  if (platformGroup) {
    const panel = platformGroup.panels.find(
      (item) => item.platform === platform,
    );

    if (!panel) {
      return null;
    }

    const parentText =
      'getText' in page.data && typeof page.data.getText === 'function'
        ? await page.data.getText('processed')
        : '';
    const panelPage = pages.find((item) => item.path === panel.contentPath);
    const panelText =
      panelPage &&
      'getText' in panelPage.data &&
      typeof panelPage.data.getText === 'function'
        ? await panelPage.data.getText('processed')
        : '';

    const markdown = `# ${page.data.title} (${page.url}/${platform})

${[parentText, panelText].filter((text) => text.trim()).join('\n\n')}`;

    return locale === 'en'
      ? normalizeAgentMarkdown(markdown)
      : addAccordionHeadingsToTocText(markdown);
  }

  if (!('getText' in page.data) || typeof page.data.getText !== 'function') {
    return null;
  }

  const processedText = await page.data.getText('processed');
  const platformTabs = extractStructuredPlatformTabs(processedText);

  if (!platformTabs?.platforms.includes(platform)) {
    return null;
  }

  const markdown = buildPlatformLLMText({
    pageTitle: page.data.title,
    pageUrl: page.url,
    platform,
    processedText,
    preserveSourceFormatting: locale !== 'en',
  });

  return locale === 'en'
    ? normalizeAgentMarkdown(markdown)
    : addAccordionHeadingsToTocText(markdown);
}

function normalizeAgentMarkdown(markdown: string) {
  return markdown.replace(
    /(\]\()(https?:\/\/(?:\\.|[^\\)])+)(\))/g,
    (_match, opening: string, destination: string, closing: string) =>
      `${opening}${destination.replaceAll('\\(', '%28').replaceAll('\\)', '%29')}${closing}`,
  );
}

export async function getPagePlatformKeys(page: InferPageType<typeof source>) {
  const locale = page.path.split('/').filter(Boolean)[0] ?? DEFAULT_LOCALE;
  const platformGroup = resolvePlatformGroupDefinition(
    page,
    source.getPages(locale),
  );

  if (platformGroup) {
    return platformGroup.platforms;
  }

  if (!('getText' in page.data) || typeof page.data.getText !== 'function') {
    return [];
  }

  return (
    extractStructuredPlatformTabs(await page.data.getText('processed'))
      ?.platforms ?? []
  );
}

async function getPlatformGroupLLMText(page: InferPageType<typeof source>) {
  const locale = page.path.split('/').filter(Boolean)[0] ?? DEFAULT_LOCALE;
  const pages = source.getPages(locale);
  const platformGroup = resolvePlatformGroupDefinition(page, pages);

  if (!platformGroup) {
    return null;
  }

  const parentText =
    'getText' in page.data && typeof page.data.getText === 'function'
      ? await page.data.getText('processed')
      : '';
  const panelTexts = await Promise.all(
    platformGroup.panels.map(async (panel) => {
      const panelPage = pages.find((item) => item.path === panel.contentPath);
      const panelText =
        panelPage &&
        'getText' in panelPage.data &&
        typeof panelPage.data.getText === 'function'
          ? await panelPage.data.getText('processed')
          : '';
      const label = getPlatformLabel(
        panel.platform,
        locale === 'zh-CN' ? 'zh-CN' : DEFAULT_LOCALE,
      );

      return `## ${label}

${panelText}`;
    }),
  );

  return `# ${page.data.title} (${page.url})

${[parentText, ...panelTexts].filter((text) => text.trim()).join('\n\n')}`;
}
