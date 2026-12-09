import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { structure } from 'fumadocs-core/mdx-plugins';
import { replaceSource } from 'fumadocs-core/mdx-plugins/stringifier';
import type { DocumentRecord } from 'fumadocs-core/search/algolia';
import * as yaml from 'js-yaml';
import type { Heading, Root, TableCell } from 'mdast';
import remarkDirective from 'remark-directive';
import remarkMdx from 'remark-mdx';
import { visit } from 'unist-util-visit';
import type { VFile } from 'vfile';
import { buildDocPath } from '../docs-routing';
import { getSearchEntryMetadata } from '../docs-search';
import type { AppLocale } from '../i18n/i18n-config';
import {
  remarkAccordionHeadings,
  remarkGlobalAccordionHeadings,
} from '../mdx/accordion-toc';
import { remarkLiteralDirectives } from '../mdx/remark-literal-directives';
import {
  getOpenApiEndpointUrl,
  getOpenApiLaneLocales,
  getOpenApiLanes,
  getOpenApiOperationIds,
} from '../openapi/lanes';
import { buildOpenApiSchemaTree } from '../openapi/schema-tree';
import { getOpenApiOperations } from '../openapi/source.server';
import { isKnownPlatform, platformRegistry } from '../platforms/registry';
import { getPublishedDocsLocales } from '../site-region';
import { getAlgoliaSearchPublication } from './algolia-search-source.server';
import { getComponentSearchText } from './component-search-text';
import { normalizeOverviewName } from './english-docs-ranking';
import { readEnglishPublication } from './english-publication.server';
import { faqItems } from './faq-data';

// Search-ranking category. Glossary pages cross-reference every term so they
// match almost any query; legacy/deprecated pages are rarely the intent. Both
// are demoted at query time (via optionalFilters) so real feature/reference
// docs rank above them. Everything else — features AND normal reference — is
// 'default' and keeps Algolia's own relevance.
type SearchCategory = 'glossary' | 'deprecated' | 'default';

type AlgoliaExtraData = {
  category: SearchCategory;
  locale: AppLocale;
  objectType: 'docs' | 'openapi';
  platform?: string[];
  product?: string;
  tab: string;
};

export type AlgoliaDocsRecord = DocumentRecord & {
  extra_data: AlgoliaExtraData;
  operation?: { method: string; path: string; operationId: string };
  collectionDescription?: string;
  linkedProductNames?: string[];
  qualifiedTitles?: string[];
  sectionPlatforms?: Record<string, string>;
  errorCodes?: Record<string, string[]>;
  productHome?: boolean;
  overviewKeywords?: string[];
  overviewNames?: string[];
};

type AlgoliaContentDocsPage = {
  collectionDescription?: string;
  overviewRoot?: string;
  overviewKeywords?: string[];
  productHome?: boolean;
  overviewNames?: string[];
  unsignedErrorCodes?: boolean;
  platforms?: string[];
  content: string;
  description?: string;
  title?: string;
  url: string;
};

const MAX_CHUNK_LENGTH = 4500;
const INDEXED_LOCALES: readonly AppLocale[] = getPublishedDocsLocales('global');
const PUBLIC_FAQ_URLS = new Set(faqItems.map(({ href }) => href));

// Classify a doc by its URL for search ranking. No taxonomy exists in
// frontmatter, so this derives it once, at index time, from path conventions:
// glossary pages live at `.../glossary`; legacy/deprecated pages carry those
// words in the slug.
export function classifySearchCategory(url: string): SearchCategory {
  if (/(^|\/)glossary(\/|$)/i.test(url)) {
    return 'glossary';
  }

  if (/legacy|deprecated/i.test(url)) {
    return 'deprecated';
  }

  return 'default';
}

// MDAST node types extracted as searchable plain text by `structure()`. These
// are its defaults plus `code`, so identifiers that only appear in fenced code
// blocks stay searchable (dropping `code` would silently reduce recall).
const STRUCTURE_CONTENT_TYPES = [
  'heading',
  'paragraph',
  'blockquote',
  'tableCell',
  'mdxJsxFlowElement',
  'code',
];

