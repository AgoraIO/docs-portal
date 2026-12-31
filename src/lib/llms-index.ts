import { getDocVersionIndexPath, resolveDocVersion } from './doc-versions';
import type { PublishedDocsRoute } from './published-docs-routes';
import { isUnlistedCnDocPath } from './search/cn-search-urls.mjs';
import { isPrimaryArticle } from './shared-articles';

const DEFAULT_MAX_CHARACTERS = 50_000;
const INDEX_DIRECTORY = '/llms';
const LINK_PATTERN = /\[([^\]]+)]\(([^)\s]+)\)/g;
const DISPLAY_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  ai: 'AI',
  api: 'API',
  im: 'IM',
  rest: 'REST',
  rtc: 'RTC',
  rtm: 'RTM',
  sdk: 'SDK',
  uikit: 'UI Kit',
};

export type MachineReadableDocsIndexFile = {
  content: string;
  path: string;
};

export function normalizeMachineReadableDocsArtifactPath(path: string) {
  return path
    .split('/')
    .map((segment) => {
      try {
        const decoded = decodeURI(segment);

        if (
          decoded === '.' ||
          decoded === '..' ||
          decoded.includes('/') ||
          decoded.includes('\\')
        ) {
          return segment;
        }

        return decoded;
      } catch {
        return segment;
      }
    })
    .join('/');
}

type IndexEntry = {
  description?: string;
  label: string;
  markdownUrl: string;
};

type IndexGroup = {
  label: string;
  slug: string;
};

export function createMachineReadableDocsIndexes({
  baseUrl,
  descriptionsByPath,
  docsIndex,
  locale,
  maxCharacters = DEFAULT_MAX_CHARACTERS,
  publishedRoutes,
}: {
  baseUrl: string;
  descriptionsByPath?: ReadonlyMap<string, string>;
  docsIndex: string;
  locale: string;
  maxCharacters?: number;
  publishedRoutes: ReadonlyArray<PublishedDocsRoute>;
}): MachineReadableDocsIndexFile[] {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
  const labelsByPath = extractLabelsByPath(docsIndex, locale);
  const groupsBySlug = new Map<
    string,
    IndexGroup & { entries: IndexEntry[] }
  >();
  const seenMarkdownPaths = new Set<string>();

  for (const route of publishedRoutes) {
    if (
      !route.url.startsWith(`/${locale}/`) ||
      !isPrimaryArticle(route) ||
      isUnlistedCnDocPath(route.url) ||
      seenMarkdownPaths.has(route.markdownPath)
    ) {
      continue;
    }

    seenMarkdownPaths.add(route.markdownPath);
    const group = getIndexGroup(route.url, locale);
    const section = groupsBySlug.get(group.slug) ?? { ...group, entries: [] };
    section.entries.push({
      description: descriptionsByPath?.get(route.canonicalPath),
      label: getRouteLabel(route, labelsByPath),
      markdownUrl: `${normalizedBaseUrl}${route.markdownPath}`,
    });
    groupsBySlug.set(group.slug, section);
  }

  const externalEntries = extractExternalEntries(docsIndex, normalizedBaseUrl);

  if (externalEntries.length > 0) {
    const externalGroup = {
      entries: externalEntries,
      label: 'External API Reference',
      slug: 'external-api-reference',
    };

    groupsBySlug.set(externalGroup.slug, externalGroup);
  }

  const groups = Array.from(groupsBySlug.values()).sort((left, right) =>
    left.slug.localeCompare(right.slug),
  );
  const sectionFiles = groups.flatMap((group) =>
    createSectionFiles({
      baseUrl: normalizedBaseUrl,
      entries: group.entries.sort((left, right) =>
        left.markdownUrl.localeCompare(right.markdownUrl),
      ),
      group,
      maxCharacters,
      locale,
    }),
  );
  const rootContent = renderRootIndex(groups, normalizedBaseUrl, locale);

  assertWithinLimit('/llms.txt', rootContent, maxCharacters);

  return [{ content: rootContent, path: '/llms.txt' }, ...sectionFiles];
}

