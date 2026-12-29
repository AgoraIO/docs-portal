import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { getAppBranding } from '../../src/lib/shared';
import { auditDescriptions, auditManifest } from './english-seo';

it('blocks only new English Markdown pages with missing, empty or whitespace descriptions', () => {
  const files = new Map([
    ['content/docs/en/missing.md', '---\ntitle: Example\n---\nBody'],
    ['content/docs/en/empty.mdx', '---\ndescription: ""\n---'],
    ['content/docs/en/blank.mdx', '---\r\ndescription: "  "\r\n---'],
    ['content/docs/en/existing.mdx', 'Body'],
    [
      'content/docs/en/valid.mdx',
      '---\ndescription: >-\n  Ready to publish.\n---',
    ],
    [
      'content/docs/en/fallback.md',
      `---\ndescription: ${getAppBranding('en').description}\n---`,
    ],
    ['content/docs/zh-CN/missing.md', 'Body'],
    ['content/docs/en/meta.json', '{}'],
  ]);
  const added = new Set(
    [...files.keys()].filter((file) => !file.includes('existing')),
  );
  expect(auditDescriptions(files, added)).toEqual([
    { file: 'content/docs/en/missing.md', issue: 'missing', blocking: true },
    { file: 'content/docs/en/empty.mdx', issue: 'empty', blocking: true },
    { file: 'content/docs/en/blank.mdx', issue: 'whitespace', blocking: true },
    { file: 'content/docs/en/existing.mdx', issue: 'missing', blocking: false },
    { file: 'content/docs/en/fallback.md', issue: 'fallback', blocking: false },
  ]);
});

it('reports duplicate canonical titles, generic descriptions and length hints separately', () => {
  const page = {
    title: 'A'.repeat(61),
    description: 'Short.',
    url: '/en/a',
    canonicalUrl: 'https://docs.agora.io/en/a',
  };
  const report = auditManifest([
    page,
    { ...page, url: '/en/a/web' },
    {
      ...page,
      url: '/en/b',
      canonicalUrl: 'https://docs.agora.io/en/b',
      description: getAppBranding('en').description,
    },
    { ...page, url: '/zh-CN/a', canonicalUrl: 'https://docs.agora.io/zh-CN/a' },
  ]);
  expect(report.duplicateTitles).toEqual([
    { value: page.title, urls: ['/en/a', '/en/b'] },
  ]);
  expect(report.fallbacks).toEqual(['/en/b']);
  expect(report.titleLength).toEqual(['/en/a', '/en/b']);
  expect(report.descriptionLength).toEqual(['/en/a']);
});

it('fails the PR check only for missing summaries in the Git additions', () => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'docs-seo-'));
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const commit = () => {
    git('add', 'content');
    git(
      '-c',
      'user.name=Docs',
      '-c',
      'user.email=docs@example.org',
      'commit',
      '-qm',
      'fixture',
    );
  };
  try {
    git('init', '-q');
    const root = resolve(cwd, 'content/docs/en');
    mkdirSync(root, { recursive: true });
    writeFileSync(resolve(root, 'old.md'), 'Existing page');
    commit();
    const base = git('rev-parse', 'HEAD');
    git('mv', 'content/docs/en/old.md', 'content/docs/en/moved.md');
    writeFileSync(resolve(root, 'new.mdx'), '---\ndescription: " " \n---');
    commit();
    const check = () =>
      spawnSync('bun', [resolve('scripts/search/check-english-seo.ts')], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, SEO_BASE_SHA: base },
      });
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('::error file=content/docs/en/new.mdx');
    expect(result.stdout).not.toContain(
      '::error file=content/docs/en/moved.md',
    );
    writeFileSync(resolve(root, 'new.mdx'), '---\ndescription: Valid.\n---');
    commit();
    expect(check().status).toBe(0);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
