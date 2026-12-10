import { createFileRoute, notFound } from '@tanstack/react-router';
import { DocsShell } from '@/components/docs-shell/DocsShell';
import { DocsSearchPage } from '@/components/search/DocsSearchPage';
import { isPublishedDocLocale } from '@/lib/docs-routing';
import { loadSearchPageShell } from '@/lib/search/search-page-shell';
import { parseSearchPageState } from '@/lib/search/search-page-state';

export const Route = createFileRoute('/$locale/search')({
  validateSearch: parseSearchPageState,
  loader: async ({ params }) => {
    if (params.locale !== 'zh-CN' || !isPublishedDocLocale(params.locale))
      throw notFound();
    return loadSearchPageShell(params.locale);
  },
  head: () => ({
    meta: [
      { title: '搜索文档 | 声网文档中心' },
      { name: 'robots', content: 'noindex, follow' },
    ],
  }),
  component: SearchRoute,
});

function SearchRoute() {
  const state = Route.useSearch();
  const { locale } = Route.useParams();
  const payload = Route.useLoaderData();
  const navigate = Route.useNavigate();
  return (
    <DocsShell
      activePath={`/${locale}/search`}
      activeTab="search"
      hideToc
      layoutMode="search"
      loadPages={async () => []}
      locale={locale}
      localeLinks={payload.localeLinks}
      productScopes={payload.productScopes}
      sidebar={[]}
      tabs={payload.tabs}
      toc={[]}
    >
      <DocsSearchPage
        productScopes={payload.productScopes}
        state={state}
        onChange={(patch) => {
          void navigate({
            search: (previous) =>
              parseSearchPageState({
                ...previous,
                ...patch,
                page: patch.page ?? 1,
                loaded: 'loaded' in patch ? patch.loaded : undefined,
              }),
            resetScroll: patch.loaded
              ? false
              : patch.page !== undefined && patch.q === undefined,
          });
        }}
      />
    </DocsShell>
  );
}
