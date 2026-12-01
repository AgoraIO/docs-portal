import type { DocsSidebarNode } from './docs-tree';

export const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
  'TRACE',
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export function parseHttpMethod(value: unknown): HttpMethod | undefined {
  return typeof value === 'string' && HTTP_METHODS.includes(value as HttpMethod)
    ? (value as HttpMethod)
    : undefined;
}

export function parseHttpMethods(
  value: unknown,
): Record<string, HttpMethod> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return undefined;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, value]) => {
      const method = parseHttpMethod(value);
      return key && method ? [[key, method]] : [];
    }),
  );
}

// Authoring checks retain file/key diagnostics; runtime metadata is optional.
export function validateHttpMethodMetadata(
  value: Record<string, unknown>,
  file: string,
): string[] {
  const errors: string[] = [];
  if (value.httpMethod !== undefined && !parseHttpMethod(value.httpMethod))
    errors.push(`${file}: httpMethod must be an uppercase HTTP method`);
  if (value.httpMethods !== undefined) {
    if (
      !value.httpMethods ||
      typeof value.httpMethods !== 'object' ||
      Array.isArray(value.httpMethods)
    )
      errors.push(
        `${file}: httpMethods must map heading fragments to HTTP methods`,
      );
    else
      for (const [key, method] of Object.entries(value.httpMethods))
        if (!key || !parseHttpMethod(method))
          errors.push(
            `${file}: httpMethods.${key} must be an uppercase HTTP method`,
          );
  }
  return errors;
}

export type DocsHttpMethodMetadata = {
  httpMethod?: HttpMethod;
  httpMethods?: Record<string, HttpMethod>;
};

// Keep authored articles intact. Only a single-operation page has a sidebar
// method; multi-operation methods belong to request bars in its body.
export function withDocsHttpMethods(
  nodes: DocsSidebarNode[],
  pages: { url: string; data: DocsHttpMethodMetadata }[],
  platformArticle?: { url: string; href: string },
): DocsSidebarNode[] {
  const metadata = new Map(pages.map((page) => [page.url, page.data]));
  function visit(node: DocsSidebarNode): DocsSidebarNode {
    if (node.type === 'section')
      return { ...node, children: node.children.map(visit) };
    if (node.method || node.external) return node;
    if (node.url === platformArticle?.url)
      node = { ...node, href: platformArticle.href };
    const data = metadata.get(node.url);
    return data?.httpMethod && !Object.keys(data.httpMethods ?? {}).length
      ? { ...node, method: data.httpMethod, methodSource: 'authored' }
      : node;
  }
  return nodes.map(visit);
}
