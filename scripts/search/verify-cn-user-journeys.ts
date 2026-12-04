import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { getCnSearchFamily } from '../../src/lib/search/cn-search-family';
import type { CnSearchPageResponse } from '../../src/lib/search/cn-search-page';
import {
  getCnSearchResponseFamilyOrder,
  getCnSearchResultEntries,
} from '../../src/lib/search/cn-search-presentation';
import cases from './fixtures/cn-user-journeys.json';

// Use the public API and the projection shared by the modal and results page.
// The route/fragment oracle is independent of the index and link-discovery code.
const { values } = parseArgs({ options: { origin: { type: 'string' } } });
assert.ok(values.origin, 'Pass the Chinese search origin with --origin');
const base = new URL('/api/search', values.origin);
let failures = 0;
for (const { path, fragment, ...query } of cases) {
  const url = new URL(base);
  for (const [name, value] of Object.entries(query))
    if (value) url.searchParams.set(name, value);
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok, `Search HTTP ${response.status} for ${query.q}`);
  const { groups }: CnSearchPageResponse = await response.json();
  const order = getCnSearchResponseFamilyOrder(groups, query.q, query.platform);
  const entries = order.flatMap((family) =>
    getCnSearchResultEntries(
      groups.filter((g) => getCnSearchFamily(g) === family),
      query.q,
      query.platform,
    ),
  );
  const first = entries[0]?.hit;
  const ok =
    first?.url.split('#')[0] === path &&
    (!fragment || first.url === path + '#' + fragment);
  if (!ok) failures++;
  console.log(
    JSON.stringify({
      query,
      expected: path + (fragment ? '#' + fragment : ''),
      first: first?.url ?? null,
      ok,
    }),
  );
}
console.log(
  `${cases.length - failures}/${cases.length} Chinese search journeys matched the expected first destination`,
);

for (const q of ['-5', '"-5"', '-987654321']) {
  const url = new URL(base);
  url.searchParams.set('q', q);
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok, `Search HTTP ${response.status} for ${q}`);
  const { totalHits, groups }: CnSearchPageResponse = await response.json();
  const hits = groups.flatMap((group) => group.sections);
  const ok =
    q === '-987654321'
      ? totalHits === 0
      : hits.length > 0 &&
        hits.every((hit) =>
          hit.highlights.content.some(
            (part) => part.highlighted && part.text === '-5',
          ),
        );
  if (!ok) failures++;
  console.log(JSON.stringify({ q, totalHits, signedCodeCheck: ok }));
}
if (failures) process.exitCode = 1;
