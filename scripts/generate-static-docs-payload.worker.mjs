import { promises as fs } from 'node:fs';
import path from 'node:path';
import { llms } from 'fumadocs-core/source';
import { getCnSourceBody } from '../src/lib/cn-static-route-body.ts';
import { withAgentDocsDirective } from '../src/lib/agent-docs-directive.ts';
import { getDocVersionBulkExports } from '../src/lib/doc-version-exports.server.ts';
import {
  loadDocsPagePayload,
  loadDocsSearchIndex,
} from '../src/lib/docs-page.server.ts';
import {
  createMachineReadableDocsIndexes,
  normalizeMachineReadableDocsArtifactPath,
  validateMachineReadableDocsArtifacts,
} from '../src/lib/llms-index.ts';
import {
  createMachineReadableEntryArtifact,
  MACHINE_READABLE_LOCALE,
} from '../src/lib/machine-readable-docs.ts';
import { getOpenApiPrerenderPaths } from '../src/lib/openapi/lanes.ts';
import {
  getOpenApiMarkdownByContentPath,
  getOpenApiMarkdownPages,
} from '../src/lib/openapi/markdown.ts';
import {
  isKnownPlatform,
  normalizePlatformKey,
} from '../src/lib/platforms/registry.ts';
import { getContentDocsPrerenderPaths } from '../src/lib/prerender-content-routes.ts';
import { createStaticDocsRouteSets } from '../src/lib/published-docs-routes.ts';
import {
  readPublishedDocsRoutes,
  writeStaticDocsRouteManifests,
} from '../src/lib/published-docs-routes.server.ts';
import { resolveCnSdkPublication } from '../src/lib/search/cn-sdk-publication.server.ts';
import {
  DOCS_LOCALES,
  isPublishedDocsPath,
  PUBLISHED_DOCS_LOCALES,
} from '../src/lib/site-region.ts';
import {
  createSitemapXml,
  getSitemapBaseUrl,
  getSitemapUrls,
} from '../src/lib/sitemap.ts';
import {
  getLLMText,
  getPageMarkdownUrl,
  getPagePlatformKeys,
  getPlatformLLMText,
  renderMarkdownExport,
  canonicalSource as source,
} from '../src/lib/source.server.ts';
import { createStaticSeoManifest } from '../src/lib/static-seo.ts';

const repoRoot = process.cwd();
const markdownOutputRoot = path.join(
  process.env.ENGLISH_SEARCH_BUILD_DIR || repoRoot,
  'public',
);
const staticRoot = path.join(markdownOutputRoot, '__static');
const outputRoot = path.join(staticRoot, 'docs');
const searchOutputRoot = path.join(staticRoot, 'docs-search');
const seoManifestPath = path.join(staticRoot, 'docs-seo.json');
const routesManifestPath = path.join(staticRoot, 'docs-routes.json');

