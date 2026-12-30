import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

type ClientManifest = Record<
  string,
  { file: string; isDynamicEntry?: boolean }
>;
type IndexLocation = { directory: string; sections: string[] };
const manifestPath = '.vite/manifest.json';
const existingMetadata = /<meta name="docs-navigation-preload"[^>]*>/;

export async function writeDocsNavigationPreloadIndexes(
  root: string,
  pages: { url: string }[],
  manifest?: ClientManifest,
): Promise<IndexLocation | undefined> {
  const clientManifest: ClientManifest =
    manifest ??
    JSON.parse(await readFile(path.join(root, manifestPath), 'utf8'));
  const modules = new Map<string, string>();
  const ambiguous = new Set<string>();
  for (const [id, chunk] of Object.entries(clientManifest)) {
    const [source, query] = id.split('?');
    if (
      !chunk.isDynamicEntry ||
      !source.startsWith('content/docs/en/') ||
      !/\.mdx?$/.test(source) ||
      !/^assets\/[\w.-]+-[\w-]+\.js$/.test(chunk.file)
    )
      continue;

    const options = new URLSearchParams(query);
    if (options.get('collection') !== 'docs' || options.has('only')) continue;
    const contentPath = source.slice('content/docs/'.length);
    if (modules.has(contentPath) && modules.get(contentPath) !== chunk.file) {
      ambiguous.add(contentPath);
    }
    modules.set(contentPath, chunk.file);
  }

  const indexes = new Map<string, Record<string, string>>();
  for (const { url } of pages) {
    const route = url.match(/^\/en\/([a-z0-9-]+)(\/[^?#\\]+)?$/);
    if (!route) continue;
    const [, section, slug] = route;
    const relative = slug?.slice(1) ?? 'index';
    if (
      relative.split('/').some((part) => !part || part === '.' || part === '..')
    )
      continue;
    const payloadPath = path.join(
      root,
      '__static/docs/en',
      section,
      `${relative}.json`,
    );
    if (!existsSync(payloadPath)) continue;
    const payload = JSON.parse(await readFile(payloadPath, 'utf8'));
    const body = payload.body;

    if (
      payload.activePath !== url ||
      payload.redirectUrl ||
      body?.kind !== 'mdx' ||
      body.platformTabs
    )
      continue;
    const chunk = modules.get(body.contentPath);
    if (
      !chunk ||
      ambiguous.has(body.contentPath) ||
      !existsSync(path.join(root, chunk))
    )
      continue;

    const index = indexes.get(section) ?? {};
    index[url] = `/${chunk}`;
    indexes.set(section, index);
  }

  const sections = [...indexes.keys()].sort();
  if (!sections.length) return undefined;
  const content = sections.map((section) => {
    const index = indexes.get(section) ?? {};
    return JSON.stringify(Object.fromEntries(Object.entries(index).sort()));
  });
  const hash = createHash('sha256');
  hash.update(JSON.stringify(sections));
  for (const index of content) hash.update(index);
  const directory = `/__static/docs-preload/${hash.digest('hex').slice(0, 16)}`;
  await mkdir(path.join(root, directory), { recursive: true });
  await Promise.all(
    sections.map((section, i) =>
      writeFile(path.join(root, directory, `${section}.json`), content[i]),
    ),
  );
  return { directory, sections };
}

export function addDocsNavigationPreloadMetadata(
  html: string,
  location: IndexLocation | undefined,
) {
  if (!location) return html;
  const meta = `<meta name="docs-navigation-preload" content="${location.directory}" data-sections="${location.sections.join(' ')}">`;
  if (existingMetadata.test(html)) return html.replace(existingMetadata, meta);
  return html.replace('</head>', `${meta}</head>`);
}
