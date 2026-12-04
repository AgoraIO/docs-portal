import {
  type GoldenSearchCase,
  matchesGoldenDestination,
} from './golden-search-queries';
import { normalizeSearchText } from './search-normalization';

export type GoldenReplayResult = {
  canonicalKey?: string;
  platformUrls?: Record<string, string>;
  platform?: string[];
  recordKind?: string;
  title: string;
  url: string;
};

export type GoldenReplayCaseResult = {
  actualUrls: string[];
  product?: string;
  platform?: string;
  actualTitles?: string[];
  actualKinds?: (string | undefined)[];
  expectedTitle?: string;
  expectedKind?: string;
  error?: string;
  expectedUrl?: string;
  passed: boolean;
  previewBlocking: boolean;
  query: string;
};

export type GoldenReplayGateMode = 'all' | 'preview-blockers';

export type GoldenReplayGate = {
  failed: number;
  mode: GoldenReplayGateMode;
  passed: number;
  total: number;
};

export type GoldenReplayReport = {
  readinessError?: string;
  cases: GoldenReplayCaseResult[];
  failed: number;
  gate: GoldenReplayGate;
  passed: number;
  total: number;
};

export type GoldenReplayOptions = {
  gateMode?: GoldenReplayGateMode;
};

function comparableUrl(url: string) {
  return url.startsWith('/') ? url.split('#', 1)[0] : url;
}

function containsExpectedUrl(
  result: GoldenReplayResult,
  expectedUrl: string | undefined,
) {
  if (!expectedUrl) return true;
  const comparableExpectedUrl = comparableUrl(expectedUrl);
  return (
    comparableUrl(result.url) === comparableExpectedUrl ||
    (expectedUrl.startsWith('/en/') &&
      !expectedUrl.includes('#') &&
      result.platform?.some(
        (platform) =>
          comparableUrl(result.url) === comparableExpectedUrl + '/' + platform,
      )) ||
    Object.values(result.platformUrls ?? {}).some(
      (url) => comparableUrl(url) === comparableExpectedUrl,
    )
  );
}

export async function replayGoldenSearchCases(
  goldenCases: readonly GoldenSearchCase[],
  search: (
    query: string,
    goldenCase: GoldenSearchCase,
  ) => Promise<readonly GoldenReplayResult[]>,
  options: GoldenReplayOptions = {},
): Promise<GoldenReplayReport> {
  const cases: GoldenReplayCaseResult[] = [];

  for (const goldenCase of goldenCases) {
    const context = {
      query: goldenCase.query,
      product: goldenCase.product,
      platform: goldenCase.platform,
      expectedTitle: goldenCase.expectedTitle,
      expectedKind: goldenCase.expectedKind,
      expectedUrl: goldenCase.expectedUrl,
      previewBlocking: goldenCase.previewBlocking === true,
    };
    try {
      const results = await search(goldenCase.query, goldenCase);
      const topThree = results.slice(0, 3);
      const candidates = goldenCase.firstResult
        ? topThree.slice(0, 1)
        : topThree;
      const passed =
        goldenCase.expectedKind === 'empty'
          ? results.length === 0
          : candidates.some(
              (result) =>
                result.recordKind === goldenCase.expectedKind &&
                (!goldenCase.expectedCanonicalKey ||
                  result.canonicalKey === goldenCase.expectedCanonicalKey) &&
                (goldenCase.firstResult
                  ? matchesGoldenDestination(goldenCase, result.url)
                  : containsExpectedUrl(result, goldenCase.expectedUrl)) &&
                (!goldenCase.expectedTitle ||
                  normalizeSearchText(result.title).includes(
                    normalizeSearchText(goldenCase.expectedTitle),
                  )),
            );
      cases.push({
        ...context,
        actualUrls: topThree.map(({ url }) => url),
        actualTitles: topThree.map(({ title }) => normalizeSearchText(title)),
        actualKinds: topThree.map(({ recordKind }) => recordKind),
        passed,
      });
    } catch (error) {
      cases.push({
        ...context,
        actualUrls: [],
        error: error instanceof Error ? error.message : String(error),
        passed: false,
      });
    }
  }

  const passed = cases.filter((result) => result.passed).length;
  const gateMode = options.gateMode ?? 'all';
  const gateCases =
    gateMode === 'preview-blockers'
      ? cases.filter(({ previewBlocking }) => previewBlocking)
      : cases;
  const gatePassed = gateCases.filter((result) => result.passed).length;
  return {
    cases,
    failed: cases.length - passed,
    gate: {
      failed: gateCases.length - gatePassed,
      mode: gateMode,
      passed: gatePassed,
      total: gateCases.length,
    },
    passed,
    total: cases.length,
  };
}
