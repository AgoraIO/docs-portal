import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('fails only the missing cross-page Markdown fragment, even with a query string', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-anchor-check-'));
  try {
    mkdirSync(join(dir, '__static'));
    mkdirSync(join(dir, 'en'));
    writeFileSync(
      join(dir, '__static/docs-routes.json'),
      JSON.stringify([{ url: '/en/guide', markdownPath: '/en/guide.md' }]),
    );
    writeFileSync(join(dir, '__static/docs-prerender-paths.json'), '[]');
    writeFileSync(
      join(dir, 'en/guide.md'),
      '## Setup\n\n## Setup\n\n## Notes [#custom]\n',
    );
    const check = (id: string) => {
      writeFileSync(
        join(dir, 'en.md'),
        `[Setup](en/guide.md#setup-1) [Notes](en/guide.md?x=1#${id})`,
      );
      return spawnSync(
        'node',
        ['scripts/audit-english-markdown-links.mjs', dir],
        { encoding: 'utf8' },
      );
    };
    expect(check('custom').status).toBe(0);
    const result = check('missing');
    expect(result.status).toBe(1);
    expect(JSON.parse(result.stdout)).toMatchObject({
      crossPageMarkdownAnchors: 2,
      missingMarkdownAnchors: [
        { file: '/en.md', path: '/en/guide.md', id: 'missing' },
      ],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
