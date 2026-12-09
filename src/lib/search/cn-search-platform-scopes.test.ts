import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { readCnDocsMetaScopes } from './cn-docs-meta-scopes.server.mjs';
import { createCnSearchPlatformPolicy } from './cn-search-platform-scopes.mjs';
import { isCnSearchPlatform } from './cn-search-platforms';

const versions = [{ id: 'current', label: 'v1.0.0', path: '.' }];

describe('Chinese search platform tags from publication metadata', () => {
  // A product and directories that exist in no route table.
  const sdk = '/zh-CN/api-reference/holo-call/dotnet-desktop';
  const guide = '/zh-CN/realtime-media/holo-call';
  const resolve = createCnSearchPlatformPolicy([
    {
      scopeUrl: sdk,
      navScope: {
        versions,
        searchPlatforms: ['csharp', 'macos'],
        searchPlatformOverrides: [
          {
            path: 'media/spatial-anchors',
            searchPlatforms: ['csharp', 'macos', 'windows'],
          },
        ],
        versionOverrides: [
          { path: 'native-core', versions, searchPlatforms: ['client-cpp'] },
        ],
      },
    },
    {
      scopeUrl: guide,
      navScope: { searchPlatformAliases: { cpp: 'client-cpp' } },
    },
    {
      scopeUrl: '/zh-CN/api-reference/holo-call/server',
      navScope: { versions },
    },
  ]);

  it('tags a new SDK scope, its nested publication and its history without code changes', () => {
    expect(resolve(`${sdk}/channel`)).toEqual({
      searchPlatforms: ['csharp', 'macos'],
    });
    expect(resolve(`${sdk}/0.9.0/channel#join`)).toEqual({
      searchPlatforms: ['csharp', 'macos'],
    });
    expect(resolve(`${sdk}/native-core/classes/engine`)).toEqual({
      searchPlatforms: ['client-cpp'],
    });
    expect(resolve(`${guide}/get-started/quick-start`)).toEqual({
      searchPlatformAliases: { cpp: 'client-cpp' },
    });
    // One page applies more widely. Its fragment keeps the page's facets; its
    // siblings, descendants and the same file name in a history folder do not.
    expect(resolve(`${sdk}/media/spatial-anchors#create`)).toEqual({
      searchPlatforms: ['csharp', 'macos', 'windows'],
    });
    for (const other of [
      'media/spatial-anchors-v2',
      'media/spatial-anchors/details',
      'media/overview',
      '0.9.0/media/spatial-anchors',
    ])
      expect(resolve(`${sdk}/${other}`)).toEqual({
        searchPlatforms: ['csharp', 'macos'],
      });
    // No tag: neighbouring names and untagged publications inherit nothing.
    expect(resolve(`${sdk}-legacy/channel`)).toEqual({});
    expect(
      resolve('/zh-CN/api-reference/holo-call/server/cpp/overview'),
    ).toEqual({});
  });

  it('exports the facets of a new scope that exists only in metadata', async () => {
    // A checkout whose only publications are the new SDK and its guide.
    const root = mkdtempSync(path.join(tmpdir(), 'cn-search-platforms-'));
    const writeMeta = (directory: string, meta: object) => {
      const target = path.join(root, 'content/docs/zh-CN', directory);
      mkdirSync(target, { recursive: true });
      writeFileSync(path.join(target, 'meta.json'), JSON.stringify(meta));
    };
    writeMeta('api-reference/holo-call/dotnet-desktop/(current)', {});
    writeMeta('api-reference/holo-call/dotnet-desktop', {
      title: '.NET Desktop',
      navScope: { versions, searchPlatforms: ['csharp', 'macos'] },
    });
    writeMeta('realtime-media/holo-call', {
      title: 'Holo Call',
      navScope: { searchPlatformAliases: { cpp: 'client-cpp' } },
    });
    vi.resetModules();
    const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root);
    try {
      const { exportPublishedCnRecords } = await import('./cn-records.server');
      const variant = (product: string) => ({
        url: `/zh-CN/realtime-media/${product}/quick-start/cpp`,
        canonicalPath: `/zh-CN/realtime-media/${product}/quick-start`,
        markdownPath: `/zh-CN/realtime-media/${product}/quick-start/cpp.md`,
        platform: 'cpp' as const,
        defaultPlatform: 'cpp' as const,
      });
      // The routes have the shape of every existing manifest and caller.
      const routes = [
        {
          url: `${sdk}/channel`,
          canonicalPath: `${sdk}/channel`,
          markdownPath: `${sdk}/channel.md`,
        },
        variant('holo-call'),
        variant('other'),
      ];
      const records = await exportPublishedCnRecords({
        routes,
        pages: routes.map((route) => ({
          url: route.canonicalPath,
          title: '频道',
        })),
        readMarkdown: async () => '# 频道\n\n## 加入\n\n说明。',
      });
      const platformsOf = (page: string) =>
        new Set(
          records
            .filter((record) => record.url.split('#')[0] === page)
            .map((record) => JSON.stringify(record.platform)),
        );
      expect(
        platformsOf('/api-reference/holo-call/dotnet-desktop/channel'),
      ).toEqual(new Set(['["csharp","macos"]']));
      expect(platformsOf('/realtime-media/holo-call/quick-start/cpp')).toEqual(
        new Set(['["client-cpp"]']),
      );
      expect(platformsOf('/realtime-media/other/quick-start/cpp')).toEqual(
        new Set(['["cpp"]']),
      );
    } finally {
      cwd.mockRestore();
      vi.resetModules();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('rejects a facet that search does not offer', () => {
    expect(() =>
      createCnSearchPlatformPolicy(
        [{ scopeUrl: sdk, navScope: { searchPlatforms: ['dotnet-desktop'] } }],
        isCnSearchPlatform,
      ),
    ).toThrow('Unknown search platform "dotnet-desktop"');
    // Every maintained tag is a facet that search offers.
    expect(() =>
      createCnSearchPlatformPolicy(readCnDocsMetaScopes(), isCnSearchPlatform),
    ).not.toThrow();
  });

  // The tags that replaced the route tables of #1560, #1565 and #1582.
  it.each([
    ['/zh-CN/api-reference/rtc/react-sdk/hooks', ['react']],
    ['/zh-CN/api-reference/rtc/react-sdk/2.4.0/hooks', ['react']],
    [
      '/zh-CN/api-reference/rtc/react-sdk/web-sdk/interfaces/iagorartc',
      ['web'],
    ],
    [
      '/zh-CN/api-reference/rtc/csharp-windows/enum-clientroletype',
      ['csharp', 'windows'],
    ],
    ['/zh-CN/api-reference/rtm/android/configuration', ['android']],
    [
      '/zh-CN/api-reference/rtm/android/2.2.8/toc-configuration/configuration',
      ['android'],
    ],
    ['/zh-CN/api-reference/rtm/cpp/configuration', ['client-cpp']],
    [
      '/zh-CN/api-reference/rtc/cpp-all-platforms/audio/audio-basic',
      ['cpp-all-platforms', 'windows'],
    ],
    [
      '/zh-CN/api-reference/rtc/cpp-all-platforms/video/video-prenpro/watermark',
      ['cpp-all-platforms', 'windows'],
    ],
    [
      '/zh-CN/api-reference/rtc/cpp-all-platforms/4.6.2/video/video-prenpro/watermark',
      ['cpp-all-platforms', 'windows'],
    ],
    ['/zh-CN/api-reference/rtc-server-sdk/cpp/overview', undefined],
    ['/zh-CN/api-reference/rtc/web/overview', undefined],
  ])('keeps the maintained tag of %s', (path, searchPlatforms) => {
    const maintained = createCnSearchPlatformPolicy(readCnDocsMetaScopes());
    expect(maintained(path).searchPlatforms).toEqual(searchPlatforms);
    expect(
      maintained('/zh-CN/realtime-media/rtm/get-started/quick-start')
        .searchPlatformAliases,
    ).toEqual({ cpp: 'client-cpp' });
    expect(
      maintained('/zh-CN/realtime-media/rtc/get-started/quick-start')
        .searchPlatformAliases,
    ).toBeUndefined();
  });
});
