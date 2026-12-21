import { createFileRoute, notFound } from '@tanstack/react-router';
import { DocsShell } from '@/components/docs-shell/DocsShell';
import { EnglishDocsSearchPage } from '@/components/search/EnglishDocsSearchPage';
import { parseEnglishSearchPlatform } from '@/components/search/EnglishSearchFilters';
import { isPublishedDocLocale } from '@/lib/docs-routing';
import { readStaticDocsSearchIndex } from '@/lib/docs-search-index';
import { loadSearchPageShell } from '@/lib/search/search-page-shell';
import { useEnglishSearchResults } from '@/lib/search/use-english-search-results';

export const Route = createFileRoute('/en/search')({
  validateSearch: (search) => ({
    product: typeof search.product === 'string' ? search.product : undefined,
    platform: parseEnglishSearchPlatform(search.platform),
    q: typeof search.q === 'string' ? search.q.trim() : undefined,
  }),
  loader: () => {
    if (!isPublishedDocLocale('en')) throw notFound();
    return loadSearchPageShell('en');
  },
  head: () => ({
    meta: [
      { title: 'Search docs | Agora Docs' },
      { name: 'robots', content: 'noindex, follow' },
    ],
  }),
  component: EnglishSearchRoute,
});

function EnglishSearchRoute() {
  const shell = Route.useLoaderData();
  const search = Route.useSearch();
  const { q: query = '', product, platform } = search;
  const selectedScope = shell.productScopes.find((item) => item.id === product);
  const navigate = Route.useNavigate();
  const { status, results, retry, apiUnavailable } = useEnglishSearchResults(
    query,
    selectedScope?.scope,
    platform,
  );
  function updateSearch(patch: Partial<typeof search>, replace = false) {
    void navigate({
      replace,
      resetScroll: false,
      search: {
        q: query || undefined,
        product: selectedScope?.id,
        platform,
        ...patch,
      },
    });
  }

  return (
    <DocsShell
      {...shell}
      activePath="/en/search"
      activeTab="search"
      hideToc
      layoutMode="search"
      loadPages={() => readStaticDocsSearchIndex('en')}
      locale="en"
      sidebar={[]}
      toc={[]}
    >
      <EnglishDocsSearchPage
        tabs={shell.tabs}
        filters={{
          productScopes: shell.productScopes,
          scopeId: selectedScope?.id ?? null,
          platform: platform ?? null,
          onScopeChange: (id) => updateSearch({ product: id ?? undefined }),
          onPlatformChange: (value) =>
            updateSearch({ platform: parseEnglishSearchPlatform(value) }),
        }}
        query={query}
        results={results}
        status={status}
        apiUnavailable={apiUnavailable}
        onRetry={retry}
        onSubmit={(q, replace) => updateSearch({ q: q || undefined }, replace)}
      />
    </DocsShell>
  );
}
