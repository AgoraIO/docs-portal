import { describe, expect, it, vi } from 'vitest';
import { collectPublishedRtcMembers } from './inventory';
import { resolveCurrentRtcApiScope } from './scopes.server';
import { fixturePage } from './test-fixtures';

function fixture() {
  const page = fixturePage();
  const source = {
    url: page.url,
    path: 'zh-CN/api-reference/rtc/cpp-all-platforms/(current)/network.mdx',
    data: {
      load: vi
        .fn()
        .mockResolvedValue({ _exports: { rtcApiMembers: page.metadata } }),
    },
  };
  const payload = {
    activePath: source.url,
    body: { kind: 'mdx', contentPath: source.path },
  };
  return { source, payload };
}
describe('actual published member inventory', () => {
  it('revalidates publication on an unchanged source after a redirect change', async () => {
    const { source, payload } = fixture();
    const load = vi
      .fn()
      .mockResolvedValueOnce(payload)
      .mockResolvedValueOnce({ redirectUrl: '/another-page' });
    expect(
      (
        await collectPublishedRtcMembers(
          [source],
          load,
          resolveCurrentRtcApiScope,
        )
      ).pages,
    ).toHaveLength(1);
    const second = await collectPublishedRtcMembers(
      [source],
      load,
      resolveCurrentRtcApiScope,
    );
    expect(second.pages).toEqual([]);
    expect(second.excluded[0].reason).toBe('redirect-or-other-canonical-body');
    expect(load).toHaveBeenCalledTimes(2);
    expect(source.data.load).toHaveBeenCalledOnce();
  });
  it.each(['missing', 'canonical', 'body', 'version', 'scope'] as const)(
    'excludes an invalid %s target',
    async (kind) => {
      const { source, payload } = fixture();
      if (kind === 'canonical') payload.activePath += '/another';
      if (kind === 'body') payload.body.contentPath += '.different';
      if (kind === 'version')
        source.path = source.path.replace('(current)', '4.6.0');
      if (kind === 'scope')
        source.url = source.url.replace('cpp-all-platforms', 'react-native');
      const result = await collectPublishedRtcMembers(
        [source],
        async () => (kind === 'missing' ? null : payload),
        resolveCurrentRtcApiScope,
      );
      expect(result.pages).toEqual([]);
      expect(source.data.load).not.toHaveBeenCalled();
    },
  );
  it('reads current compiled evidence again after toolchain output changes', async () => {
    const { source, payload } = fixture();
    const first = await collectPublishedRtcMembers(
      [source],
      async () => payload,
      resolveCurrentRtcApiScope,
    );
    const changed = structuredClone(first.pages[0].metadata);
    changed.fingerprint = 'e'.repeat(64);
    source.data.load.mockResolvedValue({
      _exports: { rtcApiMembers: changed },
    });
    const second = await collectPublishedRtcMembers(
      [source],
      async () => payload,
      resolveCurrentRtcApiScope,
    );
    expect(second.pages[0].metadata.fingerprint).toBe(changed.fingerprint);
    expect(source.data.load).toHaveBeenCalledTimes(2);
  });
});