export async function generateStaticDocsPayload() {
  await fs.rm(outputRoot, {
    force: true,
    recursive: true,
  });
  await fs.rm(searchOutputRoot, {
    force: true,
    recursive: true,
  });
  await removeGeneratedMachineReadableDocs();

  const canonicalRoutes = Array.from(
    new Set([...getContentDocsPrerenderPaths(), ...getOpenApiPrerenderPaths()]),
  )
    .filter((route) => route !== '/')
    .filter((route) => isPublishedDocsPath(route))
    .sort();
  const canonicalRouteSet = new Set(canonicalRoutes);
  const platformKeysByPageUrl = new Map();
  const bodyMetadataByPageUrl = new Map();
  const versionByPageUrl = new Map();
  for (const route of canonicalRoutes) {
    if (route.startsWith('/zh-CN/')) {
      const version = resolveCnSdkPublication(route).version;
      if (version) versionByPageUrl.set(route, version);
    }
  }
  const platformPages = [];

  for (const locale of PUBLISHED_DOCS_LOCALES) {
    for (const page of source.getPages(locale)) {
      if (!canonicalRouteSet.has(page.url)) {
        continue;
      }

      const platforms = await getStaticPagePlatformKeys(page);
      platformKeysByPageUrl.set(page.url, platforms);
      if (page.data._migration?.warnings) {
        bodyMetadataByPageUrl.set(page.url, { migrationWarnings: page.data._migration.warnings });
      }
      if (platforms.length > 0) {
        platformPages.push({ platforms, url: page.url });
      }
    }
  }

  let generated = 0;
  const staticSeoPages = [];
  const canonicalPayloads = new Map();

  for (const locale of PUBLISHED_DOCS_LOCALES) {
    await writeSearchIndex(searchOutputRoot, {
      locale,
      pages: await loadDocsSearchIndex(locale),
    });

    const tabs = new Set();

    for (const route of canonicalRoutes) {
      const parsed = parseRoute(route);
      if (parsed?.locale === locale) {
        tabs.add(parsed.tab);
      }
    }

    for (const tab of tabs) {
      const payload = await loadDocsPagePayload(locale, tab, []);
      if (payload) {
        await writePayload(outputRoot, {
          locale,
          payload,
          slugSegments: [],
          tab,
        });
        generated += 1;
      }
    }
  }

  for (const route of canonicalRoutes) {
    const parsed = parseRoute(route);
    if (!parsed) {
      continue;
    }

    const payload = await loadDocsPagePayload(
      parsed.locale,
      parsed.tab,
      parsed.slugSegments,
    );

    if (!payload) {
      continue;
    }

    await writePayload(outputRoot, {
      locale: parsed.locale,
      payload,
      slugSegments: parsed.slugSegments,
      tab: parsed.tab,
    });
    if (!('redirectUrl' in payload)) {
      canonicalPayloads.set(route, payload);
      if (parsed.locale === 'zh-CN' && payload.body?.kind === 'mdx') {
        const filename = path.join(repoRoot, 'content', 'docs', payload.body.contentPath);
        // The canonical source supersedes migration warnings, including when it contains prose.
        const cnSourceBody = getCnSourceBody(await fs.readFile(filename, 'utf8'));
        bodyMetadataByPageUrl.set(route, { cnSourceBody });
      }
    }
    generated += 1;
  }

  const { machineReadableRoutes, prerenderRoutes } =
    createStaticDocsRouteSets({
      canonicalPaths: canonicalRoutes,
      canonicalPayloads,
      platformPages,
      versionByCanonicalPath: versionByPageUrl,
    });
  for (const route of machineReadableRoutes) {
    if (route.canonicalPath.startsWith('/zh-CN/api-reference/') &&
        resolveCnSdkPublication(route.canonicalPath).searchable) {
      route.searchableSdkPage = true;
    }
  }
  await writeStaticDocsRouteManifests({
    directory: path.dirname(routesManifestPath),
    machineReadableRoutes: MACHINE_READABLE_LOCALE === 'en' ? prerenderRoutes : machineReadableRoutes,
    prerenderRoutes,
  });

  for (const route of machineReadableRoutes) {
    const payload = canonicalPayloads.get(route.canonicalPath);

    if (!payload) {
      continue;
    }

    staticSeoPages.push({
      canonicalPath: route.canonicalPath,
      ...bodyMetadataByPageUrl.get(route.canonicalPath),
      description: payload.description,
      markdownPath: route.markdownPath,
      title: payload.title,
      url: route.url,
    });
  }

  await writeTextFile(
    seoManifestPath,
    `${JSON.stringify(createStaticSeoManifest({ pages: staticSeoPages }))}\n`,
  );
  console.log(`[static-payload] generated ${generated} payload files`);

  const markdownGenerated = await generateStaticMachineReadableDocs({
    platformKeysByPageUrl,
    // Validate the published file, including what downstream clients consume.
    publishedRoutes: MACHINE_READABLE_LOCALE === 'en' ? machineReadableRoutes : readPublishedDocsRoutes(routesManifestPath),
  });
  console.log(
    `[static-payload] generated ${markdownGenerated} machine-readable files`,
  );
}

function parseRoute(route) {
  const [locale, tab, ...slugSegments] = route.split('/').filter(Boolean);

  if (!locale || !tab) {
    return null;
  }

  return {
    locale,
    slugSegments,
    tab,
  };
}

async function writePayload(root, { locale, payload, slugSegments, tab }) {
  const targetFile = path.join(
    root,
    locale,
    tab,
    slugSegments.length > 0 ? `${slugSegments.join('/')}.json` : 'index.json',
  );

  await fs.mkdir(path.dirname(targetFile), {
    recursive: true,
  });
  await fs.writeFile(targetFile, `${JSON.stringify(payload)}\n`);
}

async function writeSearchIndex(root, { locale, pages }) {
  const targetFile = path.join(root, `${locale}.json`);

  await fs.mkdir(path.dirname(targetFile), {
    recursive: true,
  });
  await fs.writeFile(targetFile, `${JSON.stringify(pages)}\n`);
}

