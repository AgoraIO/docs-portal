import { parseApiQueryIdentity } from './api-query-identity';
import hashes from './english-sdk-catalog.json';
import {
  type CatalogMember,
  type CatalogPage,
  SDK_CATALOG_BUCKETS,
  sdkCatalogHash,
  sdkCatalogKey,
} from './english-sdk-catalog-key';
import { SDK_PRODUCTS_BY_DOCS_PRODUCT } from './english-sdk-scope';
import {
  normalizeSearchPlatform,
  tokenizeSearchText,
} from './search-normalization';
import type { DocsSearchScope } from './search-provider';

const root = 'https://api-ref.agora.io/en/';
const keys = new Set<number>(hashes);
const buckets = new Map<number, Promise<CatalogPage[]>>();
function loadBucket(key: string): Promise<CatalogPage[]> {
  const hash = sdkCatalogHash(key);
  if (!keys.has(hash)) return Promise.resolve([]);
  const id = hash % SDK_CATALOG_BUCKETS;
  let pending = buckets.get(id);
  if (!pending) {
    pending = import(`./english-sdk-catalog/${id}.json`)
      .then((m) => m.default as CatalogPage[])
      .catch((error) => {
        buckets.delete(id);
        throw error;
      });
    buckets.set(id, pending);
  }
  return pending;
}

function declarationName(label: string) {
  return label.replace(/ \[\d+\/\d+\]$/u, '');
}

export async function englishAppleMemberUrl(
  url: string,
  symbol: string,
  known?: readonly { url: string; title: string }[],
) {
  if (!url.startsWith(root) || !url.endsWith('#content')) return url;
  const pagePath = url.slice(root.length, -'#content'.length);
  if (!pagePath.includes('/Classes/')) return url;
  if (known) {
    const destination = root + pagePath + '#//api/name/' + symbol;
    return known.some((hit) => hit.title === symbol && hit.url === destination)
      ? destination
      : url;
  }
  const pages = await loadBucket(sdkCatalogKey(symbol));
  const page = pages.find((p) => p.path === pagePath);
  const member = page?.members.find(
    ([, name, fragment]) =>
      name === symbol && fragment.startsWith('//api/name/'),
  );
  return member ? root + pagePath + '#' + member[2] : url;
}

export async function publishedEnglishSdkHits(
  query: string,
  platform?: string,
  scope?: DocsSearchScope,
) {
  const products =
    scope?.field === 'product'
      ? SDK_PRODUCTS_BY_DOCS_PRODUCT[scope.value]
      : undefined;
  const explicitApi = scope?.field === 'tab' && scope.value === 'api-reference';
  if (scope && !products && !explicitApi) return [];
  const typed = query.normalize('NFKC').trim();
  const identity = parseApiQueryIdentity(typed);
  const value = identity?.target ?? typed;
  const call = value.endsWith('()');
  const segments = value.replace(/\(\)$/u, '').split(/::|->|\./u);
  const name = segments.pop() ?? '';
  // A declaration proves only its published type name, not arbitrary namespaces.
  if (
    segments.length > 1 ||
    !/^[A-Za-z_]\w*(?::\w*)*(?: +[A-Za-z_]\w*)*$/u.test(name)
  )
    return [];
  const owner = segments[0];
  const words = name.includes(' ');
  if (words && !platform && !explicitApi) return [];
  const key = sdkCatalogKey(name);
  const pages = await loadBucket(key);
  const ordinary = !identity && !owner && !call && !explicitApi;
  function match(page: CatalogPage, member: CatalogMember) {
    const [kind, label] = member;
    const symbol = declarationName(label);
    const matchesKey =
      sdkCatalogKey(symbol) === key ||
      ((kind === 'class' || kind === 'enum') &&
        page.aliases?.some((alias) => sdkCatalogKey(alias) === key));
    if (!matchesKey || (call && kind !== 'method')) return false;
    if (
      owner &&
      ![page.title, ...(page.aliases ?? [])].some(
        (title) => sdkCatalogKey(title) === sdkCatalogKey(owner),
      )
    )
      return false;
    if (words)
      return (
        kind === 'method' &&
        tokenizeSearchText(symbol).join(' ') ===
          tokenizeSearchText(name).join(' ')
      );
    // Plain words are valid text queries. A spelling such as "getstats" is an
    // identifier when a published multi-token declaration corroborates it.
    if (ordinary) return tokenizeSearchText(symbol).length > 1;
    return true;
  }
  const found = pages.flatMap((page) => {
    const [product, lane, version] = page.path.split('/');
    if (products && !products.includes(product)) return [];
    return page.members.flatMap((member) => {
      const [kind, label, fragment, nativeWindows] = member;
      const windows = platform === 'windows' && nativeWindows && lane === 'cpp';
      if (platform && !windows && normalizeSearchPlatform(lane) !== platform)
        return [];
      if (!match(page, member)) return [];
      const url = root + page.path + (fragment ? '#' + fragment : '');
      return [
        {
          url,
          objectID: url + '|' + label,
          title: label,
          product,
          platform: windows ? 'windows' : lane,
          version,
          namespace: page.title,
          memberKind:
            kind === 'enum-value' || kind === 'field' ? 'member' : kind,
          hierarchy: {
            lvl0: [
              'API Reference',
              product,
              windows ? 'Windows C++' : lane,
              version,
            ].join(' ❯ '),
            lvl1: label,
          },
        },
      ];
    });
  });
  const sameCase = found.filter((hit) => declarationName(hit.title) === name);
  if (!sameCase.length) return found;
  // Prefer the declared spelling over a documented binding alias. Equal letters
  // may also denote a property on one platform and a type on another.
  const exactKinds = new Set(sameCase.map((hit) => hit.memberKind));
  const aliases = found.filter(
    (hit) =>
      exactKinds.has(hit.memberKind) &&
      declarationName(hit.title).toLowerCase() !== name.toLowerCase(),
  );
  return [...sameCase, ...aliases];
}
