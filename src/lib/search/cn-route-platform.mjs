import { readCnDocsMetaScopes } from './cn-docs-meta-scopes.server.mjs';
import { createCnSearchPlatformPolicy } from './cn-search-platform-scopes.mjs';

// The search export and its audit read the tags from the maintained Chinese
// meta.json files (see cn-search-platform-scopes.mjs), once per process. The
// route manifest and the callers keep their existing shape.
/** @type {ReturnType<typeof createCnSearchPlatformPolicy> | undefined} */
let maintained;
/** @param {string} path */
function resolve(path) {
  maintained ??= createCnSearchPlatformPolicy(readCnDocsMetaScopes());
  return maintained(path);
}

/**
 * Search facets of an SDK reference page that has no platform route.
 * @param {string} path
 * @returns {string[] | undefined}
 */
export function getCnSearchSdkPlatforms(path) {
  return resolve(path).searchPlatforms;
}

/**
 * Search facet of a published platform route. HTML panel IDs keep the route
 * value.
 * @template {string} T
 * @param {string} path
 * @param {T} platform
 * @returns {T | string}
 */
export function getCnSearchRoutePlatform(path, platform) {
  return resolve(path).searchPlatformAliases?.[platform] ?? platform;
}
