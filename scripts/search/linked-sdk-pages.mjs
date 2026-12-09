import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import { readCnDocsMetaScopes } from '../../src/lib/search/cn-docs-meta-scopes.server.mjs';
import {
  getCnSearchPathProduct,
  isExcludedCnProduct,
} from '../../src/lib/search/cn-product-policy.mjs';
import { readCnMaintainedMetaScopes } from '../../src/lib/search/cn-route-platform.mjs';
import { createCnSearchPlatformPolicy } from '../../src/lib/search/cn-search-platform-scopes.mjs';
import {
  isPublicCnSearchUrl,
  toCnContentSearchUrl,
  toCnPublicSearchUrl,
} from '../../src/lib/search/cn-search-urls.mjs';

/** Search facets that mean a REST API (see platforms/registry.ts). */
export const CN_REST_SEARCH_PLATFORMS = ['restful', 'restful-api'];

/** @param {unknown[] | undefined} pages @returns {string[]} */
const metaEntries = (pages) =>
  (pages ?? []).flatMap((entry) =>
    typeof entry === 'string'
      ? [entry]
      : entry && typeof entry === 'object' && 'pages' in entry
        ? metaEntries(/** @type {{ pages?: unknown[] }} */ (entry).pages)
        : [],
  );

// A handwritten REST reference page is published by its search platform, the
// metadata that also tags its records: the deepest navScope.searchPlatforms of
// its directory, else the REST platform segment of its route (`/restful/`).
// Sidebar links never make a page REST. `!name` entries stay excluded. The
// OpenAPI tree (`api-ref`) is published through navigation only.
/**
 * @param {import('../../src/lib/search/cn-docs-meta-scopes.server.mjs').CnDocsMetaScope[]} metas
 * @returns {(path: string) => boolean}
 */
export function createCnRestReferenceScope(metas) {
  const platformsOf = createCnSearchPlatformPolicy(metas);
  const hidden = metas.flatMap(({ scopeUrl, pages }) =>
    metaEntries(pages)
      .filter((entry) => entry.startsWith('!'))
      .map((entry) => `${scopeUrl}/${entry.slice(1)}`),
  );
  return (value) => {
    const pathname = toCnContentSearchUrl(value.split(/[?#]/, 1)[0]).replace(
      /\/$/,
      '',
    );
    const platforms =
      platformsOf(pathname).searchPlatforms ?? pathname.split('/');
    return (
      pathname.startsWith('/zh-CN/api-reference/') &&
      !pathname.startsWith('/zh-CN/api-reference/api-ref/') &&
      platforms.some((platform) => CN_REST_SEARCH_PLATFORMS.includes(platform)) &&
      !hidden.some(
        (entry) => pathname === entry || pathname.startsWith(`${entry}/`),
      )
    );
  };
}

/** @param {string} [contentRoot] Defaults to the maintained content. */
export function readCnRestReferenceScope(contentRoot) {
  return createCnRestReferenceScope(
    contentRoot
      ? readCnDocsMetaScopes('', contentRoot)
      : readCnMaintainedMetaScopes(),
  );
}

/**
 * Public URLs of published, searchable handwritten REST reference routes.
 * Callers pass routes that are already in the sitemap.
 * @param {Array<{ url: string, canonicalPath: string, platform?: string, searchableSdkPage?: boolean }>} routes
 * @param {(path: string) => boolean} [isRestReference]
 */
export function findCnRestReferencePages(
  routes,
  isRestReference = readCnRestReferenceScope(),
) {
  const pages = new Set();
  for (const route of routes) {
    const url = toCnPublicSearchUrl(route.url);
    // Platform variants of guides keep their navigation-based publication.
    if (!route.searchableSdkPage || route.platform || !isPublicCnSearchUrl(url))
      continue;
    if (!isRestReference(route.canonicalPath)) continue;
    if (isExcludedCnProduct(getCnSearchPathProduct(route.canonicalPath)))
      continue;
    pages.add(url);
  }
  return pages;
}

// The sidebar contains chapter entries. A published SDK chapter can link to
// types and enum definitions that only appear inside its rendered body.
const catalogPath =
  /\/(?:classes|annotated|hierarchy|globals|namespaces|modules|overview)$/;

export async function findLinkedSdkPages(htmlRoot, routes, navigationUrls) {
  const candidates = new Map();
  const byCanonical = new Map();
  const definitions = new Map();
  for (const route of routes) {
    const url = toCnPublicSearchUrl(route.url);
    if (!route.searchableSdkPage || !isPublicCnSearchUrl(url)) continue;
    const canonical = toCnPublicSearchUrl(route.canonicalPath);
    candidates.set(url, route);
    const variants = byCanonical.get(canonical) ?? [];
    variants.push(url);
    byCanonical.set(canonical, variants);
    const definition = url.match(
      /^(.*)\/(?:classes|interfaces|protocols|constants|enums|blocks)\/([^/]+)$/,
    );
    if (route.version && definition) {
      const key = `${definition[1]}/${definition[2].replaceAll('-', '').toLowerCase()}`;
      definitions.set(key, definitions.has(key) ? null : url);
    }
  }
  const queue = new Set();
  for (const url of navigationUrls) {
    for (const variant of byCanonical.get(url) ?? []) queue.add(variant);
    if (candidates.has(url)) queue.add(url);
  }
  const discovered = new Set();
  // Doxygen, TypeDoc and AppleDoc publish type directories outside the curated
  // sidebar. Only use directories from the selected SDK publication.
  for (const [url, route] of candidates) {
    if (!route.version || queue.has(url)) continue;
    if (catalogPath.test(url)) {
      queue.add(url);
      discovered.add(url);
    }
  }
  for (const url of queue) {
    const route = candidates.get(url);
    const file = path.resolve(htmlRoot, `.${route.url}/index.html`);
    if (!file.startsWith(path.resolve(htmlRoot) + path.sep))
      throw new Error('Invalid published HTML path');
    const $ = load(await readFile(file, 'utf8'));
    const body = $('[data-static-docs-body]');
    // API signatures contain real type links inside highlighted code.
    body.find('[hidden][data-platform-panel],template').remove();
    const hrefs = body
      .find('a[href]')
      .add($('[data-sidebar="menu-item"] a[href]'))
      .map((_, el) => $(el).attr('href'))
      .get();
    // AppleDoc can list a public symbol as plain text. Accept a unique
    // definition in the same SDK when its URL matches the whole identifier.
    if (route.version && catalogPath.test(url)) {
      for (const item of body.find('li').toArray()) {
        const name = $(item).text().trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) continue;
        const target = definitions.get(
          `${path.posix.dirname(url)}/${name.toLowerCase()}`,
        );
        if (target) hrefs.push(target);
      }
    }
    for (const href of hrefs) {
      if (!href || href.startsWith('#')) continue;
      const target = URL.parse(href, `https://docs.shengwang.cn${url}`);
      if (target?.origin !== 'https://docs.shengwang.cn') continue;
      const pathname = toCnPublicSearchUrl(target.pathname).replace(/\/$/, '');
      const linked = candidates.get(pathname);
      if (!linked || queue.has(pathname)) continue;
      // A concrete platform link only admits that route. A shared page exposes
      // its published variants through the platform switcher.
      for (const dest of byCanonical.get(pathname) ?? [pathname]) {
        queue.add(dest);
        discovered.add(dest);
      }
    }
  }
  return discovered;
}
