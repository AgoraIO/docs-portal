import {
  endpointIdentity,
  getApiQueryIdentityKeys,
  matchesEndpointTemplate,
  parseHttpEndpointQuery,
} from './api-identities';
import { joinCnApiSymbolWords, normalizeCnApiSymbol } from './cn-api-symbol';
import {
  diagnosticQuery,
  isSignedDiagnosticCode,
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
import {
  cnReleaseRankKey,
  getCnVersionText,
  matchCnVersionMentions,
  normalizeCnReleaseVersion,
} from './cn-release-version';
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
import {
  getCnSearchPlatformCategoryProducts,
  getCnSearchPlatformFilterValues,
} from './cn-search-platforms';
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
    apiResultGroupKey?: string;
  })[];
  totalHits: number;
  totalPages: number;
  page: number;
  facetDistribution?: SearchFacets;
};

// Only the new endpoint/field distinct key is optional during index rollout.
function withoutApiDistinct(body: unknown): object | undefined {
  if (!body || typeof body !== 'object') return;
  if ('distinct' in body && body.distinct === 'apiResultGroupKey') {
    const { distinct: _distinct, ...rest } = body;
    return rest;
  }
  if ('queries' in body && Array.isArray(body.queries)) {
    const queries = body.queries as unknown[];
    const fallback = queries.map((query) => withoutApiDistinct(query) ?? query);
    if (fallback.some((query, index) => query !== queries[index]))
      return { ...body, queries: fallback };
  }
}

