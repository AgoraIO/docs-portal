const pendingIndexes = new Map<string, Promise<void>>();
const loadedIndexes = new Map<string, Map<string, string>>();
const hintedModules = new Set<string>();

function getIndexUrl(pathname: string) {
  if (typeof document === 'undefined') return;
  const section = pathname.match(/^\/en\/([a-z0-9-]+)(?:\/|$)/)?.[1];
  if (!section) return;

  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name=docs-navigation-preload]',
  );
  if (
    !meta ||
    !/^\/__static\/docs-preload\/[a-f0-9]{16}$/.test(meta.content) ||
    !meta.dataset.sections?.split(' ').includes(section)
  )
    return;

  return `${meta.content}/${section}.json`;
}

export function loadDocsNavigationIndex(pathname: string) {
  const url = getIndexUrl(pathname);
  if (!url || loadedIndexes.has(url)) return;
  const pending = pendingIndexes.get(url);
  if (pending) return pending;

  const request = fetch(url)
    .then(async (response) => {
      if (!response.ok) return;
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      const index = new Map<string, string>();
      for (const [pathname, file] of Object.entries(data)) {
        if (
          typeof file === 'string' &&
          /^\/assets\/[\w.-]+-[\w-]+\.js$/.test(file)
        ) {
          index.set(pathname, file);
        }
      }
      loadedIndexes.set(url, index);
    })
    .catch(() => {
      // Older loaded HTML can refer to an index from a previous deployment.
    })
    .finally(() => pendingIndexes.delete(url));

  pendingIndexes.set(url, request);
  return request;
}

export function preloadDocsNavigationModule(pathname: string) {
  const indexUrl = getIndexUrl(pathname);
  if (!indexUrl) return;
  const file = loadedIndexes.get(indexUrl)?.get(pathname);
  if (!file || hintedModules.has(file)) return;

  const link = document.createElement('link');
  link.rel = 'modulepreload';
  link.href = file;
  hintedModules.add(file);
  document.head.append(link);
}