export async function getPublishedSearchInputs() {
  const [
    { pages, scopeNames },
    { navigationByLocale, publishedUrls, englishScopes, excludedRoots },
  ] = await Promise.all([
    getContentDocsPages(),
    getAlgoliaSearchPublication(INDEXED_LOCALES),
  ]);
  const productForUrl = englishNavigationProductLookup(
    englishScopes,
    scopeNames,
  );
  const homeRoots = new Set(englishScopes.map((scope) => scope.root));
  for (const page of pages) {
    page.productHome = Boolean(
      page.overviewRoot && homeRoots.has(page.overviewRoot),
    );
  }
  return {
    pages,
    navigationByLocale,
    publishedUrls,
    productForUrl,
    excludedRoots,
  };
}

export async function getAlgoliaDocsRecords(): Promise<AlgoliaDocsRecord[]> {
  const {
    pages,
    navigationByLocale,
    publishedUrls,
    productForUrl,
    excludedRoots,
  } = await getPublishedSearchInputs();
  const { pages: publication } = await readEnglishPublication(excludedRoots);
  const [docsRecords, openApiRecords] = await Promise.all([
    buildAlgoliaContentDocsRecords(
      pages,
      navigationByLocale,
      publishedUrls,
      productForUrl,
      publication,
    ),
    getOpenApiRecords(navigationByLocale, productForUrl, publication),
  ]);

  return [...docsRecords, ...openApiRecords];
}

export async function getPublishedEnglishOpenApiRecords() {
  const { navigationByLocale, productForUrl, excludedRoots } =
    await getPublishedSearchInputs();
  const { pages } = await readEnglishPublication(excludedRoots);
  return getOpenApiRecords(navigationByLocale, productForUrl, pages);
}

export async function getAlgoliaContentDocsRecords() {
  const {
    pages,
    navigationByLocale,
    publishedUrls,
    productForUrl,
    excludedRoots,
  } = await getPublishedSearchInputs();
  return buildAlgoliaContentDocsRecords(
    pages,
    navigationByLocale,
    publishedUrls,
    productForUrl,
    (await readEnglishPublication(excludedRoots)).pages,
  );
}

// The UI offers products from the published navigation tree. Guide and reference
// namespaces can have different directory names for the same product.
export function englishNavigationProductLookup(
  scopes: readonly { label: string; id: string; root: string }[],
  scopeNames: ReadonlyMap<string, string[]>,
) {
  const productsByName = new Map<string, Set<string>>();
  const productByRoot = new Map<string, string>();
  function register(name: string, id: string) {
    const key = normalizeOverviewName(name);
    const ids = productsByName.get(key) ?? new Set<string>();
    ids.add(id);
    productsByName.set(key, ids);
  }
  for (const { label, id, root } of scopes) {
    productByRoot.set(root, id);
    for (const name of [label, id, ...(scopeNames.get(root) ?? [])])
      register(name, id);
  }
  for (const [root, names] of scopeNames) {
    if (productByRoot.has(root)) continue;
    const ids = new Set(
      names.flatMap((name) => [
        ...(productsByName.get(normalizeOverviewName(name)) ?? []),
      ]),
    );
    if (ids.size === 1) productByRoot.set(root, [...ids][0]);
  }
  return (url: string) => {
    let root = url;
    while (root.startsWith('/en/')) {
      const id = productByRoot.get(root);
      if (id) return id;
      root = root.slice(0, root.lastIndexOf('/'));
    }
    return undefined;
  };
}

