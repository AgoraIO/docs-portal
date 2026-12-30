import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addDocsNavigationPreloadMetadata,
  writeDocsNavigationPreloadIndexes,
} from './lib/docs-navigation-preload';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'docs-navigation-preload-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function payload(route: string, body: unknown) {
  const filename = path.join(root, '__static/docs', `${route}.json`);
  await mkdir(path.dirname(filename), { recursive: true });
  await writeFile(filename, JSON.stringify(body));
  return { url: `/${route}` };
}

async function asset(filename: string) {
  await mkdir(path.join(root, 'assets'), { recursive: true });
  await writeFile(path.join(root, filename), '');
}

describe('static navigation preload indexes', () => {
  it('uses the exact content path and omits platform views, aliases and absent chunks', async () => {
    await asset('assets/core-concepts-a1b2c3d4.js');
    const body = { kind: 'mdx', contentPath: 'en/introduction/core.mdx' };
    const pages = [
      await payload('en/introduction/core-concepts', {
        activePath: '/en/introduction/core-concepts',
        body,
      }),
      await payload('en/introduction/alias', {
        activePath: '/en/introduction/core-concepts',
        body,
      }),
      await payload('en/introduction/platform', {
        activePath: '/en/introduction/platform',
        body: { ...body, platformTabs: {} },
      }),
      await payload('en/introduction/rest', {
        activePath: '/en/introduction/rest',
        body: { kind: 'openapi' },
      }),
      await payload('en/introduction/retired', {
        redirectUrl: '/en/introduction/core-concepts',
      }),
      await payload('en/introduction/missing', {
        activePath: '/en/introduction/missing',
        body: { ...body, contentPath: 'en/introduction/missing.mdx' },
      }),
      await payload('zh-CN/introduction/core-concepts', {
        activePath: '/zh-CN/introduction/core-concepts',
        body,
      }),
    ];
    const manifest = {
      'content/docs/en/introduction/core.mdx?collection=docs': {
        file: 'assets/core-concepts-a1b2c3d4.js',
        isDynamicEntry: true,
      },
      'content/docs/en/ai/core.mdx?collection=docs': {
        file: 'assets/core-other-a1b2c3d4.js',
        isDynamicEntry: true,
      },
    };

    const indexes = await writeDocsNavigationPreloadIndexes(
      root,
      pages,
      manifest,
    );
    expect(indexes?.sections).toEqual(['introduction']);
    expect(indexes?.directory).toMatch(/^\/__static\/docs-preload\/[a-f0-9]+$/);
    const index = await readFile(
      path.join(root, indexes?.directory ?? '', 'introduction.json'),
      'utf8',
    );
    expect(JSON.parse(index)).toEqual({
      '/en/introduction/core-concepts': '/assets/core-concepts-a1b2c3d4.js',
    });
    expect(
      addDocsNavigationPreloadMetadata('<head></head>', indexes),
    ).toContain(
      `<meta name="docs-navigation-preload" content="${indexes?.directory}" data-sections="introduction">`,
    );
    expect(addDocsNavigationPreloadMetadata('<head></head>', undefined)).toBe(
      '<head></head>',
    );
  });

  it('changes the index URL when a new build changes a module filename', async () => {
    const route = await payload('en/introduction/index', {
      activePath: '/en/introduction',
      body: { kind: 'mdx', contentPath: 'en/introduction/index.mdx' },
    });
    const pages = [{ url: route.url.replace(/\/index$/, '') }];
    const build = async (name: string) => {
      await asset(name);
      return writeDocsNavigationPreloadIndexes(root, pages, {
        'content/docs/en/introduction/index.mdx?collection=docs': {
          file: name,
          isDynamicEntry: true,
        },
      });
    };
    const previous = await build('assets/index-aaaaaaaa.js');
    const next = await build('assets/index-bbbbbbbb.js');

    expect(previous?.sections).toEqual(['introduction']);
    expect(next?.directory).not.toBe(previous?.directory);

    const html = addDocsNavigationPreloadMetadata('<head></head>', previous);
    const rebuiltHtml = addDocsNavigationPreloadMetadata(html, next);
    expect(rebuiltHtml).toContain(next?.directory);
    expect(rebuiltHtml).not.toContain(previous?.directory);
  });
});
