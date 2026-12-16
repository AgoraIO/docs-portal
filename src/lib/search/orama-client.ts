import type { SearchClient } from 'fumadocs-core/search/client';
import type { SearchEntry } from '../docs-search';
import { rankEnglishDocs } from './english-docs-ranking';
import {
  allowsSpellingCorrection,
  correctEnglishWords,
  englishQueryWords,
  englishWords,
} from './english-query';
import { classifySearchIntent } from './search-intent';
import type { DocsSearchScope } from './search-provider';

const ORAMA_DOCS_SCHEMA = {
  content: 'string',
  description: 'string',
  objectType: 'enum',
  platform: 'enum[]',
  product: 'enum',
  tab: 'enum',
  title: 'string',
  url: 'string',
} as const;

// Product and platform filters query the same immutable page snapshot.
const indexes = new WeakMap<
  SearchEntry[],
  ReturnType<typeof createOramaDocsIndex>
>();

function getOramaDocsIndex(pages: SearchEntry[]) {
  let index = indexes.get(pages);
  if (!index) {
    index = createOramaDocsIndex(pages).catch((error) => {
      indexes.delete(pages);
      throw error;
    });
    indexes.set(pages, index);
  }
  return index;
}

export function createOramaDocsClient({
  pages,
  english = false,
  platform,
  scope,
}: {
  pages: SearchEntry[];
  english?: boolean;
  platform?: string;
  scope?: DocsSearchScope;
}): SearchClient {
  let vocabulary: Set<string> | undefined;
  return {
    deps: [pages, english, scope, platform],
    async search(query) {
      if (!query.trim()) {
        return [];
      }

      const { database, pagesByUrl } = await getOramaDocsIndex(pages);
      const { search } = await import('@orama/orama');
      const intent = english ? classifySearchIntent(query) : undefined;
      const find = async (term: string) => {
        const result = await search(database, {
          boost: { title: 4, description: 2 },
          limit: english ? 40 : 12,
          properties: ['title', 'description', 'content', 'url'],
          term,
          where: buildWhereFilter({ platform, scope }),
        });
        if (!intent) return result.hits;
        const docs = result.hits.map(({ document }) => {
          const page = pagesByUrl.get(document.url);
          return {
            document,
            url: document.url,
            title: document.title,
            breadcrumbs: page?.breadcrumbs,
            product: page?.product,
            platform: page?.platform,
            recordKind: String(document.objectType),
            description: document.description,
            snippet: document.content,
          };
        });
        return rankEnglishDocs(
          docs,
          { ...intent, normalizedQuery: term.toLowerCase() },
          { fullText: true },
        ).slice(0, 12);
      };
      const words =
        intent && allowsSpellingCorrection(intent)
          ? englishQueryWords(query)
          : undefined;
      const term = words?.length ? words.join(' ') : query;
      let ranked = await find(term);
      if (!ranked.length && words?.length) {
        vocabulary ??= new Set(
          pages.flatMap((page) => englishWords(page.title)),
        );
        const corrected = correctEnglishWords(words, vocabulary).join(' ');
        if (corrected !== term) ranked = await find(corrected);
      }
      return ranked.map(({ document }) => ({
        content: document.title,
        id: document.url,
        objectType: document.objectType,
        path: pagesByUrl.get(document.url)?.breadcrumbs ?? [],
        platform: document.platform,
        product: document.product,
        tab: document.tab,
        title: document.title,
        type: 'page' as const,
        url: document.url,
      }));
    },
  };
}

async function createOramaDocsIndex(pages: SearchEntry[]) {
  const { create, insertMultiple } = await import('@orama/orama');
  const database = create({
    components: {
      tokenizer: createDocsTokenizer(),
    },
    schema: ORAMA_DOCS_SCHEMA,
  });

  await insertMultiple(
    database,
    pages.map((page) => ({
      content: page.content ?? '',
      description: page.description ?? '',
      objectType: page.objectType ?? 'docs',
      platform: page.platform ?? [],
      product: page.product ?? '',
      tab: page.tab ?? '',
      title: page.title,
      url: page.url,
    })),
  );

  return {
    database,
    pagesByUrl: new Map(pages.map((page) => [page.url, page])),
  };
}

function buildWhereFilter({
  platform,
  scope,
}: {
  platform?: string;
  scope?: DocsSearchScope;
}) {
  const conditions = [
    platform
      ? {
          platform: {
            containsAll: [platform],
          },
        }
      : undefined,
    scope
      ? {
          [scope.field]: {
            eq: scope.value,
          },
        }
      : undefined,
  ].filter((condition) => condition !== undefined);

  if (conditions.length === 0) {
    return undefined;
  }

  return conditions.length === 1 ? conditions[0] : { and: conditions };
}

function createDocsTokenizer() {
  return {
    language: 'docs',
    normalizationCache: new Map<string, string>(),
    tokenize(raw: string) {
      const normalized = raw.normalize('NFKC').toLowerCase();
      const sourceTokens =
        normalized.match(/[\p{Script=Han}]+|[\p{Letter}\p{Number}_-]+/gu) ?? [];
      const tokens = new Set<string>();

      for (const sourceToken of sourceTokens) {
        tokens.add(sourceToken);

        if (!/\p{Script=Han}/u.test(sourceToken)) {
          continue;
        }

        const characters = Array.from(sourceToken);
        for (const character of characters) {
          tokens.add(character);
        }
        for (let index = 0; index < characters.length - 1; index += 1) {
          tokens.add(`${characters[index]}${characters[index + 1]}`);
        }
      }

      return [...tokens];
    },
  };
}