export async function validateMachineReadableDocsArtifacts({
  artifactExists,
  baseUrl,
  files,
  locale,
  publishedRoutes,
}: {
  artifactExists: (path: string) => boolean | Promise<boolean>;
  baseUrl: string;
  files: ReadonlyArray<MachineReadableDocsIndexFile>;
  locale: string;
  publishedRoutes: ReadonlyArray<PublishedDocsRoute>;
}) {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
  const root = files.find((file) => file.path === '/llms.txt');
  const sections = files.filter((file) => file.path !== '/llms.txt');

  if (!root) {
    throw new Error('Missing machine-readable docs root index /llms.txt.');
  }

  // Only directories reachable from the root can introduce shard links.
  const rootTargets = extractLinkTargets(root.content);
  const sectionLinks = new Map(
    sections.map((file) => [
      `${normalizedBaseUrl}${file.path}`,
      extractLinkTargets(file.content),
    ]),
  );
  const shardTargets = rootTargets
    .flatMap((target) => sectionLinks.get(target) ?? [])
    .filter(
      (target) =>
        target.startsWith(`${normalizedBaseUrl}${INDEX_DIRECTORY}/`) &&
        target.endsWith('.txt') &&
        !target.endsWith('-full.txt'),
    );
  assertSameTargets(
    'index references',
    [...rootTargets, ...shardTargets],
    Array.from(sectionLinks.keys()),
  );
  const links = Array.from(sectionLinks.values()).flat();
  assertSameTargets(
    'published Markdown references',
    links.filter(
      (target) =>
        isSameOrigin(target, normalizedBaseUrl) && target.endsWith('.md'),
    ),
    publishedRoutes
      .filter((route) => route.url.startsWith(`/${locale}/`))
      .filter(isPrimaryArticle)
      .filter((route) => !isUnlistedCnDocPath(route.url))
      .map((route) => `${normalizedBaseUrl}${route.markdownPath}`),
  );

  const artifactPaths = new Set(
    [
      ...files.map((file) => file.path),
      ...links
        .filter(
          (target) =>
            isSameOrigin(target, normalizedBaseUrl) &&
            target.endsWith('-full.txt'),
        )
        .map((target) => new URL(target).pathname),
      ...publishedRoutes
        .filter((route) => route.url.startsWith(`/${locale}/`))
        .map((route) => route.markdownPath),
    ].map(normalizeMachineReadableDocsArtifactPath),
  );

  for (const path of artifactPaths) {
    if (!(await artifactExists(path))) {
      throw new Error(`Missing machine-readable docs artifact at ${path}.`);
    }
  }
}

