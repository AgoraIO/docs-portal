import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPublishedDocsRoutes } from '@/lib/published-docs-routes';
import { buildSharedPlatformPayloadIndex } from '@/lib/published-docs-routes.server';

vi.mock('@/lib/docs-route-preload', () => ({
  preloadDocsPageContent: vi.fn(),
}));
vi.mock('@/lib/docs-page', () => ({ getDocsPagePayload: vi.fn() }));
vi.mock('@/components/docs-shell/DocsContent', () => ({
  DocsContent: vi.fn(),
}));

const guide = '/en/ai/guide';
const group = '/en/ai/group';
const routes = createPublishedDocsRoutes({
  canonicalPaths: [
    guide,
    group,
    `${guide}/ios`,
    `${guide}/android`,
    '/zh-CN/ai/guide',
  ],
  platformPages: [
    { url: guide, platforms: ['web', 'ios', 'android', 'javascript', 'unity'] },
    { url: group, platforms: ['web', 'ios'] },
    { url: '/zh-CN/ai/guide', platforms: ['web'] },
  ],
});
const paths = routes.map(({ url }) => url);
const page = {
  activePath: guide,
  body: {
    kind: 'mdx',
    contentPath: 'en/ai/guide.mdx',
    platformTabs: {
      canonicalPlatform: 'ios',
      platforms: '["web","ios","android","javascript","flutter"]',
    },
  },
  markdownUrl: `${guide}/ios.md`,
  toc: [{ title: 'iOS only' }],
};
const split = {
  ...page,
  activePath: group,
  markdownUrl: `${group}.md`,
  body: {
    ...page.body,
    kind: 'platform-group',
    panels: [{ platform: 'ios', contentPath: 'en/ai/group/ios.mdx' }],
  },
};

let directory: string;
const requests: string[] = [];

function write(path: string, payload: unknown) {
  writeFileSync(join(directory, `${path}.json`), JSON.stringify(payload));
}

function index() {
  return buildSharedPlatformPayloadIndex(routes, paths, directory);
}

async function setup(data: unknown = index()) {
  vi.resetModules();
  vi.stubEnv('VITE_TSS_SPA_STATIC_EXPERIMENT', 'true');
  vi.stubGlobal('__GLOBAL_SHARED_PLATFORM_PAYLOADS__', data);
  const { Route } = await import('./$locale/$tab/$');
  const loader = Route.options.loader as (input: never) => Promise<unknown>;
  return (slug: string, searchStr = '') =>
    loader({
      location: { hash: 'details', searchStr },
      params: { locale: 'en', tab: 'ai', _splat: slug },
    } as never);
}

