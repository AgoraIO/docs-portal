import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  DOC_VERSION_SCOPES,
  type DocVersionScope,
  resolveDocVersion,
} from '../doc-versions';
import { isPublishedDocsPath } from '../site-region';
import { getSitemapBaseUrl } from '../sitemap';
import type { StaticSeoManifestPage } from '../static-seo';
import { faqItems } from './faq-data';

type PublishedPage = Pick<
  StaticSeoManifestPage,
  'url' | 'canonicalUrl' | 'title'
>;

// The static site emits these entries only for page payloads it serves.
// Platform variants point to the canonical page which owns their search chunks.
export function canonicalEnglishPages(
  entries: PublishedPage[],
  excludedRoots: ReadonlySet<string> = new Set(),
  scopes: readonly DocVersionScope[] = DOC_VERSION_SCOPES,
  baseUrl = getSitemapBaseUrl('global'),
) {
  const origin = new URL(baseUrl).origin;
  const mappedOnly = scopes.flatMap((scope) =>
    scope.versions.filter(
      (version) =>
        version.excludeUnmappedFromSearch && version.restrictToMappedPages,
    ),
  );
  const inRoot = (url: string, root: string) =>
    url === root || url.startsWith(root + '/');
  const excluded = [...excludedRoots];
  // The website restores the selected edition at these entry URLs.
  const editionEntries = new Set(scopes.map((scope) => scope.entryUrl));
  const publicAnswers = new Set(faqItems.map((answer) => answer.href));
  const pages = new Map<string, string>();
  const excludedPages: { url: string; reason: string }[] = [];
  function exclusion(url: string) {
    if (editionEntries.has(url)) return 'edition selector';
    if (excluded.some((root) => inRoot(url, root)))
      return 'navigation exclusion';
    if (
      /^\/en\/api-reference\/faq\/[^/]+\/[^/]+/.test(url) &&
      !publicAnswers.has(url)
    )
      return 'unlisted FAQ';
    // A page belongs to the most specific version root that contains it, so a
    // version nested inside a mapped-only root keeps its own pages searchable.
    const owner = scopes
      .flatMap((scope) => scope.versions)
      .filter((version) => inRoot(url, version.rootUrl))
      .sort((a, b) => b.rootUrl.length - a.rootUrl.length)[0];
    if (owner && mappedOnly.includes(owner)) {
      const listed =
        resolveDocVersion(url, scopes)?.version === owner ||
        owner.navigationUrls?.some((navigationUrl) =>
          inRoot(url, navigationUrl),
        );
      if (!listed) return 'unlisted release page';
    }
    return undefined;
  }
  for (const { url, canonicalUrl, title } of entries) {
    if (!url.startsWith('/en/')) continue;
    const canonical = new URL(canonicalUrl);
    if (canonical.origin !== origin)
      throw new Error(
        'Unexpected site origin in the English search publication.',
      );
    if (canonical.pathname !== url) continue;
    const reason = exclusion(url);
    if (reason) excludedPages.push({ url, reason });
    else pages.set(url, title);
  }
  if (!pages.size)
    throw new Error('The static site has no canonical English pages.');
  return { pages, excludedPages };
}

// Explicit release and audit commands rebuild from the checkout. Keep generated
// payloads away from the website output and concurrent test workers.
const manifestPath = 'public/__static/docs-seo.json';
let currentBuild: Promise<string> | undefined;

export function buildEnglishSearchSite() {
  currentBuild = buildIsolatedManifest().catch((error) => {
    currentBuild = undefined;
    throw error;
  });
  return currentBuild;
}

async function buildIsolatedManifest() {
  const parent = path.resolve('node_modules/.tmp');
  await mkdir(parent, { recursive: true });
  const dir = await mkdtemp(path.join(parent, 'english-search-'));
  try {
    await promisify(execFile)('bun', ['run', 'docs:static-payload'], {
      env: {
        ...process.env,
        VITE_DOCS_REGION: 'global',
        ENGLISH_SEARCH_BUILD_DIR: dir,
      },
      maxBuffer: 32 * 1024 * 1024,
    });
    return await readFile(path.join(dir, manifestPath), 'utf8');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function readEnglishPublication(
  excludedRoots: ReadonlySet<string>,
) {
  if (!currentBuild) {
    let cached: string | undefined;
    try {
      cached = await readFile(manifestPath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    if (cached !== undefined) {
      const entries: PublishedPage[] = JSON.parse(cached);
      // Both regional builds use this path. Preserve a Chinese site's output
      // and generate the English catalog in the isolated build directory.
      const fromOtherRegion =
        entries.length > 0 &&
        entries.every(
          ({ url, canonicalUrl, title }) =>
            url.startsWith('/') &&
            isPublishedDocsPath(url, 'cn') &&
            Boolean(title) &&
            URL.canParse(canonicalUrl),
        );
      if (!fromOtherRegion)
        return canonicalEnglishPages(entries, excludedRoots);
    }
  }
  const manifest = await (currentBuild ?? buildEnglishSearchSite());
  return canonicalEnglishPages(JSON.parse(manifest), excludedRoots);
}
