import { readCnDocsMetaScopes } from './cn-docs-meta-scopes.server.mjs';
import {
  type CnSdkNestedPublication,
  listCnSdkNestedPublications,
} from './cn-sdk-publication';

// vite.config.ts injects the result into Chinese bundles.
export function readCnSdkNestedPublications(
  contentRoot?: string,
): CnSdkNestedPublication[] {
  return listCnSdkNestedPublications(
    readCnDocsMetaScopes('api-reference', contentRoot),
  );
}
