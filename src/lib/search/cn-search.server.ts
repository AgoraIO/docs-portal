import {
  diagnosticQuery,
  signedDefinitions,
  signedLiterals,
} from './cn-diagnostic-codes';
import { isCnProductNamePrefixOfAnotherProduct } from './cn-product-labels';
import {
  getCnProductAliases,
  isExcludedCnProduct,
  normalizeCnProduct,
  normalizeCnProductFacets,
  normalizeCnProductList,
} from './cn-products';
import { normalizeCnReleaseVersion } from './cn-release-version';
import {
  type CnSearchFamily,
  cnSearchFamilies,
  getCnSearchFamily,
} from './cn-search-family';
import {
  getCnGuideIdentifier,
  getCnSearchFamilyOrder,
  getCnVocabularyRestriction,
  resolveCnSearchQuery,
  resolveCnSearchTask,
} from './cn-search-intent';
import {
  type CnSearchPageResponse,
  cleanSearchSnippet,
  groupSearchSections,
  isPublicCnSearchUrl,
  type SearchFacets,
} from './cn-search-page';
import { getCnSearchPlatformAliases } from './cn-search-platforms';
import {
  getCnSearchLanguageTerms,
  getCnSearchNavigationLanguage,
} from './cn-search-terms';
import {
  type MeilisearchClientConfig,
  normalizeMeilisearchHit,
  normalizeMeilisearchQuery,
  type SearchHit,
} from './meilisearch-client';
import { SEARCH_PAGE_SIZE, type SearchPageState } from './search-page-state';

export type CnSearchQuery = SearchPageState & {
  tab?: string;
  pageSize?: number;
};

type EngineResponse = {
  hits: (Parameters<typeof normalizeMeilisearchHit>[0] & {
    canonicalPageGroupKey?: string;
    platformPageGroupKey?: string;
  })[];
  totalHits: number;
  totalPages: number;
  page: number;
  facetDistribution?: SearchFacets;
};

