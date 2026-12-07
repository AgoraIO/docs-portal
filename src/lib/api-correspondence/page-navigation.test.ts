import { describe, expect, it } from 'vitest';
import { zhCNApiReferenceCards } from '../api-reference-cards-data.zh-cn';
import {
  type ApiPageMetadata,
  isApiPageNavigationEntry,
  normalizeApiPageRouteKey,
  type PublishedApiPage,
  resolveApiPageNavigation,
} from './page-navigation';
import { buildApiPageNavigation } from './page-navigation-build';

function page(
  platform: string,
  slug = 'publishnsubscribe',
  productId = 'rtc',
): PublishedApiPage {
  return {
    url: `/zh-CN/api-reference/${productId}/${platform}/${slug}`,
    sourcePath: `zh-CN/api-reference/${productId}/${platform}/(current)/${slug}.mdx`,
    productId,
    catalogHref: `/zh-CN/api-reference/${productId}/${platform}/rtc-api-overview`,
    routeKey: slug,
    title: '发布和订阅',
    version: platform === 'macos' ? 'v4.7.0' : 'v4.7.1',
    fingerprint: (platform === 'macos' ? 'a' : 'b').repeat(64),
    documentId: 'toc_publishnsubscribe',
  };
}
function context(
  pages: PublishedApiPage[],
  source = pages[0],
  change: Partial<ApiPageMetadata> = {},
) {
  return resolveApiPageNavigation(
    buildApiPageNavigation(pages),
    source.url,
    source.sourcePath,
    {
      schemaVersion: 1,
      sourcePath: source.sourcePath,
      fingerprint: source.fingerprint,
      documentId: source.documentId,
      ...change,
    },
    source.productId,
  );
}
describe('published corresponding API pages', () => {
  it('maps macOS publish/subscribe to Android and back with explicit SDK versions', () => {
    const mac = page('macos'),
      android = page('android');
    expect(context([mac, android]).targets[android.catalogHref]).toEqual({
      url: android.url,
      title: '发布和订阅',
      version: 'v4.7.1',
    });
    expect(
      context([mac, android], android).targets[mac.catalogHref],
    ).toMatchObject({ url: mac.url, version: 'v4.7.0' });
  });
  it('keeps a verified document identity when platform route organization differs', () => {
    const mac = page('macos'),
      android = page('android', 'video/publish');
    expect(context([mac, android]).targets[android.catalogHref]?.url).toBe(
      android.url,
    );
  });
  it('does not invent a counterpart when the target page is absent', () => {
    const mac = page('macos'),
      web = page('web', 'overview');
    web.documentId = undefined;
    web.url = web.catalogHref;
    expect(context([mac, web]).targets[web.catalogHref]).toBeUndefined();
    expect(context([mac, web]).overviews[web.catalogHref]).toEqual({
      version: 'v4.7.1',
    });
  });
  it('does not cross product boundaries or treat a matching title as identity', () => {
    const mac = page('macos'),
      otherProduct = page('android', 'publishnsubscribe', 'rtm'),
      otherTopic = page('android', 'unrelated');
    otherTopic.documentId = undefined;
    expect(context([mac, otherProduct, otherTopic]).targets).toEqual({});
  });
  it('rejects conflicting explicit document IDs even with identical relative paths', () => {
    const mac = page('macos'),
      android = page('android');
    android.documentId = 'toc_audio';
    expect(context([mac, android]).targets).toEqual({});
  });
  it('withholds ambiguous document matches rather than choosing the first page', () => {
    const mac = page('macos'),
      one = page('android', 'one'),
      two = page('android', 'two');
    expect(context([mac, one, two]).targets).toEqual({});
  });
  it('uses an exact structural path when it resolves an otherwise ambiguous document ID', () => {
    const mac = page('macos'),
      one = page('android'),
      two = page('android', 'two');
    expect(context([mac, one, two]).targets[one.catalogHref]?.url).toBe(
      one.url,
    );
  });
  it.each(['fingerprint', 'sourcePath'] as const)(
    'rejects stale source %s',
    (field) => {
      const mac = page('macos');
      const result = context([mac, page('android')], mac, { [field]: 'stale' });
      expect(result.state).toBe('incompatible');
      expect(result.targets).toEqual({});
    },
  );
  it('does not silently treat a historical source as current', () => {
    const mac = page('macos'),
      historical = page('macos', '4.6.0/publishnsubscribe');
    const result = context([mac, page('android')], historical);
    expect(result.state).toBe('unavailable');
    expect(result.targets).toEqual({});
    expect(result.overviews[page('android').catalogHref]?.version).toBe(
      'v4.7.1',
    );
  });
  it('rejects incompatible schema and missing revision metadata', () => {
    const source = page('macos'),
      index = buildApiPageNavigation([source, page('android')]);
    const meta: ApiPageMetadata = {
      schemaVersion: 1,
      sourcePath: source.sourcePath,
      fingerprint: source.fingerprint,
    };
    expect(
      resolveApiPageNavigation(
        { ...index, schemaVersion: 2 } as never,
        source.url,
        source.sourcePath,
        meta,
      ).state,
    ).toBe('incompatible');
    expect(
      resolveApiPageNavigation(
        { ...index, contentRevision: '' },
        source.url,
        source.sourcePath,
        meta,
      ).targets,
    ).toEqual({});
  });
  it('rejects parent-only source version changes even when body identity is unchanged', () => {
    const source = page('macos'),
      android = page('android'),
      index = buildApiPageNavigation([source, android]);
    const result = resolveApiPageNavigation(
      index,
      source.url,
      source.sourcePath,
      {
        schemaVersion: 1,
        sourcePath: source.sourcePath,
        fingerprint: source.fingerprint,
      },
      'rtc',
      (url) => ({
        searchable: true,
        version: url.includes('/macos/') ? '4.8.0' : '4.7.1',
      }),
    );
    expect(result.state).toBe('incompatible');
    expect(result.targets).toEqual({});
    expect(result.overviews[source.catalogHref]?.version).toBe('v4.8.0');
  });
  it('withholds a target after parent-only version or publication changes', () => {
    const source = page('macos'),
      android = page('android'),
      index = buildApiPageNavigation([source, android]);
    for (const target of [
      { searchable: true, version: '4.8.0' },
      { searchable: false, version: undefined },
    ]) {
      const result = resolveApiPageNavigation(
        index,
        source.url,
        source.sourcePath,
        {
          schemaVersion: 1,
          sourcePath: source.sourcePath,
          fingerprint: source.fingerprint,
        },
        'rtc',
        (url) =>
          url.includes('/android/')
            ? target
            : { searchable: true, version: '4.7.0' },
      );
      expect(result.state).toBe('ready');
      expect(result.targets[android.catalogHref]).toBeUndefined();
      expect(result.overviews[android.catalogHref]?.version).toBe(
        target.searchable ? 'v4.8.0' : undefined,
      );
    }
  });
  it('rejects an embedded SDK override left behind by a catalog version change', () => {
    const source = page('macos'),
      target = page('android');
    const index = buildApiPageNavigation([source, target]);
    const metadata = {
      schemaVersion: 1 as const,
      sourcePath: source.sourcePath,
      fingerprint: source.fingerprint,
    };
    for (const stale of [source, target]) {
      const result = resolveApiPageNavigation(
        index,
        source.url,
        source.sourcePath,
        metadata,
        'rtc',
        (url) => ({
          searchable: true,
          version:
            url === stale.catalogHref
              ? '999.0.0'
              : url.includes('/macos/')
                ? '4.7.0'
                : '4.7.1',
        }),
      );
      expect(result.targets[target.catalogHref]).toBeUndefined();
      expect(result.state).toBe(stale === source ? 'incompatible' : 'ready');
    }
  });
  it('revisions change on target removal, content evidence and declared SDK version', () => {
    const mac = page('macos'),
      android = page('android'),
      first = buildApiPageNavigation([mac, android]);
    expect(buildApiPageNavigation([mac]).contentRevision).not.toBe(
      first.contentRevision,
    );
    expect(
      buildApiPageNavigation([mac, { ...android, fingerprint: 'c'.repeat(64) }])
        .contentRevision,
    ).not.toBe(first.contentRevision);
    expect(
      buildApiPageNavigation([mac, { ...android, version: 'v4.8.0' }])
        .contentRevision,
    ).not.toBe(first.contentRevision);
  });
  it('rejects duplicate page records, invalid routes and mixed versions', () => {
    const mac = page('macos');
    expect(() => buildApiPageNavigation([mac, mac])).toThrow(/Duplicate/);
    expect(() =>
      buildApiPageNavigation([{ ...mac, url: `${mac.url}#old` }]),
    ).toThrow(/Invalid/);
    expect(() =>
      buildApiPageNavigation([
        mac,
        { ...page('macos', 'network'), version: 'v4.6.0' },
      ]),
    ).toThrow(/Mixed/);
  });
});

