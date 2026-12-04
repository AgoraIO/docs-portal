import { describe, expect, it } from 'vitest';
import { GLOBAL_GOLDEN_SEARCH_CASES } from './golden-search-queries';

describe('Global search golden query metadata', () => {
  it('keeps 57 cases and marks the incident and review regressions as Preview blockers', () => {
    expect(GLOBAL_GOLDEN_SEARCH_CASES).toHaveLength(57);
    expect(
      GLOBAL_GOLDEN_SEARCH_CASES.filter(({ previewBlocking }) =>
        Boolean(previewBlocking),
      ).map(({ query }) => query),
    ).toEqual([
      'CLIENT_ROLE_TYPE',
      'CHANNEL_PROFILE_TYPE',
      'qualityAdaptIndication',
      'joinChannel method',
      'setAudioProfile method',
      'RtcEngine class',
      'renewToken api',
    ]);
  });
});
