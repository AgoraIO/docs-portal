import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { normalizePlatformKey } from '../../src/lib/platforms/registry';
import type { AlgoliaDocsRecord } from '../../src/lib/search/algolia-records.server';
import type { EnglishGuide } from '../../src/lib/search/english-guide-lookup';
import { DOCS_REGION } from '../../src/lib/site-region';

// An indexed section may name a platform without a standalone page.
// Only the current build's route manifest can supply a destination.
export function publishedGuide(
  page: AlgoliaDocsRecord,
  routes?: ReadonlyMap<string, string>,
): EnglishGuide {
  const sections = new Map<string, [string, string, string[]]>();
  for (const [id, owner] of Object.entries(page.sectionPlatforms ?? {})) {
    const key = normalizePlatformKey(owner);
    const url = routes?.get(key);
    if (!url) continue;
    const group = sections.get(key) ?? [key, url, []];
    group[2].push(id);
    sections.set(key, group);
  }
  return {
    url: page.url,
    title: page.title,
    tab: page.extra_data.tab,
    product: page.extra_data.product,
    platform: page.extra_data.platform ?? [],
    description: page.description,
    breadcrumbs: page.breadcrumbs,
    sections: sections.size ? [...sections.values()] : undefined,
  };
}

const output = 'src/lib/search/generated/english-guide-lookup.json';
if (import.meta.main && DOCS_REGION === 'cn') await rm(output, { force: true });
if (import.meta.main && DOCS_REGION === 'global') {
  const { getAlgoliaContentDocsRecords } = await import(
    '../../src/lib/search/algolia-records.server'
  );
  const manifest = await readFile(
    'public/__static/docs-routes.json',
    'utf8',
  ).catch((error) => {
    if (error.code === 'ENOENT') return '[]';
    throw error;
  });
  const paths = new Map<string, Map<string, string>>();
  for (const { url, canonicalPath, platform } of JSON.parse(manifest)) {
    if (!platform || !canonicalPath.startsWith('/en/')) continue;
    const routes = paths.get(canonicalPath) ?? new Map<string, string>();
    routes.set(platform, url);
    paths.set(canonicalPath, routes);
  }
  const guides = (await getAlgoliaContentDocsRecords())
    .filter(
      (row) =>
        row.extra_data.locale === 'en' && row.extra_data.objectType === 'docs',
    )
    .map((page) => publishedGuide(page, paths.get(page.url)));
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(guides));
  console.log(`Generated ${guides.length} published English guides.`);
}
