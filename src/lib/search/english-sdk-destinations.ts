import pages from './english-sdk-catalog.json';
import { normalizeSearchPlatform } from './search-normalization';
import type { DocsSearchScope } from './search-provider';

const root = 'https://api-ref.agora.io/en/';
const exact = new Map<
  string,
  { page: (typeof pages)[number]; name: string; anchor: string }[]
>();
const appleAnchors = new Map<string, Set<string>>();

function add(page: (typeof pages)[number], name: string, anchor = '') {
  const key = name.replace(/ \[\d+\/\d+\]$/, '').toLowerCase();
  const list = exact.get(key) ?? [];
  list.push({ page, name, anchor });
  exact.set(key, list);
}

for (const page of pages) {
  if (page.path.includes('/Classes/')) {
    appleAnchors.set(page.path, new Set(page.members));
    continue;
  }
  if (page.path.includes('/enum_')) add(page, page.title);
  for (const entry of page.members) {
    const [name, anchor] = entry.split('#');
    add(page, name, anchor);
  }
}

export function englishAppleMemberUrl(url: string, symbol: string) {
  const match =
    /^https:\/\/api-ref\.agora\.io\/en\/(video-sdk|voice-sdk)\/(ios\/3\.x\/Classes\/[\w-]+\.html)#content$/.exec(
      url,
    );
  // Each product has its own reference site. Only rewrite verified anchors.
  return match && appleAnchors.get(match[1] + '/' + match[2])?.has(symbol)
    ? url.slice(0, -'content'.length) + '//api/name/' + symbol
    : url;
}

export function publishedEnglishSdkHits(
  query: string,
  platform?: string,
  scope?: DocsSearchScope,
) {
  if (
    scope &&
    !(scope.field === 'product' && ['rtc', 'video'].includes(scope.value)) &&
    !(scope.field === 'tab' && scope.value === 'api-reference')
  )
    return [];
  const candidates = exact.get(query.replace(/\s+/g, '').toLowerCase()) ?? [];
  return candidates
    .flatMap(({ page, name, anchor }) => {
      const [, lane, version] = page.path.split('/');
      const windowsCpp =
        platform === 'windows' &&
        lane === 'cpp' &&
        page.windows?.includes(name.split(' ')[0]);
      if (platform && !windowsCpp && normalizeSearchPlatform(lane) !== platform)
        return [];
      if (!platform && !page.path.includes('/enum_')) return []; // An unspecified method keeps the federated platform choice.
      const fragment =
        anchor ||
        (page.path.includes('/enum_') && page.title !== name
          ? ':~:text=' + encodeURIComponent(name)
          : '');
      const url = root + page.path + (fragment ? '#' + fragment : '');
      return [
        {
          url,
          objectID: url + '|' + name,
          title: name,
          product: 'video-sdk',
          platform: windowsCpp ? 'windows' : lane,
          version,
          namespace: page.title,
          hierarchy: {
            lvl0:
              'API Reference ❯ Video SDK ❯ ' +
              (windowsCpp ? 'Windows C++' : lane) +
              ' ❯ ' +
              version,
            lvl1: name,
          },
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.title === query) - Number(a.title === query) ||
        Number(b.platform === 'cpp') - Number(a.platform === 'cpp'),
    );
}
