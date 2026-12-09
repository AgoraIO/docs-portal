import {
  buildOpenApiResponseSchemaAnchorId,
  buildUniqueOpenApiAnchorIds,
  getOpenApiResponseStatusAnchorSegment,
} from './anchors';
import { resolveLocalOpenApiReference } from './schema-tree';

export type OpenApiResponseHeaderView = {
  description?: string;
  deprecated?: boolean;
  name: string;
  schema?: unknown;
  source: Record<string, unknown>;
};

export type OpenApiResponseMediaView = {
  mediaType: string;
  schema?: unknown;
  source: Record<string, unknown>;
};

export type OpenApiResponseView = {
  description?: string;
  hasContent: boolean;
  headers: OpenApiResponseHeaderView[];
  mediaTypes: OpenApiResponseMediaView[];
  source: Record<string, unknown>;
  statusCode: string;
};

/** Resolve published destinations before falling back to legacy schema aliases. */
export function findOpenApiResponseHashTarget(
  responses: OpenApiResponseView[],
  hash: string,
):
  | { response: OpenApiResponseView; media?: OpenApiResponseMediaView }
  | undefined {
  const statuses = responses.map((response) => response.statusCode);
  const schemas = responses.flatMap((response) =>
    response.mediaTypes.map((media) => ({
      response,
      media,
      root: buildOpenApiResponseSchemaAnchorId(
        response.statusCode,
        media.mediaType,
        response.mediaTypes.map((item) => item.mediaType),
        statuses,
      ),
    })),
  );
  const schema =
    schemas.find((item) => hash === item.root) ??
    schemas
      .filter((item) => hash.startsWith(`${item.root}-field-`))
      .sort((a, b) => b.root.length - a.root.length)[0];
  if (schema) return { response: schema.response, media: schema.media };
  for (const response of responses) {
    const headers = buildUniqueOpenApiAnchorIds(
      `response-headers-${getOpenApiResponseStatusAnchorSegment(response.statusCode, statuses)}`,
      response.headers.map((header) => header.name),
    );
    if (headers.includes(hash)) return { response };
  }
  const legacy = responses
    .flatMap((response) => {
      const status = getOpenApiResponseStatusAnchorSegment(
        response.statusCode,
        statuses,
      );
      return [`responses-${status}-`, `response-headers-${status}-`]
        .filter((prefix) => hash.startsWith(prefix))
        .map((prefix) => ({ response, length: prefix.length }));
    })
    .sort((a, b) => b.length - a.length)[0];
  return legacy ? { response: legacy.response } : undefined;
}

export function buildOpenApiResponseViews(
  responses: unknown,
  document: unknown,
): OpenApiResponseView[] {
  if (!isRecord(responses)) {
    return [];
  }

  return Object.entries(responses).map(([statusCode, rawResponse]) => {
    const rawRecord = isRecord(rawResponse) ? rawResponse : undefined;
    const resolvedResponse = resolveLocalOpenApiReference(
      document,
      rawResponse,
    );
    const response = isRecord(resolvedResponse)
      ? resolvedResponse
      : resolvedResponse === undefined
        ? (rawRecord ?? {})
        : {};

    // biome-ignore lint/suspicious/noPrototypeBuiltins: Support the project's target runtime.
    const hasContent = Object.prototype.hasOwnProperty.call(
      response,
      'content',
    );
    const content = isRecord(response.content) ? response.content : {};

    return {
      ...(typeof response.description === 'string'
        ? { description: response.description }
        : {}),
      hasContent,
      headers: buildHeaders(response.headers, document),
      mediaTypes: buildMediaTypes(content),
      source: response,
      statusCode,
    };
  });
}

export function getDefaultOpenApiResponseStatus(
  views: OpenApiResponseView[],
): string {
  return (
    views.find((view) => /^(?:2[0-9]{2}|2xx)$/i.test(view.statusCode))
      ?.statusCode ??
    views[0]?.statusCode ??
    ''
  );
}

export function getOpenApiResponseStatusLabel(
  statusCode: string,
  statusCodes: readonly string[],
  locale?: string,
): string {
  if (statusCode !== 'default') return statusCode;

  const explicitCodes = statusCodes.filter((code) => code !== 'default');
  const isChinese = locale === 'zh-CN';
  // A default response covers statuses not explicitly declared by this operation.
  // It only means "non-200" when 200 is the sole explicit response.
  if (
    explicitCodes.length === 1 &&
    /^(?:[1-5][0-9]{2}|[1-5]XX)$/i.test(explicitCodes[0])
  ) {
    return isChinese ? `非 ${explicitCodes[0]}` : `Non-${explicitCodes[0]}`;
  }
  if (explicitCodes.length === 0) {
    return isChinese ? '默认响应' : 'Default response';
  }
  return isChinese ? '其他响应' : 'Other responses';
}

export function getDefaultOpenApiMediaType(view: OpenApiResponseView): string {
  return (
    view.mediaTypes.find((media) => media.mediaType === 'application/json')
      ?.mediaType ??
    view.mediaTypes[0]?.mediaType ??
    ''
  );
}

function buildHeaders(
  headers: unknown,
  document: unknown,
): OpenApiResponseHeaderView[] {
  if (!isRecord(headers)) {
    return [];
  }

  return Object.entries(headers).flatMap(([name, rawHeader]) => {
    const rawRecord = isRecord(rawHeader) ? rawHeader : undefined;
    if (!rawRecord) {
      return [];
    }
    const resolvedHeader = resolveLocalOpenApiReference(document, rawHeader);
    if (!isRecord(resolvedHeader) && resolvedHeader !== undefined) {
      return [];
    }
    const header = isRecord(resolvedHeader)
      ? resolvedHeader
      : (rawRecord ?? {});

    return [
      {
        ...(typeof header.description === 'string'
          ? { description: header.description }
          : {}),
        ...(header.deprecated === true ? { deprecated: true } : {}),
        name,
        // biome-ignore lint/suspicious/noPrototypeBuiltins: Support the project's target runtime.
        ...(Object.prototype.hasOwnProperty.call(header, 'schema')
          ? { schema: header.schema }
          : {}),
        source: header,
      },
    ];
  });
}

function buildMediaTypes(
  content: Record<string, unknown>,
): OpenApiResponseMediaView[] {
  return Object.entries(content).map(([mediaType, rawMedia]) => {
    const source = isRecord(rawMedia) ? rawMedia : {};
    return {
      mediaType,
      // biome-ignore lint/suspicious/noPrototypeBuiltins: Support the project's target runtime.
      ...(Object.prototype.hasOwnProperty.call(source, 'schema')
        ? { schema: source.schema }
        : {}),
      source,
    };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
