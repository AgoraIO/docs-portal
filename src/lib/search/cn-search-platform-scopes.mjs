import { toCnContentSearchUrl } from './cn-search-urls.mjs';

/**
 * @typedef {{
 *   scopeUrl: string,
 *   searchPlatforms?: string[],
 *   navScope?: import('../docs-meta-schema').DocsNavScope,
 * }} CnSearchPlatformScope
 * @typedef {{
 *   searchPlatforms?: string[],
 *   searchPlatformAliases?: Record<string, string>,
 * }} CnSearchScopePlatforms
 */

// The maintainers of a publication state which search platforms it serves in
// its meta.json. searchPlatforms works independently of navigation.
// navScope.searchPlatforms on an existing SDK navigation scope (or on
// one of its versionOverrides) names the facets of every page below it.
// navScope.searchPlatformOverrides names the facets of one page, by its path
// relative to that directory, where a page applies more widely than its SDK.
// navScope.searchPlatformAliases names the facet of a published platform route
// whose segment means something else in search (RTM publishes its client C++
// guides under /cpp). The deepest tagged directory wins. Nothing is inferred
// from directory names.
/**
 * @param {CnSearchPlatformScope[]} scopes
 * @param {(facet: string) => boolean} [isFacet] Rejects unknown facets.
 * @returns {(path: string) => CnSearchScopePlatforms}
 */
export function createCnSearchPlatformPolicy(scopes, isFacet = () => true) {
  /** @param {string} scopeUrl @param {string[]} facets */
  const checked = (scopeUrl, facets) => {
    for (const facet of facets)
      if (!isFacet(facet))
        throw new Error(`Unknown search platform "${facet}" in ${scopeUrl}`);
    return facets;
  };
  /** @template {{ scopeUrl: string }} T @param {T[]} entries */
  const deepestFirst = (entries) =>
    entries.sort((a, b) => b.scopeUrl.length - a.scopeUrl.length);
  const platforms = deepestFirst(
    scopes.flatMap(
      ({ scopeUrl, navScope, searchPlatforms = navScope?.searchPlatforms }) => [
        ...(searchPlatforms
          ? [{ scopeUrl, platforms: checked(scopeUrl, searchPlatforms) }]
          : []),
        ...(navScope?.versionOverrides ?? []).flatMap((override) =>
          override.searchPlatforms
            ? [
                {
                  scopeUrl: `${scopeUrl}/${override.path}`,
                  platforms: checked(scopeUrl, override.searchPlatforms),
                },
              ]
            : [],
        ),
      ],
    ),
  );
  const pages = new Map(
    scopes.flatMap(({ scopeUrl, navScope }) =>
      (navScope?.searchPlatformOverrides ?? []).map((override) => [
        `${scopeUrl}/${override.path}`,
        checked(scopeUrl, override.searchPlatforms),
      ]),
    ),
  );
  const aliases = deepestFirst(
    scopes.flatMap(({ scopeUrl, navScope }) => {
      const map = navScope?.searchPlatformAliases;
      if (!map) return [];
      checked(scopeUrl, Object.values(map));
      return [{ scopeUrl, aliases: map }];
    }),
  );
  return (path) => {
    const pathname = toCnContentSearchUrl(path.split(/[?#]/, 1)[0]).replace(
      /\/$/,
      '',
    );
    /** @param {{ scopeUrl: string }} entry */
    const inScope = ({ scopeUrl }) =>
      pathname === scopeUrl || pathname.startsWith(`${scopeUrl}/`);
    const searchPlatforms =
      pages.get(pathname) ?? platforms.find(inScope)?.platforms;
    const searchPlatformAliases = aliases.find(inScope)?.aliases;
    return {
      ...(searchPlatforms ? { searchPlatforms } : {}),
      ...(searchPlatformAliases ? { searchPlatformAliases } : {}),
    };
  };
}
