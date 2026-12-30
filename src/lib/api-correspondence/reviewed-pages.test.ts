import { describe, expect, it } from 'vitest';
import { reviewedApiSourcePages } from './reviewed-pages';
import { correspondenceFixture } from './test-fixtures';

describe('published reviewed-source hint', () => {
  it('includes only published reviewed edges and never pending candidates', () => {
    const approved = correspondenceFixture();
    expect(reviewedApiSourcePages(approved.partition)).toContain(
      approved.context.url,
    );
    expect(approved.manifest.reviewedSourcePages).toEqual(
      reviewedApiSourcePages(approved.partition),
    );
    const pending = correspondenceFixture('pending');
    expect(pending.manifest.reviewedSourcePages).toEqual([]);
  });
});
