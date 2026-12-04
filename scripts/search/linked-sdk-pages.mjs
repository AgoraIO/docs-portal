import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import {
  isPublicCnSearchUrl,
  toCnPublicSearchUrl,
} from '../../src/lib/search/cn-search-urls.mjs';

// The sidebar contains chapter entries. A published SDK chapter can link to
// types and enum definitions that only appear inside its rendered body.
export async function findLinkedSdkPages(htmlRoot, routes, navigationUrls) {
  const candidates = new Map();
  const byCanonical = new Map();
  for (const route of routes) {
    const url = toCnPublicSearchUrl(route.url);
    if (!route.searchableSdkPage || !isPublicCnSearchUrl(url)) continue;
    const canonical = toCnPublicSearchUrl(route.canonicalPath);
    candidates.set(url, route);
    const variants = byCanonical.get(canonical) ?? [];
    variants.push(url);
    byCanonical.set(canonical, variants);
  }
  const queue = new Set();
  for (const url of navigationUrls) {
    for (const variant of byCanonical.get(url) ?? []) queue.add(variant);
    if (candidates.has(url)) queue.add(url);
  }
  const discovered = new Set();
  for (const url of queue) {
    const route = candidates.get(url);
    const scope = url.match(/^\/api-reference\/[^/]+\/[^/]+/)?.[0];
    if (!scope) continue;
    const file = path.resolve(htmlRoot, `.${route.url}/index.html`);
    if (!file.startsWith(path.resolve(htmlRoot) + path.sep))
      throw new Error('Invalid published HTML path');
    const $ = load(await readFile(file, 'utf8'));
    const body = $('[data-static-docs-body]');
    body.find('[hidden][data-platform-panel],pre,template').remove();
    for (const element of body.find('a[href]').toArray()) {
      const href = $(element).attr('href');
      if (!href || href.startsWith('#')) continue;
      const target = URL.parse(href, `https://docs.shengwang.cn${url}`);
      if (target?.origin !== 'https://docs.shengwang.cn') continue;
      const pathname = toCnPublicSearchUrl(target.pathname).replace(/\/$/, '');
      if (!pathname.startsWith(`${scope}/`)) continue;
      const linked = candidates.get(pathname);
      if (!linked || queue.has(pathname)) continue;
      const canonical = toCnPublicSearchUrl(linked.canonicalPath);
      discovered.add(canonical);
      for (const variant of byCanonical.get(canonical)) queue.add(variant);
    }
  }
  return discovered;
}
