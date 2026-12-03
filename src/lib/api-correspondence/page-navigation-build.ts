import { createHash } from 'node:crypto';
import {
  API_PAGE_NAVIGATION_SCHEMA,
  type ApiPageNavigationIndex,
  type PublishedApiPage,
} from './page-navigation';

export function buildApiPageNavigation(
  pages: PublishedApiPage[],
): ApiPageNavigationIndex {
  const records: ApiPageNavigationIndex['pages'] = {};
  const overviews: ApiPageNavigationIndex['overviews'] = {};
  for (const page of [...pages].sort((a, b) => a.url.localeCompare(b.url))) {
    if (
      !page.url.startsWith('/zh-CN/api-reference/') ||
      /[?#]/.test(page.url) ||
      !page.catalogHref.startsWith('/zh-CN/api-reference/') ||
      /[?#]/.test(page.catalogHref) ||
      !page.routeKey ||
      !/^[a-f0-9]{64}$/.test(page.fingerprint)
    )
      throw new Error(`Invalid API page navigation record: ${page.url}`);
    if (records[page.url])
      throw new Error(`Duplicate API page URL: ${page.url}`);
    if (
      page.catalogHref in overviews &&
      overviews[page.catalogHref].version !== page.version
    )
      throw new Error(`Mixed current SDK versions: ${page.catalogHref}`);
    records[page.url] = page;
    overviews[page.catalogHref] = page.version ? { version: page.version } : {};
  }
  const contentRevision = createHash('sha256')
    .update(
      JSON.stringify({
        schema: API_PAGE_NAVIGATION_SCHEMA,
        pages: records,
        overviews,
      }),
    )
    .digest('hex');
  return {
    schemaVersion: API_PAGE_NAVIGATION_SCHEMA,
    contentRevision,
    pages: records,
    overviews,
  };
}