function createSectionFiles({
  baseUrl,
  locale,
  entries,
  group,
  maxCharacters,
}: {
  baseUrl: string;
  entries: IndexEntry[];
  group: IndexGroup;
  locale: string;
  maxCharacters: number;
}) {
  const needsNumbering =
    entries.length > 1 &&
    renderSectionIndex(group.label, entries, locale, group.slug, baseUrl)
      .length > maxCharacters;
  const chunks: IndexEntry[][] = [];
  let current: IndexEntry[] = [];

  for (const entry of entries) {
    const candidate = [...current, entry];
    const label = needsNumbering
      ? `${group.label} ${chunks.length + 1}`
      : group.label;

    if (
      current.length > 0 &&
      renderSectionIndex(label, candidate, locale, group.slug, baseUrl).length >
        maxCharacters
    ) {
      chunks.push(current);
      current = [entry];
      continue;
    }

    current = candidate;
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  const files = chunks.map((chunk, index) => {
    const suffix = needsNumbering ? `-${index + 1}` : '';
    const label = needsNumbering ? `${group.label} ${index + 1}` : group.label;
    const path = `${INDEX_DIRECTORY}/${group.slug}${suffix}.txt`;
    const content = renderSectionIndex(
      label,
      chunk,
      locale,
      group.slug,
      baseUrl,
    );

    assertWithinLimit(path, content, maxCharacters);

    return { content, path };
  });
  if (chunks.length > 1) {
    const path = `${INDEX_DIRECTORY}/${group.slug}.txt`;
    const intro = group.slug.startsWith('doc-versions-')
      ? [
          '> Index for this documentation version only. Read the sections below.',
          '',
          `[Download only this documentation version](${baseUrl}${INDEX_DIRECTORY}/${group.slug}-full.txt)`,
        ]
      : [
          locale === 'zh-CN'
            ? '> 请按以下分片查阅本分区的文档索引。'
            : '> Follow the links below to read all parts of this documentation index.',
        ];
    const content = [
      `# ${group.label}`,
      '',
      ...intro,
      '',
      ...files.map(
        (file, index) =>
          `- [${group.label} ${index + 1}](${baseUrl}${file.path})`,
      ),
      '',
    ].join('\n');
    assertWithinLimit(path, content, maxCharacters);
    return [{ path, content }, ...files];
  }
  return files;
}

function renderRootIndex(
  groups: IndexGroup[],
  baseUrl: string,
  locale: string,
) {
  return [
    locale === 'zh-CN' ? '# 声网文档中心' : '# Agora Documentation',
    '',
    '> Machine-readable indexes for the complete documentation published on this site.',
    '',
    '## Documentation indexes',
    '',
    ...groups.map(
      ({ label, slug }) =>
        `- [${label}](${baseUrl}${INDEX_DIRECTORY}/${slug}.txt)`,
    ),
    '',
  ].join('\n');
}

function renderSectionIndex(
  label: string,
  entries: IndexEntry[],
  locale: string,
  slug: string,
  baseUrl: string,
) {
  const bulkLink =
    slug.startsWith('doc-versions-') && entries[0]
      ? `[Download only this documentation version](${baseUrl}/llms/${slug}-full.txt)`
      : '';
  return [
    `# ${label}`,
    '',
    locale === 'zh-CN'
      ? '> 本分区的声网文档，供 AI 工具读取。'
      : '> Machine-readable Agora documentation pages in this section.',
    ...(bulkLink ? ['', bulkLink] : []),
    '',
    '## Documentation',
    '',
    ...entries.map(({ label, markdownUrl, description }) => {
      const link = `- [${label}](${markdownUrl})`;
      return description ? `${link}: ${description}` : link;
    }),
    '',
  ].join('\n');
}

function extractLabelsByPath(docsIndex: string, locale: string) {
  const labels = new Map<string, string>();

  for (const match of docsIndex.matchAll(LINK_PATTERN)) {
    const label = match[1]?.trim();
    const target = match[2];

    if (label && target?.startsWith(`/${locale}/`)) {
      labels.set(target.replace(/\.md$/, ''), label);
    }
  }

  return labels;
}

function extractExternalEntries(docsIndex: string, baseUrl: string) {
  const entries = new Map<string, IndexEntry>();

  for (const match of docsIndex.matchAll(LINK_PATTERN)) {
    const label = match[1]?.trim();
    const target = match[2];

    if (
      !label ||
      !target ||
      !/^https?:\/\//.test(target) ||
      isSameOrigin(target, baseUrl)
    ) {
      continue;
    }

    entries.set(target, { label, markdownUrl: target });
  }

  return Array.from(entries.values()).sort((left, right) =>
    left.markdownUrl.localeCompare(right.markdownUrl),
  );
}

function extractLinkTargets(markdown: string) {
  return Array.from(
    markdown.matchAll(LINK_PATTERN),
    (match) => match[2],
  ).filter((target): target is string => Boolean(target));
}

function isSameOrigin(target: string, baseUrl: string) {
  try {
    return new URL(target).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}

function assertSameTargets(
  label: string,
  actual: string[],
  expected: string[],
) {
  const actualSorted = [...actual].sort();
  const expectedSorted = [...new Set(expected)].sort();

  if (
    actualSorted.length !== expectedSorted.length ||
    actualSorted.some((target, index) => target !== expectedSorted[index])
  ) {
    throw new Error(`Machine-readable docs ${label} do not match.`);
  }
}

function getRouteLabel(
  route: PublishedDocsRoute,
  labelsByPath: ReadonlyMap<string, string>,
) {
  const canonicalLabel = labelsByPath.get(route.canonicalPath);
  const fallback = titleCase(
    route.canonicalPath.split('/').filter(Boolean).at(-1) ?? 'Documentation',
  );
  const label = canonicalLabel ?? fallback;

  return route.platform ? `${label} (${titleCase(route.platform)})` : label;
}

function getIndexGroup(url: string, expectedLocale: string): IndexGroup {
  const context = resolveDocVersion(url);
  if (context) {
    return {
      label: `${context.scope.label} — ${context.version.label}`,
      slug: getDocVersionIndexPath(context.scope, context.version)
        .replace('/llms/', '')
        .replace('.txt', ''),
    };
  }
  const [, locale, tab, area, product] = url.split('/');
  const segments =
    tab === 'realtime-media'
      ? [tab, area]
      : tab === 'api-reference' && area === 'api-ref'
        ? [tab, area, product]
        : [tab];
  const normalizedSegments = segments.filter(Boolean) as string[];

  if (locale !== expectedLocale || normalizedSegments.length === 0) {
    return { label: 'Documentation', slug: 'documentation' };
  }

  return {
    label: normalizedSegments.map(titleCase).join(' '),
    slug: normalizedSegments.join('-'),
  };
}

function titleCase(value: string) {
  return value
    .split('-')
    .filter(Boolean)
    .map(
      (part) =>
        DISPLAY_NAME_OVERRIDES[part] ??
        part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(' ');
}

function assertWithinLimit(
  path: string,
  content: string,
  maxCharacters: number,
) {
  if (content.length > maxCharacters) {
    throw new Error(
      `Machine-readable docs index ${path} is ${content.length} characters; maximum is ${maxCharacters}.`,
    );
  }
}
