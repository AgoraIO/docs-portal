import type { OpenApiSchemaPathItem } from './schema-view';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function encodeOpenApiSchemaPath(path: OpenApiSchemaPathItem[]) {
  return encodeURIComponent(JSON.stringify(path));
}

export function decodeOpenApiSchemaPathItems(encodedPath: string) {
  try {
    const decoded = JSON.parse(decodeURIComponent(encodedPath));
    if (Array.isArray(decoded)) {
      const path = decoded.map(parseOpenApiSchemaPathItem);
      if (path.length > 0) return path;
    }
  } catch {
    // Fall through to the previous JSON-per-item and legacy formats.
  }

  try {
    const encodedItems = encodedPath.match(/[^|]+/g) ?? [];
    const path = encodedItems.map((item) =>
      parseOpenApiSchemaPathItem(JSON.parse(decodeURIComponent(item))),
    );
    if (path.length > 0) return path;
  } catch {
    // Fall back to the pre-JSON path format below.
  }

  return decodeLegacyOpenApiSchemaPathItems(encodedPath);
}

function parseOpenApiSchemaPathItem(decoded: unknown) {
  if (
    !isRecord(decoded) ||
    typeof decoded.name !== 'string' ||
    typeof decoded.$ref !== 'string' ||
    (decoded.tabValues !== undefined &&
      (!Array.isArray(decoded.tabValues) ||
        !decoded.tabValues.every((value) => typeof value === 'string')))
  ) {
    throw new Error('Invalid schema path item');
  }
  return {
    $ref: decoded.$ref,
    name: decoded.name,
    ...(decoded.tabValues ? { tabValues: decoded.tabValues } : {}),
  };
}

function decodeLegacyOpenApiSchemaPathItems(encodedPath: string) {
  return encodedPath.split('|').map((encoded) => {
    const [name, $ref, ...tabValues] = encoded.split('\0');
    return { $ref, name, tabValues };
  });
}
