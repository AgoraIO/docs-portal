import { createHash } from 'node:crypto';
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
import { API_CORRESPONDENCE_SCHEMA } from '../src/lib/api-correspondence/types.ts';

const hash = (value) => createHash('sha256').update(value).digest('hex');
async function filesUnder(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((e) =>
        e.isDirectory()
          ? filesUnder(path.join(directory, e.name))
          : [path.join(directory, e.name)],
      ),
    )
  ).flat();
}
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
  const cachePath = path.join(
    root,
    'node_modules/.cache/api-correspondence/pages.json',
  );
  const reportRoot = path.join(root, '.agent/artifacts/api-correspondence');
  const planned = new Set(
    getContentDocsPrerenderPaths().filter((url) =>
      isPublishedDocsPath(url, 'cn'),
    ),
  );
  const sourcePages = canonicalSource
    .getPages('zh-CN')
    .filter(
      (page) =>
        planned.has(page.url) && resolveCurrentRtcApiScope(page.url, page.path),
    );
  const dependencies = (await filesUnder(path.join(root, 'src/lib'))).filter(
    (f) =>
      !f.includes('.test.') &&
      (f.includes('/mdx/') ||
        /\/docs[^/]*\.ts$/.test(f) ||
        /\/(source.server|retired-cn-docs|published-docs-routes|prerender-content-routes|site-region)/.test(
          f,
        ) ||
        /\/api-correspondence\/(extract|scopes.server|types)\.ts$/.test(f)),
  );
  dependencies.push(
    path.join(root, 'source.config.ts'),
    ...['android', 'ios', 'cpp-all-platforms'].map((scope) =>
      path.join(
        root,
        `content/docs/zh-CN/api-reference/rtc/${scope}/meta.json`,
      ),
    ),
  );
  const dependencyHash = hash(
    (
      await Promise.all(
        dependencies
          .sort()
          .map(
            async (f) =>
              `${path.relative(root, f)}:${await fs.readFile(f, 'utf8')}`,
          ),
      )
    ).join('\n') + JSON.stringify(sourcePages.map((p) => p.url).sort()),
  );
  const cached = await readJson(cachePath, { dependencyHash: '', pages: {} });
  const pages = [];
  const excluded = [];
  const nextCache = { dependencyHash, pages: {} };
  let cacheHits = 0;
  for (const [index, page] of sourcePages.entries()) {
    const raw = await page.data.getText('raw');
    const sourceHash = hash(raw);
    const hit =
      cached.dependencyHash === dependencyHash &&
      cached.pages[page.url]?.sourceHash === sourceHash
        ? cached.pages[page.url]
        : undefined;
    if (hit) {
      cacheHits++;
      nextCache.pages[page.url] = hit;
      if (hit.page) pages.push(hit.page);
      else excluded.push(hit.excluded);
      continue;
    }
    const segments = page.url.split('/').filter(Boolean);
    const payload = await loadDocsPagePayload(
      segments[0],
      segments[1],
      segments.slice(2),
    );
    if (
      !payload ||
      'redirectUrl' in payload ||
      payload.activePath !== page.url ||
      payload.body.kind !== 'mdx' ||
      payload.body.contentPath !== page.path
    ) {
      const entry = {
        url: page.url,
        reason: !payload ? 'unresolved' : 'redirect-or-other-canonical-body',
      };
      excluded.push(entry);
      nextCache.pages[page.url] = { sourceHash, excluded: entry };
      continue;
    }
    const loaded = await page.data.load();
    const metadata = loaded._exports?.rtcApiMembers;
    if (!metadata || metadata.schemaVersion !== API_CORRESPONDENCE_SCHEMA)
      throw new Error(`Compiled RTC member metadata missing: ${page.path}`);
    const publication = resolveCurrentRtcApiScope(page.url, page.path);
    const entry = {
      url: page.url,
      ...publication,
      sourcePath: `content/docs/${page.path}`,
      metadata,
    };
    pages.push(entry);
    nextCache.pages[page.url] = { sourceHash, page: entry };
    if (index % 50 === 0)
      console.log(
        `[api-correspondence] compiled ${index + 1}/${sourcePages.length}`,
      );
  }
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
    cacheHits,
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
    await writeJson(cachePath, nextCache);
  }
  console.log(
    `[api-correspondence] ${pages.length} published current pages, ${coverage.members} members, ${coverage.candidates} candidates, ${coverage.approvedRelations} approved relations; ${cacheHits} cache hits; ${coverage.elapsedMs}ms`,
  );
}
