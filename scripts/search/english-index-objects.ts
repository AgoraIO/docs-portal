import { createHash } from 'node:crypto';
import { tokenizer } from '@orama/orama/components';
import { isKnownPlatform } from '../../src/lib/platforms/registry';
import { buildPlatformPathname } from '../../src/lib/platforms/route';
import type { AlgoliaDocsRecord } from '../../src/lib/search/algolia-records.server';
import { publishedReleaseVersion } from '../../src/lib/search/english-docs-ranking';

const englishWords = tokenizer.createTokenizer({
  language: 'english',
  stemming: true,
  stopWords: false,
});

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
  const parent = page.breadcrumbs?.at(-1);
  const slug = page.url
    .split('/')
    .filter(Boolean)
    .at(-1)
    ?.replace(/[-_]+/g, ' ');
  const names = new Set([page.title, ...(page.qualifiedTitles ?? [])]);
  if (page.operation) {
    names.add(page.operation.method.toUpperCase() + ' ' + page.operation.path);
    names.add(page.operation.operationId);
  }
  const labels = new Set([page.title]);
  if (parent && parent !== page.title) labels.add(parent + ' ' + page.title);
  if (slug) labels.add(slug);
  if (page.linkedProductNames) {
    for (const name of page.linkedProductNames) {
      const qualified = name + ' ' + page.title;
      labels.add(qualified);
      labels.add(englishWords.tokenize(qualified).join(' '));
    }
  }
  for (const name of names) labels.add(name);
  if (page.productHome)
    for (const name of page.overviewNames ?? []) names.add(name);
  const identityFields = (name: string) => ({
    published_name: name,
    published_name_length: name.length,
    is_rest_operation: Boolean(page.operation),
  });
  const summary = () => ({
    ...create(pageSummary || page.title),
    page_title: page.title,
    page_labels: [...labels],
    ...identityFields(page.title),
  });
  type Record = ReturnType<typeof create> & {
    page_title?: string;
    page_labels?: string[];
    published_name?: string;
    published_name_length?: number;
    is_rest_operation?: boolean;
    shared_platform_count?: number;
    _tags?: string[];
  };
  const records: Record[] = lead ? [summary()] : [];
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
  // Identical passages published for several platforms also describe the parent
  // document. Keep the original records for callers that filter by platform.
  const shared = new Map<string, { record: Record; scopes: Set<string> }>();
  const parentPassages = new Map<string, Record>();
  for (const record of records) {
    const platform =
      record.section_id && page.sectionPlatforms?.[record.section_id];
    const key = JSON.stringify([record.section, record.content, record.table]);
    if (record.url === page.url) parentPassages.set(key, record);
    if (!platform || record.url === page.url) continue;
    const passage = shared.get(key) ?? { record, scopes: new Set<string>() };
    passage.scopes.add(platform);
    shared.set(key, passage);
  }
  for (const [key, { record, scopes }] of shared) {
    if (scopes.size < 2) continue;
    const parent = parentPassages.get(key);
    if (parent) {
      parent.shared_platform_count = scopes.size;
      continue;
    }
    records.push({
      ...page.extra_data,
      objectID:
        page._id + ':shared:' + createHash('sha256').update(key).digest('hex'),
      page_id: page._id,
      title: page.title,
      url: page.url,
      description: page.description,
      breadcrumbs: page.breadcrumbs,
      content: record.content,
      section: record.section,
      section_id: undefined,
      table: record.table,
      tag: page.tag,
      platform: [],
      shared_platform_count: scopes.size,
      _tags: ['mcp_shared_passage'],
    });
  }
  // Each name has its own record so Algolia can rank the length of the
  // matched name. All names resolve to the same published page and scope.
  const nameKey = (value: string) =>
    value.normalize('NFKC').trim().toLowerCase();
  const seenNames = new Set([nameKey(page.title)]);
  for (const name of names) {
    const key = nameKey(name);
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    records.push({
      ...create(pageSummary || page.title),
      ...identityFields(name),
      objectID:
        page._id + ':name:' + createHash('sha256').update(key).digest('hex'),
    });
  }
  return records;
}
