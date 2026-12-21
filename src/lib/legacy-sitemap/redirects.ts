import { isRetiredCnDocsPath } from '../retired-cn-docs.mjs';
import { getMissingCloudRecordingRedirects } from './cloud-recording-redirects.mjs';
import posthogObservedRedirects from './posthog-observed-redirects.json';
import legacySitemapRedirects from './redirects.json';

export type LegacySitemapRuleType =
  | 'exact-path'
  | 'exact-slug'
  | 'renamed-page'
  | 'semantic-page-match'
  | 'product-fallback'
  | 'unavailable';

export type LegacySitemapRedirectRule = {
  confidence: 'high' | 'medium' | 'low';
  evidence: string[];
  legacyPath: string;
  legacySearch?: string;
  legacyUrl: string;
  preserveSearch: boolean;
  target: string;
  type: LegacySitemapRuleType;
};

export const legacySitemapRedirectConfig = legacySitemapRedirects as {
  rules: LegacySitemapRedirectRule[];
  snapshotDownloadedAt: string;
  snapshotPath: string;
  sourceSitemapUrl: string;
};

const allRedirectRules = [
  ...legacySitemapRedirectConfig.rules,
  ...(posthogObservedRedirects as LegacySitemapRedirectRule[]),
];
allRedirectRules.push(...getMissingCloudRecordingRedirects(allRedirectRules));

export function resolveLegacySitemapRedirectPath(
  legacyPath: string,
  legacySearch?: string,
) {
  const normalizedPath = normalizeLegacyPath(legacyPath);
  const normalizedSearch = normalizeLegacySearch(legacySearch);

  if (isRetiredCnDocsPath(normalizedPath)) return null;

  const rule =
    allRedirectRules.find(
      (rule) =>
        normalizeLegacyPath(rule.legacyPath) === normalizedPath &&
        normalizeLegacySearch(rule.legacySearch) === normalizedSearch,
    ) ??
    allRedirectRules.find(
      (rule) =>
        normalizeLegacyPath(rule.legacyPath) === normalizedPath &&
        !rule.legacySearch,
    ) ??
    null;
  return rule && !isRetiredCnDocsPath(rule.target) ? rule : null;
}

function normalizeLegacyPath(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  try {
    return decodeURI(normalizedPath);
  } catch {
    return normalizedPath;
  }
}

function normalizeLegacySearch(search: string | undefined) {
  if (!search) {
    return '';
  }

  return search.startsWith('?') ? search : `?${search}`;
}
