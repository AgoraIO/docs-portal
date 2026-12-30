import { createRouter as createTanStackRouter } from '@tanstack/react-router';
import { NotFound } from '@/components/not-found';
import { getCnPublicRouteRewrite } from '@/lib/cn-public-routing';
import { cancelDocsHashScroll } from '@/lib/docs-hash';
import {
  DOCS_MAIN_SCROLL_RESTORATION_SELECTOR,
  installDocsScrollRestoration,
  resumeDocsHistoryScrollAfterRender,
} from '@/lib/docs-scroll-restoration';
import {
  normalizeInitialPlatformLocation,
  type PlatformQueryIndex,
} from '@/lib/platforms/query-route';
import {
  parseDocsSearch,
  parseEnglishSearch,
  stringifyDocsSearch,
  stringifyEnglishSearch,
} from '@/lib/search/search-url-state';
import { DOCS_REGION } from '@/lib/site-region';
import { installVitePreloadErrorHandler } from '@/lib/vite-preload-error';
import { routeTree } from './routeTree.gen';

installVitePreloadErrorHandler();
const platformQueryIndex: PlatformQueryIndex | undefined = import.meta.env
  .DOCS_PLATFORM_QUERY_INDEX;

export function getRouter() {
  const chinese = DOCS_REGION === 'cn';
  if (chinese && platformQueryIndex)
    normalizeInitialPlatformLocation(platformQueryIndex);
  const router = createTanStackRouter({
    routeTree,
    ...(chinese
      ? {
          parseSearch: parseDocsSearch,
          stringifySearch: stringifyDocsSearch,
          rewrite: getCnPublicRouteRewrite(DOCS_REGION, platformQueryIndex),
        }
      : {
          parseSearch: parseEnglishSearch,
          stringifySearch: stringifyEnglishSearch,
        }),
    defaultPreload: 'intent',
    scrollRestoration: true,
    scrollToTopSelectors: [DOCS_MAIN_SCROLL_RESTORATION_SELECTOR],
    defaultNotFoundComponent: NotFound,
  });
  if (chinese && typeof window !== 'undefined') {
    installDocsScrollRestoration(router.history, cancelDocsHashScroll);
    router.subscribe('onRendered', resumeDocsHistoryScrollAfterRender);
  }
  return router;
}
