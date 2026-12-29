import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { getStaticDocsPayloadPath } from '../../src/lib/docs-static-manifest';
import { auditDescriptions, auditManifest, type Entry } from './english-seo';
import { renderSeoComment, reviewSeo } from './english-seo-review';

const output = '.agent/artifacts/english-seo';
mkdirSync(output, { recursive: true });
function save(name: string, report: unknown) {
  writeFileSync(
    `${output}/${name}.json`,
    `${JSON.stringify(report, null, 2)}\n`,
  );
}

function gitFiles(args: string[]) {
  return execFileSync('git', [...args, '-z', '--', 'content/docs/en'], {
    encoding: 'utf8',
  })
    .split('\0')
    .filter((file) => /\.mdx?$/.test(file));
}

function review(pages: Entry[], basePath: string) {
  const errors = (
    JSON.parse(readFileSync(`${output}/source.json`, 'utf8')) as ReturnType<
      typeof auditDescriptions
    >
  ).filter((item) => item.blocking);
  // Use the built payload's source identity, including index pages and remapped routes.
  const published = new Map<string, string>();
  if (errors.length) {
    for (const page of pages) {
      if (
        !page.url.startsWith('/en/') ||
        new URL(page.canonicalUrl).pathname !== page.url
      )
        continue;
      const [, locale, tab, ...slugSegments] = page.url.split('/');
      const path = getStaticDocsPayloadPath({ locale, tab, slugSegments });
      const payload = JSON.parse(readFileSync(`public${path}`, 'utf8'));
      if (payload.contentPath)
        published.set(`content/docs/${payload.contentPath}`, page.url);
    }
  }
  const findings = reviewSeo(
    JSON.parse(readFileSync(basePath, 'utf8')),
    pages,
    errors.map((error) => ({ ...error, url: published.get(error.file) })),
  );
  save('changes', findings);
  const pr = Number(process.env.SEO_PR_NUMBER);
  if (!Number.isSafeInteger(pr) || pr < 1)
    throw new Error('Set SEO_PR_NUMBER for preview links.');
  const comment = renderSeoComment(findings, pr);
  writeFileSync(`${output}/review.md`, comment);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `comment=${JSON.stringify(comment)}\n`,
    );
}

if (process.argv.includes('--manifest')) {
  const pages = JSON.parse(
    readFileSync('public/__static/docs-seo.json', 'utf8'),
  );
  const report = auditManifest(pages);
  save('published', report);
  if (process.env.SEO_BASE_MANIFEST)
    review(pages, process.env.SEO_BASE_MANIFEST);
  console.log(`Checked ${report.canonicalPages} canonical English pages.`);
  for (const [key, items] of Object.entries(report)) {
    if (Array.isArray(items) && items.length)
      console.warn(
        `::warning::${key}: ${items.length}. See english-seo/published.json for details.`,
      );
  }
} else {
  // PR checkout is the test merge commit. Compare its tree to its exact base parent.
  const base = process.env.SEO_BASE_SHA;
  const added = new Set(
    base
      ? gitFiles([
          'diff',
          '--name-only',
          '--find-renames',
          '--diff-filter=A',
          base,
          'HEAD',
        ])
      : [],
  );
  const files = gitFiles(['ls-files']);
  const issues = auditDescriptions(
    files.map((file) => [file, readFileSync(file, 'utf8')]),
    added,
  );
  save('source', issues);
  const failures = issues.filter((issue) => issue.blocking);
  console.log(
    `Checked ${files.length} English Markdown files, ${added.size} added. ${issues.length} issues, ${failures.length} blocking.`,
  );
  for (const { file, issue, blocking } of issues) {
    if (!added.has(file)) continue;
    const path = file
      .replaceAll('%', '%25')
      .replaceAll('\r', '%0D')
      .replaceAll('\n', '%0A')
      .replaceAll(',', '%2C')
      .replaceAll(':', '%3A');
    console.log(
      `::${blocking ? 'error' : 'warning'} file=${path},line=1::English description is ${issue}. Supply a page-specific summary.`,
    );
  }
  if (failures.length) process.exitCode = 1;
}
