/** A REST operation that an OpenAPI page defines, read from its source. */
export type SearchOpenApiOperation = {
  /** Upper-case HTTP method, for example `POST`. */
  method: string;
  /** Path template as published, for example `/v1/apps/{appid}/agents`. */
  path: string;
  /** Present only when the source operation declares one. */
  operationId?: string;
};

/** A schema-defined field with a verified anchor on the rendered page. */
export type SearchOpenApiField = {
  /** Parameter name, or dotted request/response body path. */
  path: string;
  /** Unique element ID on the page, without `#`. */
  anchor: string;
  description?: string;
};

export type SearchSection = {
  id: string;
  url: string;
  canonicalUrl?: string;
  pageTitle: string;
  sectionTitle: string;
  content: string;
  /** Explanatory prose for previews; full content remains searchable. */
  summary?: string;
  headingPath: string[];
  locale: string;
  product?: string;
  /** 多产品文档的完整筛选标签；product 保留主产品用于兼容展示。 */
  products?: string[];
  tab?: string;
  platform?: string[];
  availablePlatforms?: string[];
  defaultPlatform?: string;
  isDefaultPlatform?: boolean;
  version?: string;
  docType: 'docs' | 'openapi';
  audience: ('developer' | 'customer-support')[];
  status: 'published' | 'deprecated' | 'internal';
  hidden: boolean;
  aliases?: string[];
  /** Authored alternate titles of a guide page. Only its page entry has them. */
  searchAliases?: string[];
  /** Operations of an OpenAPI page record. Other records do not have them. */
  openApiOperations?: SearchOpenApiOperation[];
  /**
   * Fields of an OpenAPI page record, ordered parameters, request body, then
   * responses. A path repeats when the request and a response both define it.
   */
  openApiFields?: SearchOpenApiField[];
};

// Platform copies are equivalent only when their document, hierarchy, content,
// and publication metadata agree. A shared fragment alone is not an identity.
export function getSearchSectionIdentity(
  record: Pick<
    SearchSection,
    | 'url'
    | 'canonicalUrl'
    | 'pageTitle'
    | 'sectionTitle'
    | 'headingPath'
    | 'content'
    | 'locale'
    | 'product'
    | 'products'
    | 'version'
    | 'docType'
  >,
) {
  return JSON.stringify([
    record.canonicalUrl ?? record.url.split('#')[0],
    record.pageTitle,
    record.sectionTitle,
    record.headingPath,
    record.content,
    record.locale,
    record.product,
    [...(record.products ?? [])].sort(),
    record.version,
    record.docType,
  ]);
}

const supportedAudiences = new Set<SearchSection['audience'][number]>([
  'developer',
  'customer-support',
]);

export function assertValidSearchSection(record: SearchSection): void {
  if (!record.id.trim()) {
    throw new Error('section ID must not be empty');
  }

  if (
    record.headingPath.length > 1 &&
    (!record.url.includes('#') || record.url.endsWith('#'))
  ) {
    throw new Error('section URL must include an anchor');
  }

  if (!record.pageTitle.trim() || !record.sectionTitle.trim()) {
    throw new Error('section titles must not be empty');
  }

  if (!record.content.trim()) {
    throw new Error('section content must not be empty');
  }

  if (record.hidden) {
    throw new Error('hidden records cannot enter the public KB');
  }

  if (!['published', 'deprecated', 'internal'].includes(record.status)) {
    throw new Error('status must be published, deprecated, or internal');
  }

  if (
    record.audience.length === 0 ||
    record.audience.some((audience) => !supportedAudiences.has(audience))
  ) {
    throw new Error('audience must contain a supported value');
  }

  if (record.headingPath.length === 0) {
    throw new Error('heading path must not be empty');
  }

  assertValidOpenApiMetadata(record);
}

function assertValidOpenApiMetadata(record: SearchSection) {
  const { openApiOperations: operations, openApiFields: fields } = record;
  if (!operations && !fields) return;
  if (record.docType !== 'openapi' || record.url.includes('#')) {
    throw new Error('OpenAPI metadata belongs to an OpenAPI page record');
  }
  for (const operation of operations ?? []) {
    if (
      !/^[A-Z]+$/.test(operation.method) ||
      !operation.path.startsWith('/') ||
      (operation.operationId !== undefined && !operation.operationId.trim())
    ) {
      throw new Error(
        'OpenAPI operation needs a method, a path and a non-empty operationId when present',
      );
    }
  }
  const anchors = new Set<string>();
  for (const field of fields ?? []) {
    if (
      !field.path.trim() ||
      !field.anchor.trim() ||
      /[#\s]/.test(field.anchor)
    ) {
      throw new Error('OpenAPI field needs a path and a bare anchor');
    }
    if (anchors.has(field.anchor)) {
      throw new Error(`OpenAPI field anchor is not unique: ${field.anchor}`);
    }
    anchors.add(field.anchor);
  }
}