describe('SDK page navigation boundaries', () => {
  it('includes local server SDKs and excludes REST and external catalogs', () => {
    for (const entry of zhCNApiReferenceCards.all) {
      expect(isApiPageNavigationEntry(entry)).toBe(
        entry.apiType !== 'restful-api' && entry.href.startsWith('/zh-CN/'),
      );
    }
    expect(isApiPageNavigationEntry(undefined)).toBe(false);
  });
  it('removes only the suffix declared by the actual SDK overview route', () => {
    const go = zhCNApiReferenceCards.all.find(
      (e) => e.productId === 'cloud-recording' && e.platformId === 'go',
    );
    const android = zhCNApiReferenceCards.all.find(
      (e) => e.productId === 'rtc' && e.platformId === 'android',
    );
    if (!go || !android) throw new Error('Missing actual catalog fixtures');
    expect(normalizeApiPageRouteKey('struct.go', go)).toBe('struct');
    expect(normalizeApiPageRouteKey('nested/struct.go', go)).toBe(
      'nested/struct',
    );
    expect(normalizeApiPageRouteKey('struct.java', go)).toBe('struct.java');
    expect(normalizeApiPageRouteKey('struct.go/details', go)).toBe(
      'struct.go/details',
    );
    expect(normalizeApiPageRouteKey('struct.go', android)).toBe('struct.go');
  });
});
