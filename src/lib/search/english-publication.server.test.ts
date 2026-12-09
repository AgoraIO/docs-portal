import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

const moduleUrl = pathToFileURL(
  path.resolve('src/lib/search/english-publication.server.ts'),
);
const readPublication = (cwd: string) =>
  promisify(execFile)(
    'bun',
    [
      '-e',
      `import { readEnglishPublication } from ${JSON.stringify(moduleUrl.href)};
       console.log([...((await readEnglishPublication(new Set())).pages).keys()].join(','));`,
    ],
    { cwd, env: { ...process.env, SITE_URL: 'https://docs.agora.io' } },
  );

it('reads the English publication after a Chinese build and preserves the existing manifest', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'english-publication-'));
  const relativeManifest = 'public/__static/docs-seo.json';
  const manifest = path.join(root, relativeManifest);
  const chinese = JSON.stringify([
    {
      url: '/zh-CN/guide',
      canonicalUrl: 'https://docs.shengwang.cn/guide',
      title: 'Guide',
    },
  ]);
  const english = JSON.stringify([
    {
      url: '/en/guide',
      canonicalUrl: 'https://docs.agora.io/en/guide',
      title: 'Guide',
    },
  ]);
  try {
    await mkdir(path.dirname(manifest), { recursive: true });
    await writeFile(manifest, chinese);
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({
        scripts: { 'docs:static-payload': 'bun generate.mjs' },
      }),
    );
    await writeFile(
      path.join(root, 'generate.mjs'),
      `
      if (process.env.VITE_DOCS_REGION !== 'global') throw new Error('Expected a global build');
      await Bun.write(process.env.ENGLISH_SEARCH_BUILD_DIR + '/${relativeManifest}', ${JSON.stringify(english)});
    `,
    );

    expect((await readPublication(root)).stdout.trim()).toBe('/en/guide');
    expect(await readFile(manifest, 'utf8')).toBe(chinese);

    await writeFile(manifest, '[]');
    await expect(readPublication(root)).rejects.toThrow(
      'no canonical English pages',
    );
    await writeFile(
      manifest,
      english.replace('https://docs.agora.io', 'https://wrong.example'),
    );
    await expect(readPublication(root)).rejects.toThrow(
      'Unexpected site origin',
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
