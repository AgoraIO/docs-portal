import generated from '../../generated/api-correspondence-manifest.json';
import { resolveCurrentRtcApiScope } from './scopes.server';
import type { ApiManifest, ApiPageContext, CompiledApiPage } from './types';
import { API_CORRESPONDENCE_SCHEMA } from './types';

/** Bundled metadata only: deployment requests never read the source checkout. */
export function getApiPageContext(
  url: string,
  metadata: unknown,
  sourcePath?: string,
): ApiPageContext | undefined {
  const manifest = generated as ApiManifest;
  const page = resolveCurrentRtcApiScope(url);
  if (
    !page ||
    !manifest.contentRevision ||
    !manifest.scopes.some(
      (scope) => scope.id === page.scope && scope.version === page.version,
    ) ||
    !metadata ||
    typeof metadata !== 'object'
  )
    return undefined;
  const compiled = metadata as CompiledApiPage;
  if (
    compiled.schemaVersion !== API_CORRESPONDENCE_SCHEMA ||
    !Array.isArray(compiled.members) ||
    !Array.isArray(compiled.headings)
  )
    return undefined;
  return {
    schemaVersion: API_CORRESPONDENCE_SCHEMA,
    ...(sourcePath ? { sourcePath } : {}),
    ...(manifest.reviewedSourcePages
      ? { hasReviewedAlternatives: manifest.reviewedSourcePages.includes(url) }
      : {}),
    contentRevision: manifest.contentRevision,
    partitionUrl: manifest.partitionUrl,
    url,
    scope: page.scope,
    version: page.version,
    fingerprint: compiled.fingerprint,
    members: compiled.members.map(({ anchor, name, kind, headingIndex }) => ({
      anchor,
      name,
      kind,
      headingIndex,
    })),
    headings: compiled.headings,
    ...(compiled.singleMember ? { singleMember: compiled.singleMember } : {}),
    scopes: manifest.scopes,
  };
}
