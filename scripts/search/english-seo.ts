import { load } from 'js-yaml';
import { getAppBranding } from '../../src/lib/shared';

const fallback = getAppBranding('en').description;

function descriptionIssue(source: string) {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*\r?$/m.exec(source);
  const data =
    match?.index === 0
      ? (load(match[1]) as { description?: unknown })
      : undefined;
  const value = data?.description;
  if (typeof value !== 'string') return 'missing';
  if (!value) return 'empty';
  if (!value.trim()) return 'whitespace';
  if (value.trim().replace(/\s+/g, ' ') === fallback) return 'fallback';
}

export function auditDescriptions(
  files: Iterable<[string, string]>,
  added: ReadonlySet<string>,
) {
  const issues = [];
  for (const [file, source] of files) {
    if (!/^content\/docs\/en\/.+\.mdx?$/.test(file)) continue;
    const issue = descriptionIssue(source);
    if (issue)
      issues.push({
        file,
        issue,
        blocking: added.has(file) && issue !== 'fallback',
      });
  }
  return issues;
}

type Entry = {
  url: string;
  canonicalUrl: string;
  title: string;
  description: string;
};

function duplicates(pages: Entry[], key: 'title' | 'description') {
  const groups = new Map<string, string[]>();
  for (const page of pages) {
    const urls = groups.get(page[key]) ?? [];
    urls.push(page.url);
    groups.set(page[key], urls);
  }
  return [...groups]
    .filter(([, urls]) => urls.length > 1)
    .map(([value, urls]) => ({ value, urls }));
}

export function auditManifest(entries: Entry[]) {
  const pages = entries.filter(
    (page) =>
      page.url.startsWith('/en/') &&
      new URL(page.canonicalUrl).pathname === page.url,
  );
  if (!pages.length)
    throw new Error(
      'Build the Global SEO manifest before auditing English pages.',
    );
  const urls = (filter: (page: Entry) => boolean) =>
    pages.filter(filter).map((page) => page.url);
  return {
    canonicalPages: pages.length,
    duplicateTitles: duplicates(pages, 'title'),
    duplicateDescriptions: duplicates(pages, 'description'),
    fallbacks: urls((page) => page.description === fallback),
    titleLength: urls((page) => page.title.length > 60),
    descriptionLength: urls(
      (page) =>
        page.description !== fallback &&
        (page.description.length < 110 || page.description.length > 160),
    ),
  };
}