export function buildAlgoliaContentDocsRecords(
  pages: AlgoliaContentDocsPage[],
  navigationByLocale: ReadonlyMap<string, ReadonlyMap<string, string[]>>,
  publishedUrls: ReadonlySet<string> = new Set(),
  productForUrl?: (url: string) => string | undefined,
  publication?: ReadonlyMap<string, string>,
) {
  const landingPages = new Set(
    pages.filter((p) => p.overviewNames?.length).map((p) => p.url),
  );

  const declaredNames = new Set(
    pages
      .filter((p) => p.productHome && p.url.startsWith('/en/'))
      .flatMap((p) => p.overviewNames ?? []),
  );
  const namedLinks = new Map<string, Set<string>>();
  const landingLabels = new Map<string, Set<string>>();
  const records = pages.flatMap((page): AlgoliaDocsRecord[] => {
    const route = parseDocsUrl(page.url);

    if (!route) {
      return [];
    }

    const breadcrumbs =
      navigationByLocale.get(route.locale)?.get(page.url) ??
      getHiddenSearchablePageBreadcrumbs(page.url, route);

    if (
      !breadcrumbs &&
      !publishedUrls.has(page.url) &&
      !publication?.has(page.url)
    )
      return [];

    const title = page.title ?? route.slugSegments.at(-1) ?? page.url;
    const { contents, headings, sectionPlatforms, errorCodes } =
      extractDocSearchContent(page.content, route.locale, {
        title,
        unsignedErrorCodes: page.unsignedErrorCodes,
        onLink: landingPages.size
          ? (href, label) => {
              if (!label) return;
              const name = normalizeOverviewName(label);
              if (route.locale === 'en' && declaredNames.has(name)) {
                const target = URL.parse(
                  href,
                  'https://docs.agora.io' + page.url,
                );
                if (
                  target?.origin === 'https://docs.agora.io' &&
                  !target.hash &&
                  !target.search &&
                  target.pathname !== page.url
                ) {
                  const linked =
                    namedLinks.get(target.pathname) ?? new Set<string>();
                  linked.add(name);
                  namedLinks.set(target.pathname, linked);
                }
              }
              if (!landingPages.has(href) || href === page.url) return;
              if (!name.includes(' ')) return;
              const labels = landingLabels.get(href) ?? new Set<string>();
              labels.add(name);
              landingLabels.set(href, labels);
            }
          : undefined,
      });
    if (publication && route.locale === 'en') {
      if (!publication.has(page.url)) return [];
    } else if (!breadcrumbs) return [];
    const metadata = getSearchEntryMetadata(page.url, page.content);

    if (contents.length === 0 && page.description) {
      contents.push({ content: page.description, heading: undefined });
    }

    return [
      {
        _id: `docs:${page.url}`,
        collectionDescription: page.collectionDescription,
        sectionPlatforms,
        ...(Object.keys(errorCodes).length ? { errorCodes } : {}),
        ...(page.overviewNames?.length
          ? {
              overviewNames: page.overviewNames,
              overviewKeywords: page.overviewKeywords,
              productHome: page.productHome,
            }
          : {}),
        breadcrumbs: breadcrumbs ?? [],
        description: page.description,
        extra_data: {
          category: classifySearchCategory(page.url),
          locale: route.locale,
          ...metadata,
          ...(route.locale === 'en'
            ? {
                platform: englishDocumentPlatforms(page, metadata.platform),
                product: productForUrl?.(page.url) ?? metadata.product,
              }
            : {}),
        },
        structured: {
          contents,
          headings,
        },
        title,
        url: page.url,
      },
    ];
  });
  const namesByProduct = new Map<string, string[][]>();
  for (const record of records) {
    const product = record.extra_data.product;
    if (
      record.extra_data.locale !== 'en' ||
      !product ||
      !record.productHome ||
      !record.overviewNames?.length
    )
      continue;
    const names = namesByProduct.get(product) ?? [];
    names.push(record.overviewNames);
    namesByProduct.set(product, names);
  }
  const restOverviews = new Set(
    getOpenApiLanes()
      .filter((lane) => getOpenApiLaneLocales(lane).includes('en'))
      .map((lane) => lane.parentUrl.en),
  );
  for (const record of records) {
    const ownedNames =
      namesByProduct.get(record.extra_data.product ?? '') ?? [];
    // A title already qualified by the product also identifies that page under
    // the product's other published names. Keep its displayed title unchanged.
    const qualified = new Set<string>();
    for (const [primary, ...aliases] of ownedNames) {
      if (!aliases.length) continue;
      const words = primary.split(' ').map(escapePattern).join('[\\s\\p{Pd}]+');
      const prefix = new RegExp('^' + words + '(?=[\\s:\\p{Pd}])', 'iu').exec(
        record.title,
      );
      if (!prefix) continue;
      for (const alias of aliases)
        qualified.add(alias + record.title.slice(prefix[0].length));
    }
    if (restOverviews.has(record.url))
      for (const name of record.overviewNames ?? [])
        qualified.add(name + ' REST API');
    if (qualified.size) record.qualifiedTitles = [...qualified].sort();
    const linked = [...(namedLinks.get(record.url) ?? [])].filter((name) =>
      ownedNames.some((names) => names.includes(name)),
    );
    if (linked.length) record.linkedProductNames = linked.sort();
    const labels = landingLabels.get(record.url);
    if (!record.overviewNames || !labels?.size) continue;
    record.overviewKeywords = [
      ...new Set([...(record.overviewKeywords ?? []), ...labels]),
    ].sort();
  }
  return records;
}

