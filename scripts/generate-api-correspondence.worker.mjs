import fs from 'node:fs/promises';
import path from 'node:path';
import { canonicalSource } from '../src/lib/source.server.ts';
import { loadDocsPagePayload } from '../src/lib/docs-page.server.ts';
import { getContentDocsPrerenderPaths } from '../src/lib/prerender-content-routes.ts';
import { isPublishedDocsPath } from '../src/lib/site-region.ts';
import {
  rtcApiScopes,
  resolveCurrentRtcApiScope,
} from '../src/lib/api-correspondence/scopes.server.ts';
import { buildApiCorrespondence } from '../src/lib/api-correspondence/build.ts';
import { collectPublishedRtcMembers } from '../src/lib/api-correspondence/inventory.ts';
import { collectPublishedApiPages } from '../src/lib/api-correspondence/page-navigation-inventory.ts';
import { buildApiPageNavigation } from '../src/lib/api-correspondence/page-navigation-build.ts';
import { isApiPageNavigationEntry } from '../src/lib/api-correspondence/page-navigation.ts';
import { resolveZhCnApiReferenceEntry } from '../src/lib/api-reference-breadcrumb.ts';
import { resolveCnSdkPublication } from '../src/lib/search/cn-sdk-publication.server.ts';
import { API_CORRESPONDENCE_SCHEMA } from '../src/lib/api-correspondence/types.ts';

async function readJson(filename, fallback) {
  try {
    return JSON.parse(await fs.readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}
async function writeJson(filename, value, pretty = false) {
  await fs.mkdir(path.dirname(filename), { recursive: true });
  await fs.writeFile(
    filename,
    `${JSON.stringify(value, null, pretty ? 2 : undefined)}\n`,
  );
}

export async function generateApiCorrespondence({ check = false } = {}) {
  const started = performance.now();
  const root = process.cwd();
  const manifestPath = path.join(
    root,
    'src/generated/api-correspondence-manifest.json',
  );
  const reviewFile = path.join(
    root,
    'content/api-correspondence/rtc-current.reviews.json',
  );
  const reportRoot = path.join(root, '.agent/artifacts/api-correspondence');
  const planned = new Set(
    getContentDocsPrerenderPaths().filter((url) =>
      isPublishedDocsPath(url, 'cn'),
    ),
  );
  const navigationSources = canonicalSource
    .getPages('zh-CN')
    .filter(
      (page) =>
        planned.has(page.url) &&
        isApiPageNavigationEntry(resolveZhCnApiReferenceEntry(page.url)) &&
        resolveCnSdkPublication(page.url).searchable,
    );
  const navigation = await collectPublishedApiPages(
    navigationSources,
    async (url) => {
      const segments = url.split('/').filter(Boolean);
      return loadDocsPagePayload(segments[0], segments[1], segments.slice(2));
    },
    resolveZhCnApiReferenceEntry,
    resolveCnSdkPublication,
    (count) => {
      if (count % 200 === 0)
        console.log(
          `[api-page-navigation] verified ${count} current published pages`,
        );
    },
  );
  const pageGroups = await readJson(path.join(root, 'content/api-correspondence/page-groups.zh-cn.json'), null);
  if (pageGroups?.schemaVersion !== 1 || !Array.isArray(pageGroups.groups))
    throw new Error('Invalid Chinese document-family registry');
  const navigationIndex = buildApiPageNavigation(navigation.pages, pageGroups.groups);
  const navigationPath = path.join(
    root,
    'src/generated/api-page-navigation.json',
  );
  await writeJson(path.join(reportRoot, 'page-navigation.json'), {
    revision: navigationIndex.contentRevision,
    pages: navigation.pages.length,
    excluded: navigation.excluded,
  });
  if (check) {
    const actual = await readJson(navigationPath, null);
    if (JSON.stringify(actual) !== JSON.stringify(navigationIndex))
      throw new Error(
        'API page navigation index is stale. Run bun run api:correspondence:generate',
      );
  } else await writeJson(navigationPath, navigationIndex, true);
  console.log(
    `[api-page-navigation] ${navigation.pages.length} verified published pages; ${navigation.excluded.length} excluded`,
  );
  const sourcePages = canonicalSource
    .getPages('zh-CN')
    .filter(
      (page) =>
        planned.has(page.url) && resolveCurrentRtcApiScope(page.url, page.path),
    );
  const { pages, excluded } = await collectPublishedRtcMembers(
    sourcePages,
    async (url) => {
      const segments = url.split('/').filter(Boolean);
      return loadDocsPagePayload(segments[0], segments[1], segments.slice(2));
    },
    resolveCurrentRtcApiScope,
    (index) => {
      if (index % 50 === 0)
        console.log(
          `[api-correspondence] compiled ${index + 1}/${sourcePages.length}`,
        );
    },
  );
  const registry = await readJson(reviewFile, { reviews: [] });
  if (
    registry.schemaVersion !== API_CORRESPONDENCE_SCHEMA ||
    !Array.isArray(registry.reviews)
  )
    throw new Error('Invalid API-owner review registry');
  const result = buildApiCorrespondence(pages, rtcApiScopes, registry.reviews);
  const partitionPath = path.join(root, 'public', result.manifest.partitionUrl);
  const coverage = {
    ...result.coverage,
    plannedCurrentPages: sourcePages.length,
    excluded,
    elapsedMs: Math.round(performance.now() - started),
    revision: result.manifest.contentRevision,
  };
  await writeJson(path.join(reportRoot, 'inventory.json'), {
    coverage,
    pages: pages.map((p) => ({
      url: p.url,
      scope: p.scope,
      version: p.version,
      sourcePath: p.sourcePath,
      members: p.metadata.members.length,
      headings: p.metadata.headings.length,
      duplicates: p.metadata.duplicateIds,
    })),
  });
  await writeJson(path.join(reportRoot, 'members.json'), {
    revision: result.manifest.contentRevision,
    members: Object.values(result.inventoryMembers).map((member) => ({
      ...member,
      sourcePath: result.sourcePaths[member.id],
    })),
  });
  await writeJson(path.join(reportRoot, 'review-candidates.json'), {
    coverage,
    candidates: result.candidates.map((c) => ({
      ...c,
      source: {
        ...result.inventoryMembers[c.source],
        sourcePath: result.sourcePaths[c.source],
      },
      target: {
        ...result.inventoryMembers[c.target],
        sourcePath: result.sourcePaths[c.target],
      },
    })),
  });
  await writeJson(
    path.join(reportRoot, 'pending-review-evidence.json'),
    registry.reviews.map((review) => ({
      review,
      source:
        result.inventoryMembers[`${review.source.url}#${review.source.anchor}`],
      target:
        result.inventoryMembers[`${review.target.url}#${review.target.anchor}`],
    })),
  );
  if (check) {
    const actual = await readJson(manifestPath, null);
    const partition = await readJson(partitionPath, null);
    if (
      JSON.stringify(actual) !== JSON.stringify(result.manifest) ||
      JSON.stringify(partition) !== JSON.stringify(result.partition)
    )
      throw new Error(
        'API correspondence artifacts are stale. Run bun run api:correspondence:generate',
      );
  } else {
    await writeJson(manifestPath, result.manifest, true);
    await writeJson(partitionPath, result.partition);
  }
  console.log(
    `[api-correspondence] ${pages.length} published current pages, ${coverage.members} members, ${coverage.candidates} candidates, ${coverage.approvedRelations} approved relations; ${coverage.elapsedMs}ms`,
  );
}
