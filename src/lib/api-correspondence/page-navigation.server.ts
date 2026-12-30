import generated from '../../generated/api-page-navigation.json';
import { resolveZhCnApiReferenceEntry } from '../api-reference-breadcrumb';
import { resolveCnSdkPublication } from '../search/cn-sdk-publication.server';
import {
  type ApiPageMetadata,
  type ApiPageNavigationIndex,
  resolveApiPageNavigation,
} from './page-navigation';

/** Bundled index and compiled exports; deployment requests never read sources. */
export function getApiPageNavigation(
  url: string,
  sourcePath: string,
  metadata: unknown,
) {
  if (!metadata || typeof metadata !== 'object' || !('fingerprint' in metadata))
    return undefined;
  return resolveApiPageNavigation(
    generated as ApiPageNavigationIndex,
    url,
    sourcePath,
    metadata as ApiPageMetadata,
    resolveZhCnApiReferenceEntry(url)?.productId,
    resolveCnSdkPublication,
  );
}
