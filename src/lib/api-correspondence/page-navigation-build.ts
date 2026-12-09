import { createHash } from 'node:crypto';
import {
  API_PAGE_NAVIGATION_SCHEMA,
  type ApiDocumentGroup,
  type ApiPageNavigationIndex,
  type PublishedApiPage,
} from './page-navigation';

export function buildApiPageNavigation(
  pages: PublishedApiPage[],
  groups: ApiDocumentGroup[] = [],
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
  const ids = new Set<string>();
  const claimed = new Set<string>();
  for (const group of groups) {
    if (
      !group.id?.startsWith(`${group.productId}/`) ||
      !group.role?.trim() ||
      ids.has(group.id) ||
      !Array.isArray(group.members) ||
      group.members.length < 2
    )
      throw new Error(`Invalid document family: ${group.id}`);
    ids.add(group.id);
    const catalogs = new Set<string>();
    for (const member of group.members) {
      const page = records[member.url];
      if (
        !page ||
        page.productId !== group.productId ||
        page.url === page.catalogHref ||
        page.version !== member.version ||
        page.fingerprint !== member.fingerprint ||
        member.evidence?.sourcePath !== page.sourcePath ||
        member.evidence?.declaredType !== page.title ||
        !Array.isArray(member.evidence?.sections) ||
        !member.evidence.sections.length
      )
        throw new Error(
          `Unpublished or stale document family member: ${member.url}`,
        );
      if (claimed.has(page.url) || catalogs.has(page.catalogHref))
        throw new Error(`Ambiguous document family member: ${member.url}`);
      claimed.add(page.url);
      catalogs.add(page.catalogHref);
      records[page.url] = { ...page, documentGroup: group.id };
    }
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
