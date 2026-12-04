import { describe, expect, it } from 'vitest';
import { buildApiCorrespondence } from './build';
import {
  correspondenceFixture,
  fixturePage,
  fixtureReview,
  fixtureScopes,
} from './test-fixtures';

describe('published RTC correspondence generation', () => {
  it('inventories the whole supplied corpus without promoting shared IDs to exact', () => {
    const data = correspondenceFixture('pending');
    expect(data.coverage.members).toBe(2);
    expect(data.candidates).toHaveLength(2);
    expect(data.partition.relations).toEqual([]);
    expect(data.partition.members).toEqual({});
    expect(data.coverage.pendingReviews).toBe(1);
  });
  it('publishes only reviewed edges with current instance evidence', () => {
    const data = correspondenceFixture();
    expect(data.partition.relations).toHaveLength(1);
    expect(Object.keys(data.partition.members)).toHaveLength(2);
    expect(Object.values(data.partition.members)[0]).not.toHaveProperty(
      'signature',
    );
    expect(data.manifest).not.toHaveProperty('pages');
  });
  it.each([
    'reviewer',
    'sourceFingerprint',
    'targetFingerprint',
    'reviewedAt',
  ] as const)('rejects incomplete or stale approval: %s', (field) => {
    const pages = [fixturePage(), fixturePage(fixtureScopes[1])],
      review = fixtureReview(pages);
    review.review[field] = '';
    expect(() =>
      buildApiCorrespondence(pages, fixtureScopes, [review]),
    ).toThrow();
  });
  it('rejects duplicate or conflicting approved decisions for the same directed edge', () => {
    const pages = [fixturePage(), fixturePage(fixtureScopes[1])];
    const first = fixtureReview(pages);
    const second = {
      ...structuredClone(first),
      id: 'another-decision',
      relation: 'related' as const,
      difference: 'Different mode',
    };
    expect(() =>
      buildApiCorrespondence(pages, fixtureScopes, [first, second]),
    ).toThrow(/conflicting/);
  });
  it('does not silently carry an approval to a new SDK version', () => {
    const pages = [fixturePage(), fixturePage(fixtureScopes[1])],
      review = fixtureReview(pages);
    review.target.version = 'v4.6.0';
    expect(() =>
      buildApiCorrespondence(pages, fixtureScopes, [review]),
    ).toThrow(/unpublished\/unsupported/);
  });
  it('reports stale pending evidence without publishing it or breaking unrelated coverage', () => {
    const pages = [fixturePage(), fixturePage(fixtureScopes[1])],
      review = fixtureReview(pages, 'pending');
    review.target.anchor = 'missing';
    const result = buildApiCorrespondence(pages, fixtureScopes, [review]);
    expect(result.coverage.pendingReviewIssues).toEqual([review.id]);
    expect(result.partition.relations).toEqual([]);
  });
  it('requires a visible difference for related or partial overloads', () => {
    const pages = [fixturePage(), fixturePage(fixtureScopes[1])],
      review = fixtureReview(pages);
    review.relation = 'related';
    expect(() =>
      buildApiCorrespondence(pages, fixtureScopes, [review]),
    ).toThrow(/difference required/);
  });
  it('refuses retired/missing destinations and ambiguous primary fragments', () => {
    const pages = [fixturePage(), fixturePage(fixtureScopes[1])],
      review = fixtureReview(pages);
    expect(() =>
      buildApiCorrespondence([pages[0]], fixtureScopes, [review]),
    ).toThrow(/unpublished/);
    pages[0].metadata.duplicateIds = [pages[0].metadata.members[0].anchor];
    expect(() => buildApiCorrespondence(pages, fixtureScopes, [])).toThrow(
      /Ambiguous/,
    );
  });
  it('retains the standalone member actual prototype fragment', () => {
    const page = fixturePage();
    page.metadata.members[0].anchor += '__prototype';
    page.metadata.members[0].aliases = [page.metadata.members[0].anchor];
    const result = buildApiCorrespondence([page], fixtureScopes, []);
    expect(Object.values(result.inventoryMembers)[0].anchor).toBe(
      'api_engine_score__prototype',
    );
  });
  it('does not strip overload identity or infer release mode equivalence', () => {
    const one = fixturePage(fixtureScopes[0], 'api_engine_joinchannel1'),
      two = fixturePage(fixtureScopes[1], 'api_engine_joinchannel2');
    expect(
      buildApiCorrespondence([one, two], fixtureScopes, []).candidates,
    ).toHaveLength(0);
    one.metadata.members[0].conceptId = 'api_engine_release';
    two.metadata.members[0].conceptId = 'api_engine_release';
    const result = buildApiCorrespondence([one, two], fixtureScopes, []);
    expect(result.candidates.length).toBe(2);
    expect(result.partition.relations).toHaveLength(0);
  });
});
