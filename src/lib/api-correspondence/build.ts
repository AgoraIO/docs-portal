import { createHash } from 'node:crypto';
import { reviewedApiSourcePages } from './reviewed-pages';
import {
  API_CORRESPONDENCE_SCHEMA,
  type ApiInstance,
  type ApiManifest,
  type ApiPartition,
  type ApiScope,
  apiInstanceId,
  type CompiledApiPage,
  type RelationReview,
  type RtcApiScope,
} from './types';

export type InventoryPage = {
  url: string;
  scope: RtcApiScope;
  version: string;
  sourcePath: string;
  metadata: CompiledApiPage;
};
export function buildApiCorrespondence(
  pages: InventoryPage[],
  scopes: ApiScope[],
  reviews: RelationReview[],
) {
  const pageRecords: ApiPartition['pages'] = {};
  const members: Record<string, ApiInstance> = {};
  const aliases = new Map<string, string[]>();
  const instances = new Map<string, string[]>();
  const sourcePaths = new Map<string, string>();
  for (const page of [...pages].sort((a, b) => a.url.localeCompare(b.url))) {
    if (
      !scopes.some(
        (scope) => scope.id === page.scope && scope.version === page.version,
      )
    ) {
      throw new Error(`Unsupported current scope/version: ${page.url}`);
    }
    if (pageRecords[page.url])
      throw new Error(`Duplicate canonical page: ${page.url}`);
    if (page.metadata.schemaVersion !== API_CORRESPONDENCE_SCHEMA)
      throw new Error(`Incompatible compiled metadata: ${page.url}`);
    pageRecords[page.url] = {
      scope: page.scope,
      version: page.version,
      fingerprint: page.metadata.fingerprint,
    };
    for (const member of page.metadata.members) {
      if (page.metadata.duplicateIds.includes(member.anchor))
        throw new Error(
          `Ambiguous primary anchor: ${page.url}#${member.anchor}`,
        );
      const id = apiInstanceId(page.url, member.anchor);
      if (members[id]) throw new Error(`Duplicate member instance: ${id}`);
      members[id] = {
        id,
        scope: page.scope,
        version: page.version,
        url: page.url,
        anchor: member.anchor,
        conceptId: member.conceptId,
        name: member.name,
        kind: member.kind,
        owner: member.owner,
        signature: member.signature,
        fingerprint: member.fingerprint,
      };
      sourcePaths.set(id, page.sourcePath);
      const key = `${page.scope}:${member.conceptId}`;
      instances.set(key, [...(instances.get(key) ?? []), id]);
      for (const alias of member.aliases) {
        const aliasKey = `${page.url}#${alias}`;
        aliases.set(aliasKey, [...(aliases.get(aliasKey) ?? []), id]);
      }
    }
  }
  const relations: ApiPartition['relations'] = [];
  const reviewIds = new Set<string>();
  const pendingReviewIssues: string[] = [];
  const approvedEdges = new Set<string>();
  for (const review of reviews) {
    if (reviewIds.has(review.id))
      throw new Error(`Duplicate review ID: ${review.id}`);
    reviewIds.add(review.id);
    const sourceId = apiInstanceId(review.source.url, review.source.anchor);
    const targetId = apiInstanceId(review.target.url, review.target.anchor);
    const source = members[sourceId];
    const target = members[targetId];
    const validInstances =
      source &&
      target &&
      source.scope === review.source.scope &&
      target.scope === review.target.scope &&
      source.version === review.source.version &&
      target.version === review.target.version;
    if (review.review.status === 'pending') {
      if (!validInstances) pendingReviewIssues.push(review.id);
      continue;
    }
    if (!validInstances) {
      throw new Error(
        `Review references an unpublished/unsupported member: ${review.id}`,
      );
    }
    if (source.scope === target.scope)
      throw new Error(`Review does not cross SDK scopes: ${review.id}`);
    if (review.review.status !== 'approved')
      throw new Error(`Unknown review state: ${review.id}`);
    if (
      !review.review.reviewer.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(review.review.reviewedAt) ||
      review.evidence.length === 0 ||
      review.evidence.some((item) => typeof item !== 'string' || !item.trim())
    ) {
      throw new Error(`API-owner approval evidence required: ${review.id}`);
    }
    if (
      review.review.sourceFingerprint !== source.fingerprint ||
      review.review.targetFingerprint !== target.fingerprint
    ) {
      throw new Error(`Reviewed member evidence changed: ${review.id}`);
    }
    if (!['exact', 'related'].includes(review.relation))
      throw new Error(`Invalid relation kind: ${review.id}`);
    const edge = `${sourceId}\n${targetId}`;
    if (approvedEdges.has(edge))
      throw new Error(`Duplicate/conflicting approved edge: ${review.id}`);
    approvedEdges.add(edge);
    if (source.kind !== target.kind)
      throw new Error(`Member kind mismatch: ${review.id}`);
    if (review.relation === 'related' && !review.difference.trim())
      throw new Error(`Related member difference required: ${review.id}`);
    relations.push({
      state: 'reviewed',
      source: sourceId,
      target: targetId,
      relation: review.relation,
      difference: review.difference,
      reviewId: review.id,
    });
  }
  relations.sort((a, b) =>
    `${a.source}:${a.target}`.localeCompare(`${b.source}:${b.target}`),
  );
  // Names/anchors propose candidates for review; they do not publish relations.
  const candidates: {
    source: string;
    target: string;
    state: 'unconfirmed';
    evidence: string;
  }[] = [];
  for (const source of Object.values(members)) {
    for (const scope of scopes) {
      if (scope.id === source.scope) continue;
      for (const target of instances.get(`${scope.id}:${source.conceptId}`) ??
        []) {
        candidates.push({
          state: 'unconfirmed',
          source: source.id,
          target,
          evidence:
            'Shared explicit concept ID; operation/mode review pending.',
        });
      }
    }
  }
  // Candidate/signature evidence is a build/review artifact, not client data.
  const publicMembers: ApiPartition['members'] = {};
  for (const relation of relations) {
    for (const id of [relation.source, relation.target]) {
      const { scope, version, url, anchor, name, kind } = members[id];
      publicMembers[id] = { id, scope, version, url, anchor, name, kind };
    }
  }
  const contentRevision = createHash('sha256')
    .update(
      JSON.stringify({
        schema: API_CORRESPONDENCE_SCHEMA,
        scopes,
        pages: pageRecords,
        members: publicMembers,
        relations,
      }),
    )
    .digest('hex');
  const partition: ApiPartition = {
    schemaVersion: API_CORRESPONDENCE_SCHEMA,
    contentRevision,
    scopes,
    pages: pageRecords,
    members: publicMembers,
    relations,
  };
  const manifest: ApiManifest = {
    schemaVersion: API_CORRESPONDENCE_SCHEMA,
    contentRevision,
    partitionUrl: `/__static/api-correspondence/rtc-current.${contentRevision}.json`,
    scopes,
    reviewedSourcePages: reviewedApiSourcePages(partition),
  };
  const coverage = {
    pages: pages.length,
    members: Object.keys(members).length,
    candidates: candidates.length,
    approvedRelations: relations.length,
    pendingReviewIssues,
    pendingReviews: reviews.filter(
      (review) => review.review.status === 'pending',
    ).length,
    ambiguousAliases: [...aliases]
      .filter(([, ids]) => ids.length > 1)
      .map(([alias]) => alias),
    byScope: scopes.map((scope) => ({
      ...scope,
      pages: pages.filter((page) => page.scope === scope.id).length,
      members: Object.values(members).filter(
        (member) => member.scope === scope.id,
      ).length,
    })),
    pageAliasConflicts: pages
      .filter((page) => page.metadata.duplicateIds.length > 0)
      .map((page) => ({ url: page.url, ids: page.metadata.duplicateIds })),
  };
  return {
    manifest,
    partition,
    inventoryMembers: members,
    coverage,
    candidates,
    sourcePaths: Object.fromEntries(sourcePaths),
  };
}
