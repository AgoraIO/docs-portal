import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { EnglishOpenApiDefinition } from '../../src/lib/search/english-openapi-lookup';
import { DOCS_REGION } from '../../src/lib/site-region';

export async function getEnglishOpenApiLookupDefinitions(): Promise<
  EnglishOpenApiDefinition[]
> {
  const { getPublishedEnglishOpenApiRecords } = await import(
    '../../src/lib/search/algolia-records.server'
  );
  const records = await getPublishedEnglishOpenApiRecords();
  return records.map(({ operation, extra_data, url, title, breadcrumbs }) => {
    if (!operation || !extra_data.product || extra_data.locale !== 'en')
      throw new Error(`Invalid published English operation at ${url}`);
    return {
      ...operation,
      url,
      title,
      breadcrumbs: breadcrumbs ?? [],
      product: extra_data.product,
      platform: extra_data.platform ?? [],
      tab: extra_data.tab,
    };
  });
}

const output = 'src/lib/search/generated/english-openapi-lookup.json';
if (import.meta.main && DOCS_REGION === 'cn') await rm(output, { force: true });
export async function writeEnglishOpenApiLookup() {
  const catalog = await getEnglishOpenApiLookupDefinitions();
  if (!catalog.length)
    throw new Error('The published English OpenAPI catalog is empty.');
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(catalog));
  console.log(
    `Generated ${catalog.length} published English OpenAPI definitions.`,
  );
}

if (import.meta.main && DOCS_REGION === 'global')
  await writeEnglishOpenApiLookup();
