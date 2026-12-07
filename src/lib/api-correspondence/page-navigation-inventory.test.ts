import { describe, expect, it, vi } from 'vitest';
import { zhCNApiReferenceCards } from '../api-reference-cards-data.zh-cn';
import { resolveApiPageNavigation } from './page-navigation';
import { buildApiPageNavigation } from './page-navigation-build';
import { collectPublishedApiPages } from './page-navigation-inventory';

function fixture() {
  const entry = zhCNApiReferenceCards.all.find(
    (entry) => entry.productId === 'rtc' && entry.platform === 'macOS',
  );
  if (!entry) throw new Error('Missing catalog fixture');
  const source = {
    url: '/zh-CN/api-reference/rtc/macos/publishnsubscribe',
    path: 'zh-CN/api-reference/rtc/macos/(current)/publishnsubscribe.mdx',
    data: { title: '发布和订阅', load: vi.fn() },
  };
  source.data.load.mockResolvedValue({
    _exports: {
      apiPageMetadata: {
        schemaVersion: 1,
        sourcePath: source.path,
        fingerprint: 'a'.repeat(64),
        documentId: 'toc_publishnsubscribe',
      },
    },
  });
  const payload = {
    activePath: source.url,
    body: { kind: 'mdx', contentPath: source.path },
    sidebarHeader: {
      versionSwitcher: {
        currentId: 'current',
        versions: [{ id: 'current', label: 'v4.7.0' }],
      },
    },
  };
  return { source, payload, entry };
}
describe('page publication and declared current version inventory', () => {
  it('uses actual payloads and current compiler evidence on every run', async () => {
    const { source, payload, entry } = fixture();
    const load = vi
      .fn()
      .mockResolvedValueOnce(payload)
      .mockResolvedValueOnce({ redirectUrl: '/moved' });
    const resolve = () => entry,
      publication = () => ({ searchable: true, version: '4.7.0' });
    const first = await collectPublishedApiPages(
      [source],
      load,
      resolve,
      publication,
    );
    expect(first.pages[0]).toMatchObject({
      routeKey: 'publishnsubscribe',
      documentId: 'toc_publishnsubscribe',
      version: 'v4.7.0',
      catalogHref: entry.href,
    });
    expect(
      (await collectPublishedApiPages([source], load, resolve, publication))
        .pages,
    ).toEqual([]);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it.each([
    'missing',
    'other-body',
    'non-canonical',
    'non-mdx',
    'historical',
    'wrong-version',
  ] as const)('excludes %s destinations', async (kind) => {
    const { source, payload, entry } = fixture();
    if (kind === 'other-body') payload.body.contentPath += '.other';
    if (kind === 'non-canonical') payload.activePath += '/another';
    if (kind === 'non-mdx') payload.body.kind = 'platform-group';
    if (kind === 'wrong-version')
      payload.sidebarHeader.versionSwitcher.versions[0].label = 'v4.6.0';
    const collected = await collectPublishedApiPages(
      [source],
      async () => (kind === 'missing' ? null : payload),
      () => entry,
      () => ({ searchable: kind !== 'historical', version: '4.7.0' }),
    );
    expect(collected.pages).toEqual([]);
    expect(source.data.load).not.toHaveBeenCalled();
  });
  it('fails generation when compiled identity is absent or from another source', async () => {
    const { source, payload, entry } = fixture();
    source.data.load.mockResolvedValue({ _exports: {} });
    await expect(
      collectPublishedApiPages(
        [source],
        async () => payload,
        () => entry,
        () => ({ searchable: true, version: '4.7.0' }),
      ),
    ).rejects.toThrow(/identity missing/);
  });
});

describe('cloud recording server SDK page correspondence', () => {
  it.each(['struct', 'enum', 'basicauthcredential'])(
    'switches the real Go and Java %s document in both directions',
    async (topic) => {
      const entries = ['go', 'java'].map((platformId) => {
        const entry = zhCNApiReferenceCards.all.find(
          (e) =>
            e.productId === 'cloud-recording' && e.platformId === platformId,
        );
        if (!entry) throw new Error('Missing cloud recording catalog');
        return entry;
      });
      const sources = entries.map((entry) => {
        const root = entry.href.slice(0, entry.href.lastIndexOf('/'));
        const url = `${root}/${topic}.${entry.platformId}`;
        const path = `${url.slice(1)}.mdx`;
        return {
          url,
          path,
          data: {
            title: topic,
            load: async () => ({
              _exports: {
                apiPageMetadata: {
                  schemaVersion: 1,
                  sourcePath: path,
                  fingerprint: (entry.platformId === 'go' ? 'a' : 'b').repeat(
                    64,
                  ),
                },
              },
            }),
          },
        };
      });
      const collected = await collectPublishedApiPages(
        sources,
        async (url) => ({
          activePath: url,
          body: { kind: 'mdx', contentPath: `${url.slice(1)}.mdx` },
        }),
        (url) =>
          entries.find((entry) =>
            url.startsWith(
              `${entry.href.slice(0, entry.href.lastIndexOf('/'))}/`,
            ),
          ),
        () => ({ searchable: true }),
      );
      expect(collected.pages).toHaveLength(2);
      expect(collected.pages.map((page) => page.routeKey)).toEqual([
        topic,
        topic,
      ]);
      const index = buildApiPageNavigation(collected.pages);
      for (const [position, source] of sources.entries()) {
        const target = entries[1 - position];
        const context = resolveApiPageNavigation(
          index,
          source.url,
          source.path,
          {
            schemaVersion: 1,
            sourcePath: source.path,
            fingerprint: (position === 0 ? 'a' : 'b').repeat(64),
          },
          'cloud-recording',
          () => ({ searchable: true }),
        );
        expect(context.targets[target.href]?.url).toBe(
          sources[1 - position].url,
        );
      }
    },
  );
});