export async function queryCnSearch(
  config: MeilisearchClientConfig,
  state: CnSearchQuery,
  signal?: AbortSignal,
): Promise<CnSearchPageResponse> {
  const input = normalizeMeilisearchQuery(state.q);
  const intent = resolveCnSearchQuery(input, state.platform, state.type);
  const platform = intent.platform;
  const apiMember =
    state.type === 'api' ? joinCnApiSymbolWords(input) : undefined;
  const task = resolveCnSearchTask(intent.query, state.product);
  const sdkNavigation = Boolean(platform) && /^sdk$/i.test(task.query);
  const languageQuery = getCnSearchLanguageTerms(state.q).length > 0;
  const navigationLanguage = getCnSearchNavigationLanguage(state.q);
  const filter = ['locale = "zh-CN"', 'hidden = false', 'status = "published"'];
  // The index deduplicates equivalent sections before pagination. Every platform
  // must remain searchable here, including content absent on the default one.
  let inferredPlatformFilter: string | undefined;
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
        let exact = getCnSearchPlatformFilterValues(selected)
          .map((alias) => `platform = ${JSON.stringify(alias)}`)
          .join(' OR ');
        const categoryProducts = getCnSearchPlatformCategoryProducts(selected);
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
        if (!state.platform) inferredPlatformFilter = filter.at(-1);
      } else filter.push(`${field} = ${value}`);
    }
  }
  // Both spellings of a release ("4.7.0", "v4.7.0") use the canonical one that
  // the index stores. Guides open the headings that publish this release.
  const releaseVersion = normalizeCnReleaseVersion(task.query);
  const query = releaseVersion ?? task.query;
  const diagnostic = releaseVersion ? undefined : diagnosticQuery(query);
  const signedCodes = diagnostic?.codes.filter(isSignedDiagnosticCode) ?? [];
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
    if (releaseVersion) return '';
    if (exactProductName) return JSON.stringify(query);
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
      ...(releaseVersion
        ? [`versionMentions = ${JSON.stringify(releaseVersion)}`]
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
    ...(grouped
      ? { distinct }
      : family === 'api'
        ? { distinct: 'apiResultGroupKey' }
        : {}),
    facets: ['products', 'platform', 'version', 'docType'],
    attributesToHighlight: ['sectionTitle', 'content', 'summary'],
    highlightPreTag: '<mark>',
    highlightPostTag: '</mark>',
    attributesToCrop: ['content', 'summary'],
    cropLength: 65,
    // An exact heading has this sparse sort key; a body mention has no key.
    // The engine ranks both in one result set before distinct and pagination.
    ...(releaseVersion
      ? {
          sort: [
            `releaseHeadingRanks.${cnReleaseRankKey(releaseVersion)}:desc`,
          ],
        }
      : {}),
    ...(navigationLanguage ? { sort: ['languageEntryRank:asc'] } : {}),
  });
  const host = config.host.replace(/\/$/, '');
  const indexSearch = `${host}/indexes/${encodeURIComponent(config.indexUid)}/search`;
  async function post(
    url: string,
    body: unknown,
    optionalMemberLookup = false,
  ) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.searchOnlyKey}`,
        'Content-Type': 'application/json',
      },
      signal,
      body: JSON.stringify(body),
    });
    // Older published indexes predate the optional exact-member filter.
    if (optionalMemberLookup && response.status === 400) {
      const error = await response.clone().json();
      if (
        (error.code === 'invalid_search_filter' &&
          /Attribute `(?:apiMember|apiIdentityKeys|apiEntityKind|openapiOperation.method)` is not filterable/.test(
            error.message ?? '',
          )) ||
        (error.code === 'invalid_search_sort' &&
          error.message?.includes(
            'Attribute `apiMemberLength` is not sortable',
          ))
      )
        return undefined;
    }
    if (response.status === 400) {
      const error = await response.clone().json();
      if (
        error.code === 'invalid_search_distinct' &&
        error.message?.includes('apiResultGroupKey')
      ) {
        const fallback = withoutApiDistinct(body);
        if (fallback) return post(url, fallback, optionalMemberLookup);
      }
    }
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
  // Paginate one ordered sequence: matching declarations, then ordinary text
  // results. Exclude their group keys from the latter before engine pagination.
  async function getMemberPage(
    joined: string | undefined,
    ordinary: ReturnType<typeof makeQuery>,
  ) {
    const size = ordinary.hitsPerPage;
    const start = (state.page - 1) * size;
    const scope = [
      ...filter.filter(
        (clause) => clause !== inferredPlatformFilter || platform === 'restful',
      ),
      familyFilter('api'),
    ];
    // Both spellings denote whole published names. The joined spelling has
    // fewer inserted separators and leads when both forms exist in this scope.
    const underscored = input.toLowerCase().replace(/\s+/g, '_');
    const identityKeys = getApiQueryIdentityKeys(query);
    const endpoint = parseHttpEndpointQuery(query);
    if (endpoint) {
      // Match maintained templates, never tokenized examples or SDK prose.
      for (let page = 1; ; page++) {
        const operations: EngineResponse | undefined = await post(
          indexSearch,
          {
            ...ordinary,
            q: '',
            page,
            hitsPerPage: 1000,
            attributesToRetrieve: ['openapiOperation', distinct],
            attributesToHighlight: [],
            attributesToCrop: [],
            facets: [],
            filter: [
              ...scope,
              'apiEntityKind = "operation"',
              `openapiOperation.method = ${JSON.stringify(endpoint.method)}`,
            ].join(' AND '),
          },
          true,
        );
        if (!operations) return undefined;
        if (!valid(operations)) throw new Error('Invalid search response');
        for (const hit of operations.hits) {
          if (
            hit.openapiOperation &&
            matchesEndpointTemplate(hit.openapiOperation.path, endpoint.path)
          )
            identityKeys.push(endpointIdentity(hit.openapiOperation));
        }
        if (page >= operations.totalPages) break;
      }
    }
    const identity = `apiIdentityKeys IN ${JSON.stringify(identityKeys)}`;
    const legacyMember = joined
      ? `apiMember IN ${JSON.stringify([joined, underscored])}`
      : undefined;
    let member = `(${identity}${legacyMember ? ` OR ${legacyMember}` : ''})`;
    const exact = {
      ...ordinary,
      q: '',
      sort: [],
      filter: [...scope, member].join(' AND '),
    };
    let declarations: EngineResponse | undefined = await post(
      indexSearch,
      exact,
      true,
    );
    if (!declarations && legacyMember) {
      member = legacyMember;
      exact.filter = [...scope, member].join(' AND ');
      declarations = await post(
        indexSearch,
        { ...exact, sort: ['apiMemberLength:asc'] },
        true,
      );
    }
    if (!declarations) return undefined;
    if (!valid(declarations)) throw new Error('Invalid search response');
    if (declarations.totalHits === 0) return undefined;
    const head = declarations.hits;
    // A section's distinct identity includes its title. In grouped mode the
    // same page can also have other titles, so exclude the entire matched page.
    let exclude = `NOT (${member})`;
    if (
      grouped ||
      (ordinary.distinct === 'apiResultGroupKey' &&
        declarations.hits.every((hit) => hit.apiResultGroupKey))
    ) {
      const exclusionKey = grouped ? distinct : 'apiResultGroupKey';
      let keys = declarations.hits;
      if (keys.length !== declarations.totalHits) {
        const all: EngineResponse = await post(indexSearch, {
          ...exact,
          page: 1,
          hitsPerPage: declarations.totalHits,
          attributesToRetrieve: [exclusionKey],
          attributesToHighlight: [],
          attributesToCrop: [],
          facets: [],
        });
        if (!valid(all) || all.hits.length !== declarations.totalHits)
          throw new Error('Invalid search response');
        keys = all.hits;
      }
      exclude = `${exclusionKey} NOT IN ${JSON.stringify(keys.map((hit) => hit[exclusionKey]))}`;
    }
    const offset = Math.max(0, start - declarations.totalHits);
    const skip = offset % size;
    const first = Math.floor(offset / size) + 1;
    const pages = [first];
    if (skip + size - head.length > size) pages.push(first + 1);
    const tail: EngineResponse[] = await Promise.all(
      pages.map((page) =>
        post(indexSearch, {
          ...ordinary,
          page,
          filter: `${ordinary.filter} AND ${exclude}`,
        }),
      ),
    );
    if (!tail.every(valid)) throw new Error('Invalid search response');
    const totalHits = declarations.totalHits + tail[0].totalHits;
    const facetDistribution: SearchFacets = {};
    addFacets(facetDistribution, declarations.facetDistribution);
    addFacets(facetDistribution, tail[0].facetDistribution);
    return {
      hits: [
        ...head,
        ...tail
          .flatMap((item) => item.hits)
          .slice(skip, skip + size - head.length),
      ],
      totalHits,
      totalPages: Math.ceil(totalHits / size),
      page: state.page,
      facetDistribution,
    };
  }
  // Prefer documented definitions throughout the selected scope. If no
  // definition matches, return exact signed mentions from visible text.
  const identityQuery =
    /^[A-Za-z_$][\w$.[\]\s:-]*$/.test(query) || !!parseHttpEndpointQuery(query);
  let exactMembers =
    state.type === 'api' && identityQuery
      ? await getMemberPage(apiMember, makeQuery('api'))
      : undefined;
  let responses = exactMembers ? [exactMembers] : await retrieve('signedCodes');
  if (overview && identityQuery) {
    exactMembers = await getMemberPage(
      joinCnApiSymbolWords(input),
      makeQuery('api'),
    );
    if (exactMembers) responses[cnSearchFamilies.indexOf('api')] = exactMembers;
  }
  if (
    signedCodes.length &&
    responses.every((response) => response.totalHits === 0)
  )
    responses = await retrieve('signedLiterals');
  // If an exact guide symbol has no matches, allow ordinary mentions in the same scope.
  const docsIndex = overview
    ? cnSearchFamilies.indexOf('docs')
    : state.type === 'docs'
      ? 0
      : -1;
  if (
    identifier &&
    !exactProductName &&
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
  const joined = joinCnApiSymbolWords(query);
  if ((identifier || joined) && apiResponse && !grouped) {
    const asTyped = joinCnApiSymbolWords(state.q);
    const nameRank = (hit: EngineResponse['hits'][number]) => {
      if (!joined) return Number(hit.sectionTitle === identifier);
      const name = normalizeCnApiSymbol(hit.sectionTitle, hit.url);
      // A platform word can be part of a method name. Prefer the complete
      // input when it names a real symbol in the selected platform.
      if (name && name === asTyped) return 2;
      return Number(name === joined);
    };
    apiResponse.hits.sort((a, b) => nameRank(b) - nameRank(a));
  }
  const facetDistribution: SearchFacets = {};
  for (const item of responses)
    addFacets(facetDistribution, item.facetDistribution);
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
          ...(releaseVersion
            ? {
                sectionTitle:
                  formatVersionMatch(hit.sectionTitle, releaseVersion) ??
                  hit.sectionTitle,
              }
            : {}),
          content: cleanSearchSnippet(
            getMatchedSnippet(hit, query, signedCodes, releaseVersion),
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
    normalizeMeilisearchQuery(state.q),
    normalizedHits.map((hit) => ({
      family: getCnSearchFamily({ pageUrl: hit.url, docType: hit.docType }),
      title: hit.sectionTitle,
      url: hit.url,
      languageEntryTerms: hit.languageEntryTerms,
      languageEntryRank: hit.languageEntryRank,
    })),
    state.platform,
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

function addFacets(target: SearchFacets, distribution?: SearchFacets) {
  for (const [field, values] of Object.entries(distribution ?? {})) {
    const merged = target[field] ?? {};
    target[field] = merged;
    for (const [value, count] of Object.entries(values)) {
      merged[value] = (merged[value] ?? 0) + count;
    }
  }
}

function buildProductFilter(product: string) {
  const clauses = getCnProductAliases(product).flatMap((value) => [
    `product = ${JSON.stringify(value)}`,
    `products = ${JSON.stringify(value)}`,
  ]);
  return `(${clauses.join(' OR ')})`;
}

// Version lookup is filter-only, so the engine does not format text matches.
function formatVersionMatch(text: string, version: string, crop = false) {
  for (const match of matchCnVersionMentions(text)) {
    if (match[1].toLowerCase() !== version) continue;
    const end = match.index + match[0].length;
    const from = crop ? Math.max(0, match.index - 32) : 0;
    const to = crop ? Math.min(text.length, end + 175) : text.length;
    return `${from ? '…' : ''}${text.slice(from, match.index)}<mark>${match[0]}</mark>${text.slice(end, to)}${to < text.length ? '…' : ''}`;
  }
}
function getMatchedSnippet(
  hit: EngineResponse['hits'][number],
  query: string,
  signedCodes: readonly string[],
  releaseVersion?: string,
) {
  if (releaseVersion) {
    const text = getCnVersionText(
      hit.content.startsWith(hit.sectionTitle)
        ? hit.content
        : `${hit.sectionTitle}\n\n${hit.content}`,
    );
    const excerpt = formatVersionMatch(text, releaseVersion, true);
    if (excerpt) return excerpt;
  }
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
  // A complete member name already matches the first line. Keep its definition
  // beside it instead of jumping to a later token in the same name.
  if (
    normalizeCnApiSymbol(query) &&
    hit.sectionTitle.toLowerCase() === literal &&
    hit.content.startsWith(hit.sectionTitle + '\n')
  ) {
    return (
      '<mark>' +
      hit.sectionTitle +
      '</mark> ' +
      cleanSearchSnippet(hit.content.slice(hit.sectionTitle.length)).slice(
        0,
        200,
      )
    );
  }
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
