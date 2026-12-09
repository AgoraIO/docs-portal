import { expect, it } from 'vitest';
import {
  ENGLISH_DESTINATION_CASES,
  ENGLISH_QUERY_PRESERVATION_CASES,
} from './english-destination-cases';
import { GLOBAL_GOLDEN_SEARCH_CASES } from './golden-search-queries';

it('checks the first result for each reported destination and includes both index generations', () => {
  expect(
    ENGLISH_DESTINATION_CASES.every(
      (entry) => entry.firstResult && entry.expectedUrl && entry.expectedTitle,
    ),
  ).toBe(true);
  expect(ENGLISH_DESTINATION_CASES.some((entry) => entry.previewBlocking)).toBe(
    true,
  );
  expect(
    ENGLISH_DESTINATION_CASES.some((entry) => !entry.previewBlocking),
  ).toBe(true);
  expect(
    GLOBAL_GOLDEN_SEARCH_CASES.find(
      (entry) => entry.query === 'conversational AI',
    )?.firstResult,
  ).toBe(true);
  expect(
    ENGLISH_QUERY_PRESERVATION_CASES.every(
      (entry) => entry.previewBlocking && entry.firstResult,
    ),
  ).toBe(true);
});
