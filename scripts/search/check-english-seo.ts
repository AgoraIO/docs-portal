import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { auditDescriptions, auditManifest } from './english-seo';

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

if (process.argv.includes('--manifest')) {
  const report = auditManifest(
    JSON.parse(readFileSync('public/__static/docs-seo.json', 'utf8')),
  );
  save('published', report);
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