export async function queryCnSearch(
  config: MeilisearchClientConfig,
  state: CnSearchQuery,
  signal?: AbortSignal,
): Promise<CnSearchPageResponse> {
  const intent = resolveCnSearchQuery(
    normalizeMeilisearchQuery(state.q),
    state.platform,
  );
  const platform = intent.platform;
  const task = resolveCnSearchTask(intent.query, state.product);
  const sdkNavigation = Boolean(platform) && /^sdk$/i.test(task.query);
  const languageQuery = getCnSearchLanguageTerms(state.q).length > 0;
  const navigationLanguage = getCnSearchNavigationLanguage(state.q);
  const filter = ['locale = "zh-CN"', 'hidden = false', 'status = "published"'];
  // The index deduplicates equivalent sections before pagination. Every platform
  // must remain searchable here, including content absent on the default one.
  for (const field of ['product', 'platform', 'tab'] as const) {
    const selected =
      field === 'platform'
        ? platform
        : field === 'product'
          ? task.product
          : state[field];
    if (selected) {
      const value = JSON.stringify(selected);
      if (field === 'product') filter.push(buildProductFilter(selected));
      else if (field === 'platform') {
        let exact = getCnSearchPlatformAliases(selected)
          .map((alias) => `platform = ${JSON.stringify(alias)}`)
          .join(' OR ');
        const categoryProducts =
          selected === 'general'
            ? ['console']
            : selected === 'iot'
              ? [
                  'voip-call',
                  'teleoperation',
                  'smart-camera',
                  'smart-doorbell',
                  'smart-watch',
                ]
              : undefined;
        if (categoryProducts)
          exact += ` OR ${categoryProducts.map(buildProductFilter).join(' OR ')}`;
        // A language-qualified SDK search needs explicit applicability. Other
        // searches retain shared setup/billing guides until their metadata is audited.
        filter.push(
          languageQuery || categoryProducts || sdkNavigation
            ? navigationLanguage &&
              selected === 'csharp' &&
              navigationLanguage === 'csharp'
              ? `(${exact} OR languageEntryTerms = ${JSON.stringify(navigationLanguage)})`
              : `(${exact})`
            : `(${exact} OR platform NOT EXISTS OR platform IS EMPTY)`,
        );
      } else filter.push(`${field} = ${value}`);
    }
  }
  // Both spellings of a release ("4.7.0", "v4.7.0") use the canonical one that
  // the index stores. Guides open the headings that publish this release.
  const releaseVersion = normalizeCnReleaseVersion(task.query);
  const query = releaseVersion ?? task.query;
  const diagnostic = diagnosticQuery(query);
  const signedCodes =
    diagnostic?.codes.filter((code) => /^-\d+$/.test(code)) ?? [];
  // The label identifies the meaning of an ambiguous word. Search the word
  // itself within the labeled sections so snippets also locate other
  // wordings of the term (代码被混淆, 字段混淆).
  const restriction = getCnVocabularyRestriction(query);
  if (restriction)
    filter.push(`aliases = ${JSON.stringify(restriction.label)}`);
  const identifier = getCnGuideIdentifier(query);
  const exactProductName = isCnProductNamePrefixOfAnotherProduct(query);
  const grouped = state.pageSize !== undefined;
  const distinct =
    platform || navigationLanguage
      ? 'platformPageGroupKey'
      : 'canonicalPageGroupKey';
  const hasGroupKey = (hit: EngineResponse['hits'][number]) =>
    !grouped || (typeof hit[distinct] === 'string' && hit[distinct].length > 0);
  const overview = !grouped && state.type === 'all' && query.length > 0;
  const familyFilter = (family: CnSearchFamily) => `searchFamily = "${family}"`;
  function engineTerms(
    family: CnSearchFamily | undefined,
    exactGuide: boolean,
  ) {
    if (diagnostic && (signedCodes.length || family === 'faq')) {
      // Keep the words that qualify this failure; send signed numbers only as
      // typed filters so the engine cannot treat a leading minus as exclusion.
      return [
        ...diagnostic.qualifiers,
        ...diagnostic.codes.filter((code) => !signedCodes.includes(code)),
      ].join(' ');
    }
    if (restriction) return restriction.word;
    // A phrase keeps release components adjacent and in the same order.
    if (releaseVersion || exactProductName) return JSON.stringify(query);
    if (exactGuide && family === 'docs' && identifier)
      return JSON.stringify(identifier);
    return query;
  }
  const makeQuery = (
    family?: CnSearchFamily,
    exactGuide = true,
    signedField: 'signedCodes' | 'signedLiterals' = 'signedCodes',
  ) => ({
    ...(task.quickStart && family === 'docs'
      ? { distinct: 'canonicalUrl' }
      : {}),
    q: engineTerms(family, exactGuide),
    matchingStrategy: 'all',
    filter: [
      ...filter,
      ...signedCodes.map((code) => `${signedField} = ${JSON.stringify(code)}`),
      ...(family ? [familyFilter(family)] : []),
      ...(exactGuide && releaseVersion && family === 'docs'
        ? [`releaseVersions = ${JSON.stringify(releaseVersion)}`]
        : []),
      ...(sdkNavigation && family === 'docs'
        ? ['taskKinds = "sdk-entry"']
        : []),
      ...(task.quickStart && family === 'docs'
        ? ['taskKinds = "quick-start"']
        : []),
    ].join(' AND '),
    page: state.page,
    // A category preview must use the same candidate window as its full list:
    // grouping/default-platform selection must not depend on the surface.
    hitsPerPage: state.pageSize ?? SEARCH_PAGE_SIZE,
    ...(grouped ? { distinct } : {}),
    facets: ['products', 'platform', 'version', 'docType'],
    attributesToHighlight: ['sectionTitle', 'content', 'summary'],
    highlightPreTag: '<mark>',
    highlightPostTag: '</mark>',
    attributesToCrop: ['content', 'summary'],
    cropLength: 65,
    ...(navigationLanguage ? { sort: ['languageEntryRank:asc'] } : {}),
  });
  const host = config.host.replace(/\/$/, '');
  const indexSearch = `${host}/indexes/${encodeURIComponent(config.indexUid)}/search`;
  async function post(url: string, body: unknown) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.searchOnlyKey}`,
        'Content-Type': 'application/json',
      },
      signal,
      body: JSON.stringify(body),
    });
    if (!response.ok)
      throw new Error(`Search unavailable (HTTP ${response.status})`);
    return response.json();
  }
  const valid = (item: EngineResponse) =>
    Array.isArray(item?.hits) &&
    item.hits.every(hasGroupKey) &&
    Number.isSafeInteger(item.totalHits) &&
    Number.isSafeInteger(item.totalPages) &&
    Number.isSafeInteger(item.page);
  async function retrieve(field: 'signedCodes' | 'signedLiterals') {
    const responses: EngineResponse[] = overview
      ? (
          await post(`${host}/multi-search`, {
            queries: cnSearchFamilies.map((family) => ({
              indexUid: config.indexUid,
              ...makeQuery(family, true, field),
            })),
          })
        ).results
      : [
          await post(
            indexSearch,
            makeQuery(
              state.type === 'all' ? undefined : state.type,
              true,
              field,
            ),
          ),
        ];
    if (
      !Array.isArray(responses) ||
      (overview && responses.length !== cnSearchFamilies.length) ||
      !responses.every(valid)
    )
      throw new Error('Invalid search response');
    return responses;
  }
  // Prefer documented definitions throughout the selected scope. If no
  // definition matches, return exact signed mentions from visible text.
  let responses = await retrieve('signedCodes');
  if (
    signedCodes.length &&
    responses.every((response) => response.totalHits === 0)
  )
    responses = await retrieve('signedLiterals');
  // When an exact guide symbol or published release heading has no matches,
  // keep the same scope and allow ordinary mentions in the guide text.
  const docsIndex = overview
    ? cnSearchFamilies.indexOf('docs')
    : state.type === 'docs'
      ? 0
      : -1;
  if (
    (releaseVersion || (identifier && !exactProductName)) &&
    docsIndex >= 0 &&
    responses[docsIndex].totalHits === 0
  ) {
    const result = await post(indexSearch, makeQuery('docs', false));
    if (!valid(result)) throw new Error('Invalid search response');
    responses[docsIndex] = result;
  }
  // The engine folds case, so a field such as qualityAdaptIndication ties
  // with the enum QualityAdaptIndication. Prefer the spelling the user typed
  // inside the same results page, preserving pagination and other rankings.
  const apiResponse = overview
    ? responses[cnSearchFamilies.indexOf('api')]
    : state.type === 'api'
      ? responses[0]
      : undefined;
  if (identifier && apiResponse && !grouped) {
    apiResponse.hits.sort(
      (a, b) =>
        Number(b.sectionTitle === identifier) -
        Number(a.sectionTitle === identifier),
    );
  }
  const facetDistribution: SearchFacets = {};
  for (const item of responses) {
    for (const [field, values] of Object.entries(
      item.facetDistribution ?? {},
    )) {
      const merged = facetDistribution[field] ?? {};
      facetDistribution[field] = merged;
      for (const [value, count] of Object.entries(values))
        merged[value] = (merged[value] ?? 0) + count;
    }
  }
  const result = {
    hits: responses.flatMap((item) =>
      item.hits.map((hit, index) => ({
        ...hit,
        resultRank:
          (item.page - 1) * (state.pageSize ?? SEARCH_PAGE_SIZE) + index + 1,
      })),
    ),
    totalHits: responses.reduce((sum, item) => sum + item.totalHits, 0),
    totalPages: Math.max(...responses.map((item) => item.totalPages)),
    page: state.page,
    facetDistribution,
  };
  const publicHits = result.hits
    .filter(
      (hit) =>
        hit.locale === 'zh-CN' &&
        hit.hidden === false &&
        hit.status === 'published' &&
        isPublicCnSearchUrl(hit.url) &&
        (hit.canonicalUrl === undefined ||
          isPublicCnSearchUrl(hit.canonicalUrl)),
    )
    .map((hit) => ({
      ...normalizeMeilisearchHit({
        ...hit,
        _formatted: {
          ...hit._formatted,
          content: cleanSearchSnippet(
            getMatchedSnippet(hit, query, signedCodes),
          ),
        },
      }),
      resultRank: hit.resultRank,
    }));
  const normalizedHits = publicHits.flatMap((hit) => {
    const products = normalizeCnProductList(
      hit.products ?? (hit.product ? [hit.product] : []),
    );
    if (products.length === 0) return [];
    const product =
      hit.product && !isExcludedCnProduct(hit.product)
        ? normalizeCnProduct(hit.product)
        : products[0];
    return [{ ...hit, product, products } satisfies SearchHit];
  });
  const facets = result.facetDistribution
    ? Object.fromEntries(
        Object.entries(result.facetDistribution).map(([key, values]) => [
          key === 'products' ? 'product' : key,
          key === 'products' || key === 'product'
            ? normalizeCnProductFacets(values)
            : values,
        ]),
      )
    : {};
  const familyOrder = getCnSearchFamilyOrder(
    query,
    normalizedHits.map((hit) => ({
      family: getCnSearchFamily({ pageUrl: hit.url, docType: hit.docType }),
      title: hit.sectionTitle,
      url: hit.url,
      languageEntryTerms: hit.languageEntryTerms,
      languageEntryRank: hit.languageEntryRank,
    })),
  );
  const groups = groupSearchSections(normalizedHits, {
    platformFiltered: Boolean(platform) || Boolean(navigationLanguage),
    selectedPlatform: platform,
  });
  if (overview)
    groups.sort(
      (a, b) =>
        familyOrder.indexOf(getCnSearchFamily(a)) -
        familyOrder.indexOf(getCnSearchFamily(b)),
    );
  return {
    groups,
    totalHits: result.totalHits,
    totalPages: Math.min(result.totalPages, 500),
    page: result.page,
    facets,
    ...(grouped
      ? { pageSize: state.pageSize, paginationUnit: 'groups' as const }
      : {}),
    ...(overview
      ? {
          familyTotalHits: {
            docs: responses[0].totalHits,
            api: responses[1].totalHits,
            faq: responses[2].totalHits,
          },
        }
      : {}),
  };
}

function buildProductFilter(product: string) {
  const clauses = getCnProductAliases(product).flatMap((value) => [
    `product = ${JSON.stringify(value)}`,
    `products = ${JSON.stringify(value)}`,
  ]);
  return `(${clauses.join(' OR ')})`;
}

function getMatchedSnippet(
  hit: EngineResponse['hits'][number],
  query: string,
  signedCodes: readonly string[],
) {
  if (signedCodes.length) {
    for (const extract of [signedDefinitions, signedLiterals]) {
      for (const { token, line, start } of extract(
        hit.content,
        hit.headingPath,
      )) {
        if (!signedCodes.includes(token)) continue;
        const from = Math.max(0, start - 32);
        return (
          (from ? '…' : '') +
          line.slice(from, start) +
          `<mark>${token}</mark>` +
          line.slice(start + token.length, start + token.length + 180)
        );
      }
    }
  }
  const summary = hit._formatted?.summary ?? hit.summary;
  const content = hit._formatted?.content;
  // A generated catalog can contain hundreds of names. Show the matching
  // passage before the two-line preview is clamped, retaining source delimiters.
  const literal = query.trim().toLowerCase();
  const formatted = summary?.includes('<mark>')
    ? summary
    : content?.includes('<mark>')
      ? content
      : undefined;
  if (
    formatted &&
    !(
      hit.summary?.includes('\n') && hit.summary.toLowerCase().includes(literal)
    )
  ) {
    // Strip code fences before cropping. A partial fence header is unreadable.
    const cleaned = cleanSearchSnippet(formatted);
    const match = cleaned.indexOf('<mark>');
    if (match >= 0)
      return match > 48 ? '…' + cleaned.slice(match - 32) : cleaned;
  }
  if (literal && !signedCodes.length) {
    for (const raw of [hit.summary, hit.content]) {
      if (!raw) continue;
      const source = cleanSearchSnippet(raw);
      const offset = source.toLowerCase().indexOf(literal);
      if (offset < 0) continue;
      const start = Math.max(0, offset - 32);
      const end = offset + literal.length;
      return (
        (start ? '…' : '') +
        source.slice(start, offset) +
        '<mark>' +
        source.slice(offset, end) +
        '</mark>' +
        source.slice(end, end + 175) +
        (end + 175 < source.length ? '…' : '')
      );
    }
  }
  return summary?.trim() || content || hit.content;
}