async function removeGeneratedMachineReadableDocs() {
  await fs.rm(path.join(markdownOutputRoot, 'llms.txt'), { force: true });
  await fs.rm(path.join(markdownOutputRoot, 'llms-full.txt'), { force: true });
  await fs.rm(path.join(markdownOutputRoot, 'llms'), {
    force: true,
    recursive: true,
  });
  await fs.rm(path.join(markdownOutputRoot, 'sitemap.xml'), { force: true });
  await Promise.all(
    DOCS_LOCALES.map((locale) =>
      fs.rm(path.join(markdownOutputRoot, locale), {
        force: true,
        recursive: true,
      }),
    ),
  );
}

async function generateStaticMachineReadableDocs({
  platformKeysByPageUrl,
  publishedRoutes,
}) {
  const pages = source.getPages(MACHINE_READABLE_LOCALE);
  const openApiPages = await getOpenApiMarkdownPages();
  let generated = 0;

  const indexes = createMachineReadableDocsIndexes({
    baseUrl: getSitemapBaseUrl(),
    docsIndex: llms(source).index(MACHINE_READABLE_LOCALE),
    locale: MACHINE_READABLE_LOCALE,
    publishedRoutes,
  });

  for (const index of indexes) {
    await writePublicRouteFile(index.path, index.content);
    generated += 1;
  }

  for (const file of MACHINE_READABLE_LOCALE === 'en' ? await getDocVersionBulkExports() : []) {
    await writePublicRouteFile(file.path, file.content);
    generated += 1;
  }

  const fullText = await Promise.all(pages.map(getStaticLLMText));
  await writeTextFile(
    path.join(markdownOutputRoot, 'llms-full.txt'),
    [...fullText, ...openApiPages.map((page) => page.markdown)].join('\n\n'),
  );
  generated += 1;

  await writeTextFile(
    path.join(markdownOutputRoot, 'sitemap.xml'),
    createSitemapXml(
      getSitemapUrls({
        pages: publishedRoutes,
      }),
    ),
  );
  generated += 1;

  for (const page of pages) {
    const markdown = await getStaticLLMText(page);
    const regularMarkdownUrl = `${page.url}.md`;

    await writePublicRouteFile(
      regularMarkdownUrl,
      withAgentDocsDirective(markdown),
    );
    generated += 1;

    generated += await writePlatformMarkdownFiles(
      page,
      platformKeysByPageUrl.get(page.url),
    );
  }

  const entryArtifact = await createMachineReadableEntryArtifact({
    pages,
    renderMarkdown: async (page) =>
      withAgentDocsDirective(await getStaticLLMText(page)),
  });
  if (entryArtifact) {
    await writePublicRouteFile(entryArtifact.path, entryArtifact.content);
    generated += 1;
  }

  for (const page of openApiPages) {
    const contentPath = `${page.url.slice(1)}.md`;
    const markdown = await getOpenApiMarkdownByContentPath(contentPath);

    if (!markdown) {
      continue;
    }

    await writePublicRouteFile(
      `${page.url}.md`,
      withAgentDocsDirective(markdown),
    );
    generated += 1;
  }

  await validateMachineReadableDocsArtifacts({
    artifactExists: publicRouteFileExists,
    baseUrl: getSitemapBaseUrl(),
    files: indexes,
    locale: MACHINE_READABLE_LOCALE,
    publishedRoutes,
  });

  return generated;
}

async function writePlatformMarkdownFiles(page, knownPlatforms) {
  const platforms = knownPlatforms ?? (await getStaticPagePlatformKeys(page));

  let generated = 0;

  for (const platform of platforms) {
    const normalizedPlatform = normalizePlatformKey(platform);

    if (!isKnownPlatform(normalizedPlatform)) {
      continue;
    }

    const markdown = await getStaticPlatformLLMText(page, normalizedPlatform);

    if (!markdown) {
      continue;
    }

    await writePublicRouteFile(
      getPageMarkdownUrl(page, normalizedPlatform).url,
      withAgentDocsDirective(markdown),
    );
    generated += 1;
  }

  return generated;
}

export async function getStaticLLMText(page) {
  try {
    return await getLLMText(page);
  } catch {
    const markdown = `# ${page.data.title ?? page.url} (${page.url})

${await readSourceMarkdown(page.path)}`;
    return renderMarkdownExport(page, markdown, undefined, getStaticPagePlatformKeys);
  }
}

