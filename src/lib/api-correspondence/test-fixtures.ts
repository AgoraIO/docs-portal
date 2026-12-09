import { buildApiCorrespondence, type InventoryPage } from './build';
import {
  type PublishedApiPage,
  resolveApiPageNavigation,
} from './page-navigation';
import { buildApiPageNavigation } from './page-navigation-build';
import type { ApiPageContext, ApiScope, RelationReview } from './types';

export const fixtureScopes: ApiScope[] = [
  {
    id: 'cpp-all-platforms',
    label: 'C++',
    icon: 'cpp',
    version: 'v4.7.0',
    overview: '/api-reference/rtc/cpp-all-platforms/rtc-api-overview',
  },
  {
    id: 'android',
    label: 'Android',
    icon: 'android',
    version: 'v4.7.1',
    overview: '/api-reference/rtc/android/rtc-api-overview',
  },
  {
    id: 'ios',
    label: 'iOS',
    icon: 'ios',
    version: 'v4.7.1',
    overview: '/api-reference/rtc/ios/rtc-api-overview',
  },
];
export function fixturePage(
  scope: ApiScope = fixtureScopes[0],
  anchor = 'api_engine_score',
): InventoryPage {
  return {
    url: `/zh-CN/api-reference/rtc/${scope.id}/network`,
    scope: scope.id,
    version: scope.version,
    sourcePath: `${scope.id}/network.mdx`,
    metadata: {
      schemaVersion: 1,
      fingerprint: (scope.id === 'android' ? 'b' : 'a').repeat(64),
      duplicateIds: [],
      headings: [
        { id: 'score', depth: 2, member: anchor },
        { id: 'return-values', depth: 3, member: anchor },
        { id: 'notes', depth: 2, member: null },
      ],
      members: [
        {
          anchor,
          conceptId: anchor,
          aliases: [anchor, 'score'],
          headingId: 'score',
          headingIndex: 0,
          name: 'score',
          kind: 'method',
          owner: 'engine',
          signature: 'int score();',
          fingerprint: (scope.id === 'android' ? 'd' : 'c').repeat(64),
        },
      ],
    },
  };
}
export function fixtureReview(
  pages = [fixturePage(), fixturePage(fixtureScopes[1])],
  status: 'approved' | 'pending' = 'approved',
): RelationReview {
  const [source, target] = pages;
  return {
    id: 'fixture-api-owner-decision',
    source: {
      scope: source.scope,
      version: source.version,
      url: source.url,
      anchor: source.metadata.members[0].anchor,
    },
    target: {
      scope: target.scope,
      version: target.version,
      url: target.url,
      anchor: target.metadata.members[0].anchor,
    },
    relation: 'exact',
    difference: '',
    evidence: ['Test fixture only; never production API-owner approval.'],
    review: {
      status,
      reviewer: status === 'approved' ? 'fixture-api-owner' : '',
      reviewedAt: status === 'approved' ? '2026-12-01' : '',
      sourceFingerprint: source.metadata.members[0].fingerprint,
      targetFingerprint: target.metadata.members[0].fingerprint,
    },
  };
}
export function correspondenceFixture(
  status: 'approved' | 'pending' = 'approved',
) {
  const pages = [fixturePage(), fixturePage(fixtureScopes[1])];
  const result = buildApiCorrespondence(pages, fixtureScopes, [
    fixtureReview(pages, status),
  ]);
  const page = pages[0];
  const context: ApiPageContext = {
    schemaVersion: 1,
    contentRevision: result.manifest.contentRevision,
    partitionUrl: result.manifest.partitionUrl,
    url: page.url,
    scope: page.scope,
    version: page.version,
    fingerprint: page.metadata.fingerprint,
    members: page.metadata.members.map(
      ({ anchor, name, kind, headingIndex }) => ({
        anchor,
        name,
        kind,
        headingIndex,
      }),
    ),
    headings: page.metadata.headings,
    scopes: fixtureScopes,
  };
  return { ...result, context, pages };
}

/** Structural page navigation fixture; supplies no semantic member approval. */
export function pageNavigationFixture(
  sourcePlatform = 'macos',
  slug = 'publishnsubscribe',
) {
  const makePage = (platform: string, pageSlug = slug): PublishedApiPage => ({
    url: `/zh-CN/api-reference/rtc/${platform}/${pageSlug}`,
    sourcePath: `zh-CN/api-reference/rtc/${platform}/(current)/${pageSlug}.mdx`,
    productId: 'rtc',
    catalogHref: `/zh-CN/api-reference/rtc/${platform}/${platform === 'web' ? 'overview' : 'rtc-api-overview'}`,
    routeKey: pageSlug,
    documentId: platform === 'web' ? undefined : `toc_${slug}`,
    title: slug === 'publishnsubscribe' ? '发布和订阅' : '网络及其他',
    version:
      platform === 'android'
        ? 'v4.7.1'
        : platform === 'web'
          ? 'v4.24.10'
          : 'v4.7.0',
    fingerprint: (platform === 'android' ? 'b' : 'a').repeat(64),
  });
  const source = makePage(sourcePlatform);
  const target = makePage(sourcePlatform === 'android' ? 'macos' : 'android');
  const web = makePage('web', 'overview');
  const index = buildApiPageNavigation([source, target, web]);
  const context = resolveApiPageNavigation(
    index,
    source.url,
    source.sourcePath,
    {
      schemaVersion: 1,
      sourcePath: source.sourcePath,
      fingerprint: source.fingerprint,
      documentId: source.documentId,
    },
  );
  return { index, context, source, target };
}
