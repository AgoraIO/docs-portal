// DocC and its crawler can use different percent encodings for the same
// symbol segment. Keep path separators, query parameters, and fragments distinct.
export function englishDoccDestination(value) {
  const url = new URL(value);
  url.pathname = url.pathname
    .split('/')
    .map((segment) => {
      try {
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return segment;
      }
    })
    .join('/');
  return url.href;
}

// The frozen question cohort is required by the candidate gate and hosted monitor.
export function isEnglishMcpRequirement(row) {
  return Boolean(row.blocker || row.group === 'fresh-blind');
}

export function englishMcpPagePath(value) {
  const url = new URL(value, 'https://docs.agora.io');
  return url.origin === 'https://docs.agora.io' ? url.pathname : url.href;
}

export function scoreEnglishMcpQuery(row, hits) {
  const destination =
    row.group === 'sdk-apple' ? englishDoccDestination : englishMcpPagePath;
  const rawPages = hits.map((hit) => destination(hit.url));
  const destinations = [...new Set(rawPages)];
  const expectedUrls = row.expectedUrls.map(destination);
  const match = (urls) =>
    urls.findIndex((url) => expectedUrls.includes(url)) + 1 || null;
  const rawRank = match(rawPages);
  // A shared identity counts at the rank of its last definition.
  const rank = row.requireAll
    ? expectedUrls.every((url) => destinations.includes(url))
      ? Math.max(...expectedUrls.map((url) => destinations.indexOf(url) + 1))
      : null
    : match(destinations);
  const scopeMatches = hits.every((hit) =>
    Object.entries(row.facets ?? {}).every(([field, expected]) =>
      expected.some((value) => [hit[field]].flat().includes(value)),
    ),
  );
  const correct =
    row.group === 'negative'
      ? !hits.length
      : rank !== null && rank <= (row.maxRank ?? 3);
  const status =
    row.group === 'holdout-ambiguous'
      ? 'observe'
      : correct && scopeMatches
        ? 'pass'
        : 'miss';
  let failure;
  if (status === 'miss') {
    if (!scopeMatches) failure = 'scope';
    else if (row.group === 'negative') failure = 'unexpected-results';
    else if (!hits.length) failure = 'no-results';
    else failure = rank === null ? 'destination-not-retrieved' : 'rank';
  }
  return {
    hitsReturned: hits.length,
    failure,
    id: row.id,
    group: row.group,
    query: row.query,
    status,
    rank,
    rawRank,
    scopeMatches,
    regression:
      (row.baselinePass && status !== 'pass') ||
      (row.baselineRawTop && !(rawRank && rawRank <= (row.maxRank ?? 3))) ||
      false,
    top: destinations.slice(0, 5),
    blocker: isEnglishMcpRequirement(row),
  };
}
