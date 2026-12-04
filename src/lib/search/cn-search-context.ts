import { resolveZhCnApiReferenceEntry } from '../api-reference-breadcrumb';
import { zhCNApiReferenceCards } from '../api-reference-cards-data.zh-cn';
import { isSamePathOrDescendant } from '../docs-routing';
import { platformRegistry } from '../platforms/registry';
import type { CnSdkNestedPublication } from './cn-sdk-publication';
import {
  type CnSearchPlatform,
  cnSearchPlatformOptions,
  isCnSearchPlatform,
  normalizeCnSearchPlatform,
} from './cn-search-platforms';
import { toCnContentSearchUrl } from './cn-search-urls.mjs';

// The API catalog names the SDK of every published reference and the SDK
// families of a product (solutionId is also the family's guide folder). Nested
// publications come from navScope.versionOverrides and their folder titles.
const sdkFamilies = new Map(
  zhCNApiReferenceCards.all.flatMap((card) =>
    card.solutionId && card.solutionTitle
      ? [[`${card.productId}/${card.solutionId}`, card.solutionTitle] as const]
      : [],
  ),
);

// vite.config.ts derives this list from the maintained meta.json files for
// every Vite build and Vitest run. Code loaded without Vite has no list.
declare const __CN_SDK_NESTED_PUBLICATIONS__:
  | CnSdkNestedPublication[]
  | undefined;
const nestedPublications =
  typeof __CN_SDK_NESTED_PUBLICATIONS__ === 'undefined'
    ? []
    : __CN_SDK_NESTED_PUBLICATIONS__;

const sdkName = (label: string) =>
  /SDK/i.test(label) ? label : `${label} SDK`;

/**
 * Labels that tell a reader which SDK, platform and SDK version a hit applies
 * to. `version` is the published SDK version of an API reference record. It is
 * shown only next to the SDK it belongs to.
 */
export function getCnSearchHitLabels(
  url: string,
  platforms: string[] = [],
  version?: string,
): string[] {
  const path = toCnContentSearchUrl(url.split(/[?#]/, 1)[0]);
  const platformLabels = platforms.map(getCnSearchPlatformLabel);
  const entry = resolveZhCnApiReferenceEntry(path);
  if (!entry) {
    const [, , tab, product, family] = path.split('/');
    const familyLabel = sdkFamilies.get(`${product}/${family}`);
    const labels = familyLabel
      ? [familyLabel, ...platformLabels]
      : platformLabels;
    // The API catalog does not list every published SDK. A version on an API
    // reference record comes from that SDK's publication metadata, so the
    // record is named after the SDK family and platform it was matched in.
    return version && tab === 'api-reference' && labels.length
      ? [`${sdkName(labels.join(' · '))} ${version}`]
      : labels;
  }
  if (entry.apiType === 'restful-api') return platformLabels;
  const sdk = sdkName(entry.sourceLabel || entry.platform);
  const nested = nestedPublications.find(({ scope }) =>
    isSamePathOrDescendant(path, scope),
  );
  return [
    [nested ? `${sdk} 配套 ${sdkName(nested.title)}` : sdk, version]
      .filter(Boolean)
      .join(' '),
  ];
}

export function getCnSearchPlatforms(
  _available?: Record<string, number>,
  selected?: string | null,
): CnSearchPlatform[] {
  // The legacy catalog is fixed; availability from one publication must not
  // change its labels, ordering, or remove choices during loading.
  const canonical = selected ? normalizeCnSearchPlatform(selected) : undefined;
  const options: CnSearchPlatform[] = cnSearchPlatformOptions.map(
    ({ value }) => value,
  );
  if (
    canonical &&
    isCnSearchPlatform(canonical) &&
    !options.includes(canonical)
  )
    options.push(canonical);
  return options;
}

export function getCnSearchPlatformLabel(platform: string) {
  platform = normalizeCnSearchPlatform(platform);
  const option = cnSearchPlatformOptions.find(
    ({ value }) => value === platform,
  );
  if (option) return option.label;
  return platform in platformRegistry
    ? platformRegistry[platform as keyof typeof platformRegistry].label['zh-CN']
    : platform;
}
