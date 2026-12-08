import { isKnownPlatform } from '../../src/lib/platforms/registry';
import { buildPlatformPathname } from '../../src/lib/platforms/route';
import type { AlgoliaDocsRecord } from '../../src/lib/search/algolia-records.server';
import { publishedReleaseVersion } from '../../src/lib/search/english-docs-ranking';

// Preserve Fumadocs object IDs and page-level distinct grouping. Individual
// sections carry the published route and the facet of the owning platform.
export function englishIndexObjects(page: AlgoliaDocsRecord) {
  let index = 0;
  function create(
    content: string,
    section?: string,
    sectionId?: string,
    table?: string,
    headingRecord = false,
  ) {
    const firstRecord = index === 0;
    const platform = sectionId && page.sectionPlatforms?.[sectionId];
    const version = section ? publishedReleaseVersion(section) : undefined;
    return {
      ...page.extra_data,
      objectID: `${page._id}-${index++}`,
      page_id: page._id,
      title: page.title,
      url: page.url,
      description: page.description,
      breadcrumbs: page.breadcrumbs,
      content,
      section,
      section_id: sectionId,
      table,
      tag: page.tag,
      // Only the canonical heading record receives an exact lookup facet.
      // Other chunks may share its URL but contain unrelated parts of a table.
      ...(version && headingRecord ? { release_versions: [version] } : {}),
      ...(page.errorCodes?.[sectionId ?? ''] &&
      (sectionId ? headingRecord : firstRecord)
        ? { error_codes: page.errorCodes[sectionId ?? ''] }
        : {}),
      ...(page.overviewNames?.length && firstRecord
        ? {
            is_overview: true,
            is_product_home: page.productHome === true,
            declared_product_names: page.overviewNames,
            overview_keywords: page.overviewKeywords ?? [],
          }
        : {}),
      ...(platform && isKnownPlatform(platform)
        ? {
            platform: [platform],
            url: buildPlatformPathname(page.url, platform),
          }
        : {}),
    };
  }
  // The landing record includes its opening explanation so a task can find
  // the product by what it does, including when the task is absent from the title.
  const lead = page.overviewNames?.length
    ? [
        page.description,
        page.structured.contents.find((block) => !block.heading)?.content,
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 4500) || page.title
    : page.description;
  // A collection supplies context for its members. Keep the published page description and section text intact.
  const pageSummary = [lead, page.collectionDescription]
    .filter(Boolean)
    .join('\n');
  const summary = () => ({
    ...create(pageSummary || page.title),
    page_title: page.title,
  });
  const records: (ReturnType<typeof create> & { page_title?: string })[] = lead
    ? [summary()]
    : [];
  const headings = new Map(
    page.structured.headings.map((h) => [h.id, h.content]),
  );
  const seen = new Set<string>();
  for (const block of page.structured.contents) {
    const section = block.heading ? headings.get(block.heading) : undefined;
    // The exporter numbers the content before the optional heading record.
    const record = create(block.content, section, block.heading, block.table);
    if (section && block.heading && !seen.has(block.heading)) {
      seen.add(block.heading);
      records.push(create(section, section, block.heading, undefined, true));
    }
    records.push(record);
  }
  if (!lead && page.title) {
    // Append after existing chunks to preserve their published object IDs.
    records.push(summary());
  }
  return records;
}
