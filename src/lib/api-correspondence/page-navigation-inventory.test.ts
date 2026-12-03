import { describe, expect, it, vi } from 'vitest';
import { zhCNApiReferenceCards } from '../api-reference-cards-data.zh-cn';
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
