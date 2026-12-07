import { resolveApiReferenceContext } from './api-reference-context.zh-cn';

export function resolveZhCnApiReferenceProductDocsHref(
  activePath: string,
): string | undefined {
  return resolveApiReferenceContext(activePath)?.productDocsHref;
}
