import { isKnownPlatform } from '../../src/lib/platforms/registry';
import { buildPlatformPathname } from '../../src/lib/platforms/route';
import type { AlgoliaDocsRecord } from '../../src/lib/search/algolia-records.server';

// Preserve Fumadocs object IDs and page-level distinct grouping. Individual
// sections carry the published route and the facet of the owning platform.
export function englishIndexObjects(page: AlgoliaDocsRecord) {
  let index = 0;
  function create(
    content: string,
    section?: string,
    sectionId?: string,
    table?: string,
  ) {
    const platform = sectionId && page.sectionPlatforms?.[sectionId];
    const codes =
      page.url === '/en/realtime-media/rtc/reference/error-codes' && sectionId
        ? [...content.matchAll(/^(-?\d+)$/gm)].map((match) => match[1])
        : [];
    return {
      ...(codes.length ? { rtc_error_codes: codes } : {}),
      ...page.extra_data,
      objectID: page._id + '-' + index++,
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
      ...(platform && isKnownPlatform(platform)
        ? {
            platform: [platform],
            url: buildPlatformPathname(page.url, platform),
          }
        : {}),
    };
  }
  const records = page.description ? [create(page.description)] : [];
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
      records.push(create(section, section, block.heading));
    }
    records.push(record);
  }
  return records;
}
