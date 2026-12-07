import { describe, expect, it, vi } from 'vitest';
import pageGroups from '../../../content/api-correspondence/page-groups.zh-cn.json';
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

describe('generated cloud recording server SDK targets', () => {
  it.each(['struct', 'enum', 'basicauthcredential'])(
    'resolves published %s documents in both directions',
    (topic) => {
      for (const platform of ['go', 'java']) {
        const target = platform === 'go' ? 'java' : 'go';
        const url = `/zh-CN/api-reference/cloud-recording/${platform}-api/${topic}.${platform}`;
        const source = generated.pages[url as keyof typeof generated.pages];
        if (!source) throw new Error(`Generated SDK page missing: ${url}`);
        const context = getApiPageNavigation(url, source.sourcePath, {
          schemaVersion: 1,
          sourcePath: source.sourcePath,
          fingerprint: source.fingerprint,
        });
        expect(context?.state).toBe('ready');
        expect(
          context?.targets[
            `/zh-CN/api-reference/cloud-recording/${target}-api/overview.${target}`
          ]?.url,
        ).toBe(
          `/zh-CN/api-reference/cloud-recording/${target}-api/${topic}.${target}`,
        );
      }
    },
  );
});

describe('published RTC server document-family navigation', () => {
  it.each(pageGroups.groups)(
    '$id is wired through the actual generated server index',
    (group) => {
      for (const member of group.members) {
        const context = getApiPageNavigation(
          member.url,
          member.evidence.sourcePath,
          {
            schemaVersion: 1,
            sourcePath: member.evidence.sourcePath,
            fingerprint: member.fingerprint,
          },
        );
        expect(context?.state).toBe('ready');
        for (const target of group.members.filter(
          (other) => other.url !== member.url,
        )) {
          const page =
            generated.pages[target.url as keyof typeof generated.pages];
          expect(context?.targets[page.catalogHref]).toMatchObject({
            url: target.url,
            version: target.version,
          });
        }
      }
    },
  );
});
