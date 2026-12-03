import { describe, expect, it, vi } from 'vitest';
import generated from '../../generated/api-page-navigation.json';
import { resolveCnSdkPublication } from '../search/cn-sdk-publication.server';
import { getApiPageNavigation } from './page-navigation.server';

vi.mock('../search/cn-sdk-publication.server', async (original) => {
  const actual =
    await original<typeof import('../search/cn-sdk-publication.server')>();
  return {
    ...actual,
    resolveCnSdkPublication: vi.fn(actual.resolveCnSdkPublication),
  };
});
describe('server publication validation', () => {
  it('rejects a parent-only version change even when the bundled body fingerprint still matches', () => {
    const source = Object.values(generated.pages).find(
      (page) => page.url === '/zh-CN/api-reference/rtc/macos/publishnsubscribe',
    );
    if (!source) throw new Error('Missing real source fixture');
    const metadata = {
      schemaVersion: 1 as const,
      sourcePath: source.sourcePath,
      fingerprint: source.fingerprint,
    };
    expect(
      getApiPageNavigation(source.url, source.sourcePath, metadata)?.state,
    ).toBe('ready');
    const actual = vi.mocked(resolveCnSdkPublication).getMockImplementation();
    if (!actual) throw new Error('Missing publication implementation');
    vi.mocked(resolveCnSdkPublication).mockImplementation((url) =>
      url === source.url
        ? { searchable: true, version: '999.0.0' }
        : actual(url),
    );
    try {
      expect(
        getApiPageNavigation(source.url, source.sourcePath, metadata),
      ).toMatchObject({ state: 'incompatible', targets: {} });
    } finally {
      vi.mocked(resolveCnSdkPublication).mockImplementation(actual);
    }
  });
});
