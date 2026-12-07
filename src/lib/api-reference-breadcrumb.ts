import {
  type ApiReferenceContext,
  apiReferenceBreadcrumb,
  resolveApiReferenceContext,
} from './api-reference-context.zh-cn';
import type { DocsBreadcrumbItem } from './docs-tree';

export function resolveZhCnApiReferenceBreadcrumb({
  activePath,
  title,
  context,
}: {
  activePath: string;
  title: string;
  context?: ApiReferenceContext;
}): DocsBreadcrumbItem[] | null {
  const owner = context ?? resolveApiReferenceContext(activePath);
  return owner ? apiReferenceBreadcrumb(owner, title) : null;
}
export { resolveApiCatalog as resolveZhCnApiReferenceEntry } from './api-reference-context.zh-cn';
