import type { ApiReferenceCardEntry } from '../api-reference-cards-data.zh-cn';
import {
  API_PAGE_NAVIGATION_SCHEMA,
  type ApiPageMetadata,
  isApiPageNavigationEntry,
  normalizeApiPageRouteKey,
  type PublishedApiPage,
} from './page-navigation';

type Source = {
  url: string;
  path: string;
  data: {
    title: string;
    load: () => Promise<{ _exports?: Record<string, unknown> }>;
  };
};
type Payload =
  | {
      activePath: string;
      body: { kind: string; contentPath?: string };
      sidebarHeader?: {
        versionSwitcher?: {
          currentId: string;
          versions: { id: string; label: string }[];
        };
      };
    }
  | { redirectUrl: string }
  | null;

export async function collectPublishedApiPages(
  sources: Source[],
  loadPayload: (url: string) => Promise<Payload>,
  resolveEntry: (url: string) => ApiReferenceCardEntry | undefined,
  currentPublication: (url: string) => {
    searchable: boolean;
    version?: string;
  },
  onProgress: (count: number) => void = () => {},
) {
  const pages: PublishedApiPage[] = [];
  const excluded: { url: string; reason: string }[] = [];
  for (const source of sources) {
    const entry = resolveEntry(source.url);
    const publication = currentPublication(source.url);
    if (!isApiPageNavigationEntry(entry) || !publication.searchable) continue;
    const catalogPublication = currentPublication(entry.href);
    if (
      !catalogPublication.searchable ||
      catalogPublication.version !== publication.version ||
      (!publication.version &&
        /\/v?\d+\.\d+(?:\.\d+)?(?:\/|$)/.test(source.url))
    )
      continue;
    const payload = await loadPayload(source.url);
    if (
      !payload ||
      'redirectUrl' in payload ||
      payload.activePath !== source.url ||
      payload.body.kind !== 'mdx' ||
      payload.body.contentPath !== source.path
    ) {
      excluded.push({
        url: source.url,
        reason: 'not-a-published-canonical-body',
      });
      continue;
    }
    const versions = payload.sidebarHeader?.versionSwitcher;
    const activeVersion = versions?.versions.find(
      (version) => version.id === versions.currentId,
    )?.label;
    if (
      publication.version &&
      activeVersion?.replace(/^v/i, '') !== publication.version
    ) {
      excluded.push({
        url: source.url,
        reason: 'not-the-declared-current-version',
      });
      continue;
    }
    const loaded = await source.data.load();
    const metadata = loaded._exports?.apiPageMetadata as
      | ApiPageMetadata
      | undefined;
    if (
      !metadata ||
      metadata.schemaVersion !== API_PAGE_NAVIGATION_SCHEMA ||
      metadata.sourcePath !== source.path
    )
      throw new Error(`Compiled API page identity missing: ${source.path}`);
    const root = entry.href.slice(0, entry.href.lastIndexOf('/'));
    if (!source.url.startsWith(`${root}/`)) continue;
    pages.push({
      url: source.url,
      sourcePath: source.path,
      productId: entry.productId,
      catalogHref: entry.href,
      routeKey: normalizeApiPageRouteKey(
        source.url.slice(root.length + 1),
        entry,
      ),
      title: source.data.title,
      fingerprint: metadata.fingerprint,
      ...(metadata.documentId ? { documentId: metadata.documentId } : {}),
      ...(activeVersion ? { version: activeVersion } : {}),
    });
    onProgress(pages.length);
  }
  return { pages, excluded };
}