beforeEach(() => {
  directory = mkdtempSync(join(import.meta.dirname, '../../.shared-payload-'));
  mkdirSync(join(directory, 'en/ai/guide'), { recursive: true });
  write(guide, page);
  write(group, split);
  write(`${guide}/ios`, {
    ...page,
    activePath: `${guide}/ios`,
    title: 'Own page',
  });
  write(`${guide}/android`, {
    redirectUrl: '/en/ai/destination',
    statusCode: 301,
  });
  requests.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = url.replace(/^\/__static\/docs/, '');
      requests.push(path);
      const file = join(directory, path);
      return existsSync(file)
        ? new Response(readFileSync(file, 'utf8'), {
            headers: { 'content-type': 'application/json' },
          })
        : new Response(null, { status: 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

describe('shared English static platform payloads', () => {
  it('requires a matching published variant, body, panel and absent exact file', () => {
    expect(index()).toEqual({
      version: 1,
      pages: { [guide]: ['web', 'javascript'], [group]: ['ios'] },
    });
    expect(
      buildSharedPlatformPayloadIndex(routes, paths.slice(1), directory),
    ).toBeUndefined();
    write(guide, { redirectUrl: '/en/ai/elsewhere' });
    writeFileSync(join(directory, `${group}.json`), '{');
    expect(index()?.pages).toEqual({});
  });

  it('projects the requested platform and reads fresh content on a switch', async () => {
    const load = await setup();
    await expect(load('guide/web')).resolves.toMatchObject({
      activePath: guide,
      markdownUrl: `${guide}/web.md`,
      body: { platformTabs: { initialPlatform: 'web' } },
      toc: [],
    });
    write(guide, { ...page, title: 'Updated guide' });
    await expect(load('guide/javascript')).resolves.toMatchObject({
      title: 'Updated guide',
      body: { platformTabs: { initialPlatform: 'javascript' } },
    });
    await expect(load('group/ios')).resolves.toMatchObject({
      body: { ...split.body, platformTabs: { initialPlatform: 'ios' } },
      toc: split.toc,
    });
    expect(requests).toEqual([
      `${guide}.json`,
      `${guide}.json`,
      `${group}.json`,
    ]);
  });

  it.each([
    ['guide', '?platform=Web&x=1&x=2', 'web'],
    ['guide', '?x=1&platform=react-js&x=2', 'javascript'],
    ['guide/web', '?platform=ios&x=1&x=2', 'web'],
  ])(
    'redirects %s%s before fetching the target once',
    async (slug, search, target) => {
      const load = await setup();
      await expect(load(slug, search)).rejects.toMatchObject({
        options: { href: `${guide}/${target}?x=1&x=2#details` },
      });
      expect(requests).toEqual([]);
      await expect(load(`guide/${target}`, '?x=1&x=2')).resolves.toMatchObject({
        body: { platformTabs: { initialPlatform: target } },
      });
      expect(requests).toEqual([`${guide}.json`]);
    },
  );

  it('keeps exact pages, redirects and alias files ahead of the parent', async () => {
    write(`${guide}/react-js`, { ...page, title: 'Exact alias' });
    const load = await setup();
    await expect(load('guide/ios')).resolves.toMatchObject({
      title: 'Own page',
    });
    await expect(load('guide/android', '?x=1')).rejects.toMatchObject({
      options: { href: '/en/ai/destination?x=1#details', statusCode: 301 },
    });
    await expect(load('guide/react-js')).resolves.toMatchObject({
      title: 'Exact alias',
    });
    expect(requests).toEqual([
      `${guide}/ios.json`,
      `${guide}/android.json`,
      `${guide}/react-js.json`,
    ]);
  });

  it('preserves alias fallback and leaves unknown query values alone', async () => {
    const load = await setup();
    await expect(load('guide/react-js')).resolves.toMatchObject({
      body: { platformTabs: { initialPlatform: 'javascript' } },
    });
    await expect(load('guide', '?platform=unknown')).resolves.toMatchObject(
      page,
    );
    expect(requests).toEqual([
      `${guide}/react-js.json`,
      `${guide}.json`,
      `${guide}.json`,
    ]);
  });

  it('ignores the index for Chinese pages and server reads', async () => {
    await setup({ version: 1, pages: { '/zh-CN/ai/guide': ['web'] } });
    const { getSharedStaticPlatformRoute } = await import(
      '@/lib/docs-static-manifest'
    );
    expect(getSharedStaticPlatformRoute('/zh-CN/ai/guide/web')).toBeUndefined();

    vi.stubEnv('SSR', true);
    await setup();
    const server = await import('@/lib/docs-static-manifest');
    expect(server.getSharedStaticPlatformRoute(`${guide}/web`)).toBeUndefined();
  });

  it('does not turn missing or unsupported routes into pages', async () => {
    const load = await setup();
    for (const slug of [
      'missing/web',
      'guide/unknown',
      'guide/unity',
      'group/web',
    ]) {
      await expect(load(slug)).rejects.toMatchObject({ isNotFound: true });
    }
    expect(requests).toEqual([
      '/en/ai/missing/web.json',
      '/en/ai/missing.json',
      `${guide}/unknown.json`,
      `${guide}/unity.json`,
      `${guide}.json`,
      `${group}/web.json`,
      `${group}.json`,
    ]);
  });

  it.each([null, { version: 2, pages: { [guide]: ['web'] } }])(
    'retains exact-first lookup with an absent or incompatible index (%j)',
    async (data) => {
      const load = await setup(data);
      await expect(load('guide/web')).resolves.toMatchObject({
        activePath: guide,
      });
      expect(requests).toEqual([`${guide}/web.json`, `${guide}.json`]);
    },
  );

  it('rechecks the fetched parent and surfaces errors without probing siblings', async () => {
    const load = await setup();
    for (const bad of [
      { ...page, activePath: '/en/ai/elsewhere' },
      { redirectUrl: '/en/ai/elsewhere' },
      { ...page, body: undefined },
      { ...page, body: { ...page.body, contentPath: '' } },
      {
        ...page,
        body: { ...page.body, platformTabs: { platforms: '["ios"]' } },
      },
      { ...page, body: { ...page.body, kind: 'openapi' } },
    ]) {
      write(guide, bad);
      await expect(load('guide/web')).rejects.toMatchObject({
        isNotFound: true,
      });
    }
    writeFileSync(join(directory, `${guide}.json`), '{');
    await expect(load('guide/web')).rejects.toThrow(SyntaxError);
    rmSync(join(directory, `${guide}.json`));
    await expect(load('guide/web')).rejects.toMatchObject({ isNotFound: true });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response('html', { headers: { 'content-type': 'text/html' } }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 500 })),
    );
    await expect(load('guide/web')).rejects.toMatchObject({ isNotFound: true });
    await expect(load('guide/web')).rejects.toThrow(
      'Failed to load static docs payload: 500',
    );
    expect(requests.every((url) => url === `${guide}.json`)).toBe(true);
  });
});
