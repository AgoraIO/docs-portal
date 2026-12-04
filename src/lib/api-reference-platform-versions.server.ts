import { zhCNApiReferenceCards } from './api-reference-cards-data.zh-cn';
import { resolveCnSdkPublication } from './search/cn-sdk-publication.server';

/** SDK version labels are independent of the current page's reference type. */
export function getApiReferencePlatformVersions(
  productId: string,
): Record<string, string> {
  return Object.fromEntries(
    zhCNApiReferenceCards.all.flatMap((entry) => {
      if (entry.productId !== productId || !entry.href.startsWith('/zh-CN/'))
        return [];
      const publication = resolveCnSdkPublication(entry.href);
      return publication.searchable && publication.version
        ? [[entry.href, `v${publication.version}`]]
        : [];
    }),
  );
}
