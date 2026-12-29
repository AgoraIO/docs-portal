import { expect, it } from 'vitest';
import { getAppBranding } from '../../src/lib/shared';
import { auditManifest } from './english-seo';
import { renderSeoComment, reviewSeo } from './english-seo-review';

function page(url: string, title: string, description = url.padEnd(120)) {
  return {
    url,
    canonicalUrl: `https://docs.agora.io${url}`,
    title: `${title} | Agora Docs`,
    description,
  };
}
const original = page('/en/a', 'A'.repeat(47));

it('splits brand-only length from long subjects and reports only regressions', () => {
  const info = page('/en/b', 'B'.repeat(48));
  const warning = page('/en/c', 'C'.repeat(61));
  const after = [original, info, warning];
  const audit = auditManifest(after);
  expect(audit.titleLength).toEqual(['/en/c']);
  expect(audit.brandOnlyLength).toEqual(['/en/b']);
  expect(reviewSeo(after, after)).toEqual([]);
  expect(reviewSeo([original], after).map((i) => i.level)).toEqual([
    'Warning',
    'Info',
  ]);
  expect(reviewSeo([info], [page('/en/b', 'B'.repeat(61))])[0].level).toBe(
    'Warning',
  );
  expect(reviewSeo([warning], [page('/en/c', 'C'.repeat(49))])).toEqual([]);
  expect(reviewSeo([warning], [page('/en/c', 'C'.repeat(63))])).toHaveLength(1);
});

it('identifies new duplicate peers without blaming unchanged pages or platform aliases', () => {
  const a = page('/en/a', 'same'),
    b = page('/en/b', 'same'),
    c = page('/en/c', 'same');
  const platform = {
    ...page('/en/a/web', 'same'),
    canonicalUrl: a.canonicalUrl,
  };
  const delta = reviewSeo([a, b], [a, b, c, platform]);
  expect(delta).toHaveLength(1);
  expect(delta[0]).toMatchObject({
    url: c.url,
    title: c.title,
    peers: [a.url, b.url],
  });
  expect(reviewSeo([a, b, c], [a, b])).toEqual([]);
  expect(
    reviewSeo([a], [a, platform, { ...platform, url: '/en/a/ios' }]),
  ).toHaveLength(2);
});

it('handles summaries, hidden additions and a fixed PR', () => {
  const fallback = getAppBranding('en').description;
  const b = page('/en/b', 'B', fallback);
  const c = page('/en/c', 'C', fallback);
  const added = {
    file: 'content/docs/en/b.md',
    issue: 'missing',
    blocking: true,
  };
  const delta = reviewSeo(
    [original, c],
    [original, b, c],
    [{ ...added, url: b.url }],
  );
  expect(delta).toHaveLength(1);
  expect(delta[0]).toMatchObject({
    level: 'Error',
    url: b.url,
    title: b.title,
  });
  expect(reviewSeo([original], [original], [added])[0].url).toBe(added.file);
  expect(
    reviewSeo([original], [{ ...original, description: 'Too short' }]),
  ).toHaveLength(1);
  expect(
    reviewSeo(
      [original],
      [original, page('/en/d', 'D', original.description)],
    )[0].issue,
  ).toMatch(/duplicate description/i);
  expect(renderSeoComment([], 1807)).toContain('No new');
});

it('escapes untrusted Markdown, keeps actual preview links, and caps long reports', () => {
  const b = page('/en/b', 'A | @team <tag> [link](bad)\n`code`', 'Short');
  const issues = reviewSeo([original], [original, b]);
  const body = renderSeoComment(issues, 1807);
  expect(body).toContain('https://docs-portal-pr-1807.vercel.app/en/b');
  expect(body).not.toMatch(/@team|<tag>|\[link\]\(bad\)/);
  expect(body).toContain('Agora Docs');
  expect(renderSeoComment(Array(400).fill(issues[0]), 1807)).toContain(
    '<details>',
  );
  expect(
    renderSeoComment(Array(400).fill(issues[0]), 1807).length,
  ).toBeLessThan(60000);
});

it('uses the same checked-out merge parent for the source and published comparisons', async () => {
  const { readFileSync } = await import('node:fs');
  const { load } = await import('js-yaml');
  const workflow = load(
    readFileSync('.github/workflows/english-search-pr.yml', 'utf8'),
  ) as {
    jobs: Record<
      string,
      {
        steps: { id?: string; run?: string; env?: Record<string, string> }[];
        permissions?: Record<string, string>;
      }
    >;
  };
  const { steps } = workflow.jobs.candidate;
  const base = steps.find((step) => step.id === 'baseline');
  expect(base?.run).toContain('git rev-parse HEAD^1');
  expect(base?.run).toContain('git rev-parse HEAD^2');
  expect(steps.flatMap((step) => step.env?.SEO_BASE_SHA ?? [])).toEqual([
    expect.stringContaining('steps.baseline.outputs.sha'),
    expect.stringContaining('steps.baseline.outputs.sha'),
  ]);
  expect(workflow.jobs['seo-comment'].permissions).toEqual({
    'pull-requests': 'write',
  });
  expect(JSON.stringify(workflow.jobs['seo-comment'])).not.toContain(
    'actions/checkout',
  );
});
