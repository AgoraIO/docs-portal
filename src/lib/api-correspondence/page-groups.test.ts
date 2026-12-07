import { describe, expect, it } from 'vitest';
import registry from '../../../content/api-correspondence/page-groups.zh-cn.json';
import generated from '../../generated/api-page-navigation.json';
import { resolveApiPageNavigation } from './page-navigation';
import { buildApiPageNavigation } from './page-navigation-build';

describe('explicit RTC server document families', () => {
  it.each(registry.groups)(
    '$id navigates every language to the explicitly identified document',
    (group) => {
      const index = buildApiPageNavigation(
        Object.values(generated.pages),
        registry.groups,
      );
      for (const member of group.members) {
        const source = index.pages[member.url];
        const context = resolveApiPageNavigation(
          index,
          source.url,
          source.sourcePath,
          {
            schemaVersion: 1,
            sourcePath: source.sourcePath,
            fingerprint: source.fingerprint,
          },
          source.productId,
        );
        for (const target of group.members.filter(
          (other) => other.url !== member.url,
        )) {
          const page = index.pages[target.url];
          expect(context.targets[page.catalogHref]?.url).toBe(target.url);
        }
      }
    },
  );
});

describe('document family evidence and ambiguity guards', () => {
  it.each([
    'fingerprint',
    'version',
    'missing',
    'evidence',
    'duplicateCatalog',
    'duplicateGroup',
    'crossProduct',
  ])('rejects %s registry changes', (kind) => {
    const groups = structuredClone(registry.groups);
    const group = groups[0],
      member = group.members[0];
    if (kind === 'fingerprint') member.fingerprint = '0'.repeat(64);
    if (kind === 'version') member.version = 'v999.0.0';
    if (kind === 'missing') member.url += '/missing';
    if (kind === 'evidence') member.evidence.sourcePath += '.other';
    if (kind === 'duplicateCatalog')
      group.members.push(structuredClone(member));
    if (kind === 'duplicateGroup') groups.push(structuredClone(group));
    if (kind === 'crossProduct') {
      group.productId = 'cloud-recording';
      group.id = 'cloud-recording/wrong';
    }
    expect(() =>
      buildApiPageNavigation(Object.values(generated.pages), groups),
    ).toThrow();
  });
  it('keeps observer interfaces and RTC local users distinct from wrappers and RTMP variants', () => {
    const local = registry.groups.find(
      (group) => group.id === 'rtc-server-sdk/localuser',
    );
    expect(local?.members.find((m) => m.url.includes('/cpp/'))?.url).toBe(
      '/zh-CN/api-reference/rtc-server-sdk/cpp/classagora-1-1rtc-1-1-i-local-user',
    );
    const observer = registry.groups.find(
      (group) => group.id === 'rtc-server-sdk/videoencodedframeobserver',
    );
    expect(observer?.members.find((m) => m.url.includes('/java/'))?.url).toBe(
      '/zh-CN/api-reference/rtc-server-sdk/java/interfaceio-1-1agora-1-1rtc-1-1-i-video-encoded-frame-observer',
    );
  });
});

it('retains every previously resolved destination of the registered documents', () => {
  const pages = Object.values(generated.pages).map((page) => {
    const { documentGroup: _group, ...original } = page as typeof page & {
      documentGroup?: string;
    };
    return original;
  });
  const baseline = buildApiPageNavigation(pages);
  const expanded = buildApiPageNavigation(pages, registry.groups);
  const resolve = (
    index: ReturnType<typeof buildApiPageNavigation>,
    url: string,
  ) => {
    const page = index.pages[url];
    return resolveApiPageNavigation(
      index,
      url,
      page.sourcePath,
      {
        schemaVersion: 1,
        sourcePath: page.sourcePath,
        fingerprint: page.fingerprint,
      },
      page.productId,
    );
  };
  for (const group of registry.groups)
    for (const member of group.members) {
      const before = resolve(baseline, member.url),
        after = resolve(expanded, member.url);
      for (const [catalog, target] of Object.entries(before.targets))
        expect(after.targets[catalog]).toEqual(target);
    }
});

it.each(['go-api', 'python-api'])(
  'does not silently omit a standalone %s class/module from the document-family contract',
  (platform) => {
    const expected = Object.values(generated.pages)
      .filter(
        (page) =>
          page.productId === 'rtc-server-sdk' &&
          page.url.includes(`/rtc-server-sdk/${platform}/`) &&
          !['overview', 'apidatatype'].includes(page.routeKey),
      )
      .map((page) => page.url)
      .sort();
    const registered = registry.groups
      .flatMap((group) => group.members)
      .filter((member) => member.url.includes(`/rtc-server-sdk/${platform}/`))
      .map((member) => member.url)
      .sort();
    expect(registered).toEqual(expected);
  },
);
