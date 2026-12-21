import { platformRegistry } from '../platforms/registry';
import { englishRankingTerms } from './english-docs-ranking';
import { normalizeSearchText } from './search-normalization';
import type { DocsSearchScope } from './search-provider';

export type EnglishGuide = {
  description?: string;
  url: string;
  title: string;
  product?: string;
  tab: string;
  platform: string[];
  breadcrumbs?: string[];
  sections?: [platform: string, url: string, ids: string[]][];
};

// Only an unambiguous, complete platform name can narrow an unscoped query.
export function namedPlatform(query: string) {
  const text =
    ' ' + normalizeSearchText(query).replace(/[^a-z0-9+#]+/g, ' ') + ' ';
  // Match complete names before their parts (a compound platform may
  // contain another platform's whole name).
  const names = Object.entries(platformRegistry).flatMap(([key, entry]) =>
    [key, entry.label.en].map((label) => ({
      key,
      label: ' ' + label.toLowerCase().replaceAll('-', ' ') + ' ',
    })),
  );
  const matches = names.filter(({ label }) => text.includes(label));
  const keys = new Set(
    matches
      .filter(
        ({ label }) =>
          !matches.some(
            (other) => other.label !== label && other.label.includes(label),
          ),
      )
      .map(({ key }) => key),
  );
  if (keys.size === 1) return [...keys][0];
}

// Use only paths emitted by this release's route manifest. A hosted record
// can still contain a parent URL and a platform-specific heading ID.
export function createEnglishGuideLookup(guides: EnglishGuide[]) {
  const pages = new Map(guides.map((page) => [page.url, page]));
  const titles = new Map<string, EnglishGuide[]>();
  for (const guide of guides) {
    const key = normalizeSearchText(guide.title);
    titles.set(key, [...(titles.get(key) ?? []), guide]);
  }
  let vocabulary: Set<string> | undefined;
  return {
    terms() {
      vocabulary ??= new Set(
        guides.flatMap((guide) =>
          englishRankingTerms([guide.title, guide.description].join(' ')),
        ),
      );
      return vocabulary;
    },
    exact(query: string, scope?: DocsSearchScope, platform?: string) {
      return (titles.get(normalizeSearchText(query)) ?? []).filter(
        (guide) =>
          (!scope || guide[scope.field] === scope.value) &&
          (!platform || guide.platform.includes(platform)),
      );
    },
    description(url: string) {
      return pages.get(url)?.description;
    },
    destination(url: string, platform?: string, titleMatch = false) {
      const [path, id] = url.split('#');
      const sections = pages.get(path)?.sections;
      const selected = sections?.find(([key]) => key === platform);
      // A full guide title identifies the guide, not an incidental section
      // which may disappear when a different tab is selected on hydration.
      if (titleMatch && pages.has(path)) return selected?.[1] ?? path;
      if (!id) return selected?.[1] ?? url;
      const owner = sections?.find(([, , ids]) => ids.includes(id));
      if (!owner) return url;
      if (platform && owner[0] !== platform) {
        return selected?.[1] ?? path;
      }
      return owner[1] + '#' + id;
    },
  };
}

let pending:
  | Promise<ReturnType<typeof createEnglishGuideLookup> | undefined>
  | undefined;
export function loadEnglishGuideLookup() {
  const name = 'english-guide-lookup';
  pending ??= import(`./generated/${name}.json`)
    .then(({ default: guides }) => createEnglishGuideLookup(guides))
    .catch(() => undefined);
  return pending;
}
