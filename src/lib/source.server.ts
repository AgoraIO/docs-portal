import { docs } from 'collections/server';
import {
  type InferPageType,
  llms,
  loader,
  multiple,
} from 'fumadocs-core/source';
import { withDocVersionMetadata } from './doc-versions';
import { buildDocPath, parseSourceSlugs } from './docs-routing';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from './i18n/i18n-config';
import { addAccordionHeadingsToTocText } from './mdx/accordion-toc';
import { toDocsMarkdown } from './mdx/to-markdown';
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
  extractStructuredPlatformTabs,
} from './platforms/processed-text';
import { getPlatformLabel, type PlatformKey } from './platforms/registry';
import { isRetiredCnDocsPath } from './retired-cn-docs.mjs';
import { filterRetiredCnDocsTree } from './retired-cn-docs-tree';
import { expandSdkCatalogMarkdown } from './sdk-catalog-markdown.server';
import { docsRoute } from './shared';
import { articleSource, sharedArticles } from './shared-articles';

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

  return platformGroupParent?.url ?? sharedArticles.get(page.url) ?? page.url;
}

/** Descriptions are plain text and must stay on one line in a Markdown list. */
function markdownDescription(description?: string) {
  return description
    ?.replace(/\s+/g, ' ')
    .trim()
    .replaceAll('[', '&#91;')
    .replaceAll(']', '&#93;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function getDocsIndexInput(locale: string) {
  // The navigation tree supplies labels and external links. Canonical pages
  // also cover published guides omitted from that tree and platform variants.
  const docsIndex = llms(canonicalSource, {
    renderDescription: () => '',
  }).index(locale);
  const descriptionsByPath = new Map<string, string>();
  for (const page of canonicalSource.getPages(locale)) {
    const summary = markdownDescription(page.data.description);
    if (summary) descriptionsByPath.set(page.url, summary);
  }
  return { docsIndex, descriptionsByPath };
}

export function renderMarkdownExport(page: PageWithSource, markdown: string) {
  const isChinese = page.url.startsWith('/zh-CN/');
  const content = isChinese ? markdown : toDocsMarkdown(markdown);
  // The OpenAPI serializer already writes its own operation description.
  const summary =
    page.type === 'openapi'
      ? undefined
      : markdownDescription(page.data.description);
  const body = summary ? withPageSummary(content, summary) : content;
  return isChinese ? body : withDocVersionMetadata(body, page.url);
}

function withPageSummary(content: string, summary: string) {
  const titleEnd = content.indexOf('\n');
  if (titleEnd < 0) return `${content}\n\n> ${summary}\n`;

  const body = content.slice(titleEnd).trimStart();
  if (body.startsWith(summary) || body.startsWith(`> ${summary}`))
    return content;
  return `${content.slice(0, titleEnd)}\n\n> ${summary}\n\n${body}`;
}

export async function getLLMText(page: InferPageType<typeof source>) {
  const primary = articleSource(page, source);
  return renderMarkdownExport(primary, await readLLMText(primary));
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
  return markdown === null ? null : renderMarkdownExport(page, markdown);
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