const escapePattern = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const registryLabels = Object.entries(platformRegistry).map(([key, value]) => ({
  key,
  label: value.label.en.toLowerCase(),
}));
const publicationPlatforms = registryLabels.map(({ key, label }) => {
  // A prefix of a registered name at the same position is a different SDK
  // (for example React Native, Linux C++ and C#).
  const suffixes = registryLabels
    .filter((p) => p.label.startsWith(label) && p.label !== label)
    .map((p) => escapePattern(p.label.slice(label.length)));
  const name =
    escapePattern(label) +
    (suffixes.length ? `(?!(?:${suffixes.join('|')}))` : '');
  return {
    key,
    label,
    mentions: new RegExp(`(?:^|[^a-z0-9])${name}(?![a-z0-9+#])`, 'iu'),
    sdk: new RegExp(`\\b${name}\\s+(?:api|sdk)\\b`, 'iu'),
  };
});

// Prefer author-declared applicability. Platform-specific pages regularly link
// to the other platforms, so those mentions cannot expand their scope.
function englishDocumentPlatforms(
  page: AlgoliaContentDocsPage,
  inferred: string[],
) {
  if (page.platforms?.length) return page.platforms;
  const routeKeys = page.url.split('/').flatMap((segment) => {
    if (isKnownPlatform(segment)) return [segment];
    const parts = segment.split('-');
    return parts.length > 1 && parts.every(isKnownPlatform) ? parts : [];
  });
  const applicabilityNames = new Set(
    [
      ...page.content.matchAll(
        /[^\n]*\bplatforms?[^\n]*:\s*\n((?:[ \t]*[-*] [^\n]+(?:\n|$))+)/giu,
      ),
    ]
      .flatMap((match) => match[1].toLowerCase().split(/[,;:\n]|\s+and\s+/))
      .map((name) =>
        name
          .trim()
          .replace(/^[-*] /, '')
          .replace(/\.$/, ''),
      ),
  );
  const languages = new Set(
    [...page.content.matchAll(/^(?:```|~~~)([\w#+-]+)\s*$/gmu)].map((match) =>
      match[1].toLowerCase(),
    ),
  );
  const keys = new Set(
    routeKeys.length || applicabilityNames.size ? routeKeys : inferred,
  );
  // A title, description or fenced example can document a second language.
  // Single-letter language names in prose must be qualified as an SDK or API.
  const summary = [page.title, page.description].join('\n');
  for (const { key, label, mentions, sdk } of publicationPlatforms) {
    if (
      (label.length > 1 && mentions.test(summary)) ||
      languages.has(key) ||
      languages.has(label) ||
      applicabilityNames.has(label) ||
      (!routeKeys.length && sdk.test(page.content))
    ) {
      keys.add(key);
    }
  }
  return [...keys];
}

function getHiddenSearchablePageBreadcrumbs(
  url: string,
  route: NonNullable<ReturnType<typeof parseDocsUrl>>,
) {
  if (route.locale !== 'en') return undefined;

  const [firstSegment, secondSegment, thirdSegment] = route.slugSegments;
  if (
    route.tab === 'api-reference' &&
    firstSegment === 'faq' &&
    secondSegment &&
    thirdSegment &&
    PUBLIC_FAQ_URLS.has(url)
  ) {
    return ['Reference', 'FAQ', humanizeSlug(secondSegment)];
  }

  return undefined;
}

function humanizeSlug(value: string) {
  return value
    .split(/[-_]+/u)
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ');
}

export function buildAlgoliaOpenApiRecord({
  breadcrumbs,
  content,
  product,
  locale,
  method,
  operationId,
  path: operationPath,
  tab,
  title,
  url,
}: {
  breadcrumbs: string[];
  content: string;
  product: string;
  locale: AppLocale;
  method: string;
  operationId: string;
  path: string;
  tab: string;
  title: string;
  url: string;
}): AlgoliaDocsRecord {
  const metadata = getSearchEntryMetadata(url, content, 'openapi');

  return {
    _id: `openapi:${url}`,
    operation: {
      method: method.toUpperCase(),
      path: operationPath,
      operationId,
    },
    breadcrumbs,
    extra_data: {
      category: classifySearchCategory(url),
      locale,
      ...metadata,
      product,
      tab,
    },
    structured: {
      contents: chunkText(content, MAX_CHUNK_LENGTH).map((chunk) => ({
        content: chunk,
        heading: operationId,
      })),
      headings: [
        {
          content: `${method.toUpperCase()} ${operationPath}`,
          id: operationId,
        },
      ],
    },
    title,
    url,
  };
}

/**
 * Extract searchable plain text from a doc's MDX source. Uses fumadocs'
 * `structure()` (AST-based) rather than indexing raw Markdown, so search
 * snippets read as prose instead of Markdown/table markup. `code` is kept in
 * the scanned node types so identifiers inside fenced blocks stay searchable.
 */
export function extractDocSearchContent(
  markdown: string,
  locale: AppLocale = 'en',
  options: {
    title?: string;
    unsignedErrorCodes?: boolean;
    onLink?: (href: string, label: string) => void;
  } = {},
) {
  const structuredPlatforms =
    locale === 'en' && markdown.includes('<PlatformStructured');
  const ownedHeadings = new Map<Heading, string>();
  const codeTables = new Map<Heading | undefined, Set<string>>();
  const plugins =
    markdown.includes('<Accordion') || structuredPlatforms
      ? [
          remarkMdx,
          remarkDirective,
          remarkLiteralDirectives,
          locale === 'en'
            ? remarkGlobalAccordionHeadings
            : remarkAccordionHeadings,
          remarkSearchTableCells,
        ]
      : [remarkDirective, remarkLiteralDirectives, remarkSearchTableCells];
  if (locale === 'en' && markdown.includes('<Card'))
    plugins.push(remarkSearchCards);
  // Retain the heading nodes until Fumadocs assigns its globally unique IDs.
  if (structuredPlatforms)
    plugins.push(() => (tree: Root) => {
      visit(tree, 'mdxJsxFlowElement', (node) => {
        if (node.name !== 'PlatformStructured') return;
        const attr = node.attributes.find(
          (a) => a.type === 'mdxJsxAttribute' && a.name === 'platform',
        );
        const key = attr?.type === 'mdxJsxAttribute' ? attr.value : undefined;
        if (typeof key !== 'string' || !isKnownPlatform(key)) return;
        visit(node, 'heading', (heading) => {
          ownedHeadings.set(heading, key);
        });
      });
    });
  // Visible link labels help the maintained overview explain former names and
  // uses. They are searchable prose, not product identities that force rank one.
  if (options.onLink && markdown.includes('](')) {
    plugins.push(() => (tree: Root, file: VFile) => {
      const source = String(file.value);
      visit(tree, 'link', (node) => {
        const start = node.children[0]?.position?.start.offset;
        const end = node.children.at(-1)?.position?.end.offset;
        if (start !== undefined && end !== undefined)
          options.onLink?.(node.url, toPlainText(source.slice(start, end)));
      });
    });
  }
  if (locale === 'en' && markdown.includes('|')) {
    plugins.push(() => (tree: Root, file: VFile) => {
      let heading: Heading | undefined;
      const source = String(file.value);
      const field = (node: TableCell | Heading) =>
        toPlainText(
          source.slice(node.position?.start.offset, node.position?.end.offset),
        )
          .replace(/^\|+|\|+$/g, '')
          .trim();
      visit(tree, (node) => {
        if (node.type === 'heading') heading = node;
        if (node.type !== 'table' || !node.children.length) return;
        const [header, ...rows] = node.children;
        const context = [options.title, heading && field(heading)].join(' ');
        const column = header.children.findIndex((cell) => {
          const name = field(cell);
          return (
            /^error\s+codes?$/i.test(name) ||
            (/^(?:code|value)$/i.test(name) &&
              /\berror\s+codes?\b/i.test(context))
          );
        });
        if (column === -1) return;
        const values = codeTables.get(heading) ?? new Set<string>();
        for (const row of rows) {
          const cell = row.children[column];
          if (!cell) continue;
          const value = field(cell);
          if (!/^-?\d+$/.test(value)) continue;
          values.add(value);
          if (options.unsignedErrorCodes && /^[1-9]\d*$/.test(value))
            values.add(`-${value}`);
        }
        if (values.size) codeTables.set(heading, values);
      });
    });
  }
  const extracted = structure(markdown, plugins, {
    types: STRUCTURE_CONTENT_TYPES,
  });

  // `structure()` emits one block per paragraph / table cell / code block.
  // Re-group them into per-heading sections before indexing — otherwise a
  // single API-reference table becomes hundreds of Algolia records. Section
  // granularity keeps the object count ~1 per heading while still giving the
  // search engine enough text to build a windowed snippet.
  const sectionText = new Map<string, string[]>();
  const sectionOrder: string[] = [];

  for (const block of extracted.contents) {
    const key = block.heading ?? '';
    const text = toPlainText(block.content);

    if (!text) {
      continue;
    }

    if (!sectionText.has(key)) {
      sectionText.set(key, []);
      sectionOrder.push(key);
    }

    sectionText.get(key)?.push(text);
  }

  const contents = sectionOrder.flatMap((key) =>
    chunkText(sectionText.get(key)?.join('\n') ?? '', MAX_CHUNK_LENGTH).map(
      (content) => ({ content, heading: key || undefined }),
    ),
  );

  const sectionPlatforms: Record<string, string> = {};
  for (const [heading, platform] of ownedHeadings) {
    const id = heading.data?.hProperties?.id;
    if (typeof id === 'string') sectionPlatforms[id] = platform;
  }
  const errorCodes: Record<string, string[]> = {};
  for (const [heading, values] of codeTables) {
    const id = heading?.data?.hProperties?.id;
    if (!heading || typeof id === 'string')
      errorCodes[typeof id === 'string' ? id : ''] = [...values];
  }
  return {
    contents,
    headings: extracted.headings,
    sectionPlatforms,
    errorCodes,
  };
}

// Reduce inline Markdown to readable, searchable plain text, keeping every
// word. Cleans two sources: the residue `structure()` leaves after
// re-serializing doc blocks (fenced-code delimiters, paired emphasis/inline
// code), and OpenAPI spec descriptions (raw Markdown, links and all).
// Underscores are deliberately left untouched so identifiers like
// `filler_words.enable` survive. For docs that is lossless (`structure()`
// normalizes `_emphasis_` to `*` upstream); the rare `_emphasis_` in an
// OpenAPI description is accepted verbatim rather than risk mangling an id.
export function toPlainText(markdown: string) {
  return markdown
    .replace(/^\s*```[^\n]*$/gm, '') // fenced-code delimiters (keep code body)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // links/images -> text/alt
    .replace(/`([^`]+)`/g, '$1') // inline code
    .replace(/\*\*([^*]+)\*\*/g, '$1') // bold
    .replace(/\*([^*\n]+)\*/g, '$1') // italic
    .replace(/~~([^~]+)~~/g, '$1') // strikethrough
    .replace(/\\([:@])/g, '$1') // Markdown serializer escapes in literal colon/email text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

async function getContentDocsPages() {
  const docsRoot = path.join(process.cwd(), 'content/docs');
  const files = (
    await Promise.all(
      INDEXED_LOCALES.map((locale) =>
        scanDocsFiles(path.join(docsRoot, locale)).then((items) =>
          items.map((filePath) => ({ filePath, locale })),
        ),
      ),
    )
  ).flat();

  const collectionDescriptions = new Map<string, string>();
  const overviewRootByUrl = new Map<string, string>();
  const scopeNames = new Map<string, string[]>();
  const metaFiles = files.filter(({ filePath }) =>
    /\/meta\.(?:json|yaml)$/.test(filePath),
  );
  const redirectedNames = await getLegacyOverviewNames();
  await Promise.all(
    metaFiles.map(async ({ filePath, locale }) => {
      const meta = yaml.load(await readFile(filePath, 'utf8')) as {
        description?: string;
        title?: string;
        root?: boolean;
        navScope?: object;
        productSearchAliases?: string[];
        sidebarIndexTitle?: string;
        pages?: unknown[];
      };
      if (locale === 'en' && meta?.description?.trim()) {
        collectionDescriptions.set(
          path.dirname(filePath),
          meta.description.trim(),
        );
      }
      if (
        !meta?.title ||
        (!meta.navScope && !(meta.root && meta.sidebarIndexTitle))
      )
        return;
      const relative = path.relative(
        path.join(docsRoot, locale),
        path.dirname(filePath),
      );
      const root = `/${locale}/${relative}`;
      const first = meta.pages?.[0];
      const landing =
        first === 'index'
          ? root
          : meta.sidebarIndexTitle && typeof first === 'string'
            ? `${root}/${first}`
            : undefined;
      scopeNames.set(root, [meta.title, ...(meta.productSearchAliases ?? [])]);
      if (landing) overviewRootByUrl.set(landing, root);
    }),
  );

  const pages: AlgoliaContentDocsPage[] = await Promise.all(
    files
      .filter(({ filePath }) => /\.(?:md|mdx)$/.test(filePath))
      .map(async ({ filePath, locale }) => {
        const raw = await readFile(filePath, 'utf8');
        const { content, data } = parseFrontmatter(raw);
        const relative = path.relative(path.join(docsRoot, locale), filePath);
        const routeSegments = relative
          .replace(/\.(md|mdx)$/, '')
          .split(path.sep)
          .filter(Boolean);
        const slugSegments =
          routeSegments.at(-1) === 'index'
            ? routeSegments.slice(0, -1)
            : routeSegments;
        const [tab, ...rest] = slugSegments;

        const url = buildDocPath(locale, tab ?? '', rest);
        const overviewRoot = overviewRootByUrl.get(url);
        const names = overviewRoot && scopeNames.get(overviewRoot);
        return {
          content,
          collectionDescription: collectionDescriptions.get(
            path.dirname(filePath),
          ),
          overviewRoot,
          overviewKeywords: overviewRoot
            ? [
                path.basename(overviewRoot),
                ...(redirectedNames.get(url) ?? []),
              ].map(normalizeOverviewName)
            : undefined,
          overviewNames: names
            ? [...new Set(names.map(normalizeOverviewName).filter(Boolean))]
            : undefined,
          unsignedErrorCodes: data.searchErrorCodeSign === 'magnitude',
          platforms: Array.isArray(data.platforms)
            ? data.platforms.filter(
                (value): value is string =>
                  typeof value === 'string' && isKnownPlatform(value),
              )
            : undefined,
          description:
            typeof data.description === 'string' ? data.description : undefined,
          title: typeof data.title === 'string' ? data.title : undefined,
          url,
        };
      }),
  );
  return { pages, scopeNames };
}

// Former landing routes supply searchable text only. They never establish product names.
async function getLegacyOverviewNames() {
  const [deployment, bulk] = await Promise.all(
    ['vercel.json', 'vercel-legacy-redirects.json'].map(async (file) =>
      JSON.parse(await readFile(path.join(process.cwd(), file), 'utf8')),
    ),
  );
  const names = new Map<string, Set<string>>();
  for (const { source, destination } of [...deployment.redirects, ...bulk] as {
    source: string;
    destination: string;
  }[]) {
    const match =
      /^\/en\/([^/:]+)\/(?:overview(?:\/product-overview)?|landing-page)\/?$/i.exec(
        source,
      );
    if (!match || !destination.startsWith('/en/')) continue;
    const aliases = names.get(destination) ?? new Set<string>();
    aliases.add(decodeURIComponent(match[1]));
    names.set(destination, aliases);
  }
  return names;
}

async function scanDocsFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        return scanDocsFiles(entryPath);
      }

      if (
        entry.isFile() &&
        (/\.(md|mdx)$/.test(entry.name) ||
          /^meta\.(?:json|yaml)$/.test(entry.name))
      ) {
        return [entryPath];
      }

      return [];
    }),
  );

  return nested.flat();
}

function parseFrontmatter(raw: string) {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(raw);

  if (!match) {
    return { content: raw, data: {} as Record<string, unknown> };
  }

  return {
    content: raw.slice(match[0].length),
    data: (yaml.load(match[1]) ?? {}) as Record<string, unknown>,
  };
}

async function getOpenApiRecords(
  navigationByLocale: ReadonlyMap<string, ReadonlyMap<string, string[]>>,
  productForUrl: (url: string) => string | undefined,
  publication: ReadonlyMap<string, string>,
) {
  const lanePages = await Promise.all(
    getOpenApiLanes().flatMap((lane) =>
      getOpenApiLaneLocales(lane)
        .filter((locale) => INDEXED_LOCALES.includes(locale))
        .map(async (locale) => ({
          lane,
          locale,
          operations: await getOpenApiOperations(lane, locale),
        })),
    ),
  );

  return lanePages.flatMap(({ lane, locale, operations }) =>
    getOpenApiOperationIds(lane).flatMap((operationId) => {
      const operation = operations.find(
        (item) => item.operationId === operationId,
      );

      if (!operation)
        throw new Error(
          `Missing published OpenAPI operation ${lane.id}/${operationId}`,
        );

      const title = lane.operations[operationId].title[locale];
      const url = getOpenApiEndpointUrl(lane, locale, operationId);
      if (!publication.has(url)) return [];
      const product = productForUrl(url);
      if (!product)
        throw new Error(
          `No published product scope for OpenAPI operation ${url}`,
        );
      const navigation = navigationByLocale.get(locale);
      const breadcrumbs =
        navigation?.get(url) ?? navigation?.get(lane.parentUrl[locale]) ?? [];

      const content = [
        title,
        operation.operationId,
        operation.method,
        operation.path,
        operation.summary,
        operation.description,
        ...operation.parameters.map((parameter) =>
          [parameter.name, parameter.in, parameter.description]
            .filter(Boolean)
            .join(' '),
        ),
        ...schemaFieldPaths(
          operation.requestBody?.content['application/json']?.schema,
        ),
        ...Object.entries(operation.responses).flatMap(([status, response]) => [
          status,
          response.description,
          ...schemaFieldPaths(response.content?.['application/json']?.schema),
        ]),
      ]
        .filter(Boolean)
        .map((part) => toPlainText(String(part)))
        .join('\n');
      return [
        buildAlgoliaOpenApiRecord({
          breadcrumbs,
          content,
          product,
          locale,
          method: operation.method,
          operationId: operation.operationId,
          path: operation.path,
          tab: lane.tab,
          title,
          url,
        }),
      ];
    }),
  );
}

function chunkText(text: string, maxLength: number) {
  const normalized = text.replace(/\n{3,}/g, '\n\n').trim();

  if (!normalized) {
    return [];
  }

  if (normalized.length <= maxLength) {
    return [normalized];
  }

  const chunks: string[] = [];
  let remaining = normalized;

  while (remaining.length > maxLength) {
    const splitAt = Math.max(
      remaining.lastIndexOf('\n\n', maxLength),
      remaining.lastIndexOf('\n', maxLength),
    );
    const end = splitAt > maxLength * 0.5 ? splitAt : maxLength;
    chunks.push(remaining.slice(0, end).trim());
    remaining = remaining.slice(end).trim();
  }

  if (remaining) {
    chunks.push(remaining);
  }

  return chunks;
}

function parseDocsUrl(url: string) {
  const [locale, tab, ...slugSegments] = url.split('/').filter(Boolean);

  if (!INDEXED_LOCALES.includes(locale as AppLocale) || !tab) {
    return null;
  }

  return {
    locale: locale as AppLocale,
    slugSegments,
    tab,
  };
}

function schemaFieldPaths(schema: unknown) {
  return buildOpenApiSchemaTree(schema).flatMap(flattenSchemaNode);
}

function flattenSchemaNode(node: {
  children: (typeof node)[];
  description?: string;
  enumValues?: unknown[];
  defaultValue?: unknown;
  example?: unknown;
  format?: string;
  path: string;
  type: string;
}): string[] {
  return [
    node.path,
    node.type,
    node.format,
    node.description,
    ...(node.enumValues ?? []).map(String),
    node.defaultValue === undefined ? undefined : String(node.defaultValue),
    node.example === undefined ? undefined : String(node.example),
    ...node.children.flatMap(flattenSchemaNode),
  ].filter(
    (value): value is string => typeof value === 'string' && Boolean(value),
  );
}

// Card labels are visible prose in both raw HTML blocks and parsed MDX.
function remarkSearchCards() {
  return (tree: Root, file: VFile) => {
    visit(tree, (node) => {
      const isHtml = node.type === 'html';
      const isCard =
        node.type === 'mdxJsxFlowElement' &&
        node.name === 'Card' &&
        !node.children.length;
      if (!isHtml && !isCard) return;
      const source = isHtml
        ? node.value
        : String(file.value).slice(
            node.position?.start.offset,
            node.position?.end.offset,
          );
      if (!/<Card[\s/>]/u.test(source)) return;
      const labels = getComponentSearchText(source);
      if (!labels.length) return;
      node.data ??= {};
      node.data.structuredData = {
        contents: [{ content: labels.join(' '), heading: undefined }],
      };
    });
  };
}

// Source-backed GFM table cells can include their surrounding pipe delimiters.
function remarkSearchTableCells() {
  return (tree: Root, file: VFile) => {
    visit(tree, 'tableCell', (node) => {
      replaceSource(
        file,
        node,
        (s) => s.stringify(node).replace(/^\s*\|\s*|\s*\|\s*$/g, ''),
        'search',
      );
    });
  };
}
