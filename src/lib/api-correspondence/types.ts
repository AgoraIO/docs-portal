/** Data contracts are shared by build-time extraction and the lazy client. */
export const API_CORRESPONDENCE_SCHEMA = 1;
export const RTC_API_SCOPES = ['cpp-all-platforms', 'android', 'ios'] as const;
export type RtcApiScope = (typeof RTC_API_SCOPES)[number];
export type ApiMemberKind = 'method' | 'callback';

export type ApiMember = {
  /** Stable source ID; a candidate identity, never semantic approval. */
  anchor: string;
  conceptId: string;
  aliases: string[];
  headingId: string;
  headingIndex: number;
  name: string;
  kind: ApiMemberKind;
  owner: string;
  signature: string;
  fingerprint: string;
};
export type ApiHeading = {
  id: string;
  depth: number;
  /** Null includes explicit non-member regions and text before a member. */
  member: string | null;
};
export type CompiledApiPage = {
  schemaVersion: typeof API_CORRESPONDENCE_SCHEMA;
  fingerprint: string;
  members: ApiMember[];
  headings: ApiHeading[];
  duplicateIds: string[];
  singleMember?: string;
};
export type ApiScope = {
  id: RtcApiScope;
  label: string;
  icon: string;
  version: string;
  overview: string;
};
export type ApiPageContext = {
  hasReviewedAlternatives?: boolean;
  sourcePath?: string;
  schemaVersion: typeof API_CORRESPONDENCE_SCHEMA;
  contentRevision: string;
  partitionUrl: string;
  /** Internal canonical URL, independent of the CN public locale rewrite. */
  url: string;
  scope: RtcApiScope;
  version: string;
  fingerprint: string;
  members: Pick<ApiMember, 'anchor' | 'name' | 'kind' | 'headingIndex'>[];
  singleMember?: string;
  headings: ApiHeading[];
  scopes: ApiScope[];
};
export type ApiInstance = {
  id: string;
  scope: RtcApiScope;
  version: string;
  url: string;
  anchor: string;
  conceptId: string;
  name: string;
  kind: ApiMemberKind;
  owner: string;
  signature: string;
  fingerprint: string;
};
export type RelationReview = {
  id: string;
  source: { scope: RtcApiScope; version: string; anchor: string; url: string };
  target: { scope: RtcApiScope; version: string; anchor: string; url: string };
  relation: 'exact' | 'related';
  difference: string;
  evidence: string[];
  review: {
    status: 'pending' | 'approved';
    /** Approval is supplied by an API owner, not invented by the generator. */
    reviewer: string;
    reviewedAt: string;
    sourceFingerprint: string;
    targetFingerprint: string;
  };
};
export type ApiRelation = {
  state: 'reviewed';
  source: string;
  target: string;
  relation: 'exact' | 'related';
  difference: string;
  reviewId: string;
};
export type ApiPartition = {
  schemaVersion: typeof API_CORRESPONDENCE_SCHEMA;
  contentRevision: string;
  scopes: ApiScope[];
  /** Only current, locally published pages in the supported corpus. */
  pages: Record<
    string,
    { scope: RtcApiScope; version: string; fingerprint: string }
  >;
  members: Record<
    string,
    Pick<
      ApiInstance,
      'id' | 'scope' | 'version' | 'url' | 'anchor' | 'name' | 'kind'
    >
  >;
  relations: ApiRelation[];
};
export type ApiManifest = {
  reviewedSourcePages?: string[];
  schemaVersion: typeof API_CORRESPONDENCE_SCHEMA;
  contentRevision: string;
  partitionUrl: string;
  scopes: ApiScope[];
};

export function toPublicApiUrl(url: string) {
  return url.startsWith('/zh-CN/') ? url.slice('/zh-CN'.length) : url;
}
export function apiInstanceId(url: string, anchor: string) {
  return `${url}#${anchor}`;
}
export function isRtcApiScope(value: unknown): value is RtcApiScope {
  return (
    typeof value === 'string' && RTC_API_SCOPES.some((scope) => scope === value)
  );
}
