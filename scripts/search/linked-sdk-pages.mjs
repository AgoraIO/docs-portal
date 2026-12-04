import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import {
  isPublicCnSearchUrl,
  toCnPublicSearchUrl,
} from '../../src/lib/search/cn-search-urls.mjs';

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