export async function getStaticPagePlatformKeys(page) {
  try {
    return await getPagePlatformKeys(page);
  } catch {
    return getRawPagePlatformKeys(page);
  }
}

export async function getStaticPlatformLLMText(page, platform) {
  try {
    return await getPlatformLLMText(page, platform);
  } catch {
    return buildRawPlatformLLMText(page, platform);
  }
}

async function buildRawPlatformLLMText(page, platform) {
  const raw = await readSourceMarkdown(page.path);
  const panelText = await readPlatformPanelMarkdown(page, platform);
  const body = panelText ?? selectRawStructuredPlatform(raw, platform, page.url.startsWith('/en/'));

  if (!body?.trim()) {
    return null;
  }

  const markdown = `# ${page.data.title ?? page.url} (${page.url}/${platform})

${body}`;
  return renderMarkdownExport(page, markdown, platform, getStaticPagePlatformKeys);
}

async function getRawPagePlatformKeys(page) {
  const rawPlatforms = page.data.platforms;

  if (Array.isArray(rawPlatforms)) {
    return rawPlatforms.map(normalizePlatformKey).filter(isKnownPlatform);
  }

  if (!page.url.startsWith('/en/')) return [];
  const raw = await readSourceMarkdown(page.path);
  return [...new Set(
    Array.from(raw.matchAll(rawPlatformBlock), (match) => normalizePlatformKey(match[1]))
      .filter(isKnownPlatform),
  )];
}

async function readPlatformPanelMarkdown(page, platform) {
  if (!/\/index\.mdx?$/.test(page.path)) {
    return null;
  }

  for (const extension of ['mdx', 'md']) {
    const panelPath = page.path.replace(
      /index\.mdx?$/,
      `${platform}.${extension}`,
    );
    const text = await readSourceMarkdownIfExists(panelPath);

    if (text !== null) {
      return text;
    }
  }

  return null;
}

const rawPlatformBlock =
  /<PlatformStructured\s+platform=["']([^"']+)["'][^>]*>([\s\S]*?)<\/PlatformStructured>/g;

function selectRawStructuredPlatform(markdown, platform, preserveOrder) {
  if (preserveOrder) {
    // Shared headings can alternate with platform-specific steps. Replace
    // each block at its source position instead of appending all steps.
    let matched = false;
    const body = markdown.replace(rawPlatformBlock, (_, name, content) => {
      if (normalizePlatformKey(name) !== platform) return '';
      matched = true;
      return content;
    });
    return matched ? body.trim() : null;
  }

  const blocks = [...markdown.matchAll(rawPlatformBlock)];

  if (blocks.length === 0) {
    return null;
  }

  const shared = markdown.replace(rawPlatformBlock, '').trim();
  const selected = blocks
    .filter((match) => normalizePlatformKey(match[1] ?? '') === platform)
    .map((match) => match[2]?.trim() ?? '')
    .filter(Boolean);

  return [shared, ...selected].filter(Boolean).join('\n\n');
}

async function readSourceMarkdown(contentPath) {
  const text = await readSourceMarkdownIfExists(contentPath);

  if (text === null) {
    return '';
  }

  return text;
}

async function readSourceMarkdownIfExists(contentPath) {
  try {
    const text = await fs.readFile(
      path.join(repoRoot, 'content', 'docs', contentPath),
      'utf8',
    );

    return stripFrontmatter(text).trim();
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'ENOENT'
    ) {
      return null;
    }

    throw error;
  }
}

function stripFrontmatter(markdown) {
  return markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

async function writePublicRouteFile(route, content) {
  await writeTextFile(getPublicRouteFilePath(route), content);
}

async function publicRouteFileExists(route) {
  try {
    await fs.access(getPublicRouteFilePath(route));
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return false;
    }

    throw error;
  }
}

function getPublicRouteFilePath(route) {
  const relativePath = normalizeMachineReadableDocsArtifactPath(route)
    .split('/')
    .filter(Boolean)
    .join('/');

  return path.join(markdownOutputRoot, relativePath);
}

async function writeTextFile(filePath, content) {
  await fs.mkdir(path.dirname(filePath), {
    recursive: true,
  });
  await fs.writeFile(
    filePath,
    content.endsWith('\n') ? content : `${content}\n`,
  );
}
