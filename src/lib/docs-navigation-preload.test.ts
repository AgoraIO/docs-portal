import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadDocsNavigationIndex,
  preloadDocsNavigationModule,
} from './docs-navigation-preload';
import {
  readStaticDocsPayload,
  resolvePlatformStaticDocsPayload,
} from './docs-static-manifest';

const directory = '/__static/docs-preload/1234567890abcdef';
const target = '/en/introduction/core-concepts';
const chunk = '/assets/core-concepts-a1b2c3d4.js';

function installMetadata(indexDirectory = directory) {
  const meta = document.createElement('meta');
  meta.name = 'docs-navigation-preload';
  meta.content = indexDirectory;
  meta.dataset.sections = 'introduction';
  document.head.append(meta);
}

afterEach(() => {
  document.head
    .querySelectorAll(
      'meta[name=docs-navigation-preload], link[rel=modulepreload]',
    )
    .forEach((element) => {
      element.remove();
    });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('static docs navigation preload', () => {
  it('continues loading page JSON while its index is still pending', async () => {
    installMetadata();
    let finishIndex: (response: Response) => void = () => {};
    const index = new Promise<Response>((resolve) => {
      finishIndex = resolve;
    });
    const get = vi.fn((url: string) =>
      url.startsWith(directory)
        ? index
        : Promise.resolve(Response.json({ body: 'page' })),
    );
    vi.stubGlobal('fetch', get);
    const loading = loadDocsNavigationIndex('/en/introduction');
    await expect(
      readStaticDocsPayload({
        locale: 'en',
        preloadModule: true,
        tab: 'introduction',
        slugSegments: ['core-concepts'],
      }),
    ).resolves.toEqual({ body: 'page' });
    expect(document.head.querySelector('link[rel=modulepreload]')).toBeNull();
    finishIndex(Response.json({ [target]: chunk }));
    await loading;

    await readStaticDocsPayload({
      locale: 'en',
      tab: 'introduction',
      slugSegments: ['core-concepts'],
    });
    expect(document.head.querySelector('link[rel=modulepreload]')).toBeNull();

    get.mockImplementationOnce(async () => {
      expect(
        document.head
          .querySelector('link[rel=modulepreload]')
          ?.getAttribute('href'),
      ).toBe(chunk);
      return Response.json({ body: 'page' });
    });
    await readStaticDocsPayload({
      locale: 'en',
      preloadModule: true,
      tab: 'introduction',
      slugSegments: ['core-concepts'],
    });
    preloadDocsNavigationModule(target);
    expect(
      document.head.querySelectorAll('link[rel=modulepreload]'),
    ).toHaveLength(1);
    expect(get.mock.calls.map(([url]) => url)).toEqual([
      `${directory}/introduction.json`,
      '/__static/docs/en/introduction/core-concepts.json',
      '/__static/docs/en/introduction/core-concepts.json',
      '/__static/docs/en/introduction/core-concepts.json',
    ]);
  });

  it('does not preload the parent module for an invalid platform-suffixed route', async () => {
    installMetadata('/__static/docs-preload/ffffffffffffffff');
    const get = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ [target]: '/assets/core-fallback-b2c3d4e5.js' }),
      )
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(Response.json({ body: { kind: 'mdx' } }));
    vi.stubGlobal('fetch', get);
    await loadDocsNavigationIndex('/en/introduction');

    await expect(
      resolvePlatformStaticDocsPayload({
        locale: 'en',
        preloadModule: true,
        tab: 'introduction',
        slugSegments: ['core-concepts', 'ios'],
      }),
    ).resolves.toBeNull();
    expect(document.head.querySelector('link[rel=modulepreload]')).toBeNull();
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('keeps stale or unavailable indexes optional and ignores unsafe module URLs', async () => {
    installMetadata('/__static/docs-preload/fedcba0987654321');
    const get = vi
      .fn()
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(
        Response.json({ [target]: '//elsewhere.example/chunk.js' }),
      );
    vi.stubGlobal('fetch', get);
    await loadDocsNavigationIndex('/en/introduction');
    preloadDocsNavigationModule(target);
    await loadDocsNavigationIndex('/en/introduction');
    preloadDocsNavigationModule(target);

    expect(get).toHaveBeenCalledTimes(2);
    expect(document.head.querySelector('link[rel=modulepreload]')).toBeNull();
  });
});
