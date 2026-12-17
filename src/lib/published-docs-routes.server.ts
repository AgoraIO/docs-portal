import { readFileSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isKnownPlatform } from './platforms/registry';
import {
  type SharedPlatformPayloadIndex,
  sharedPayloadPlatforms,
} from './platforms/shared-payload';
import type { PublishedDocsRoute } from './published-docs-routes';

export const PUBLISHED_DOCS_ROUTES_MANIFEST_PATH =
  'public/__static/docs-routes.json';
export const DOCS_PRERENDER_PATHS_MANIFEST_PATH =
  'public/__static/docs-prerender-paths.json';

// A platform route can overwrite a same-named page in the route manifest.
// Check the files that Vite will actually copy, including redirect payloads.
export function buildSharedPlatformPayloadIndex(
  routes: readonly PublishedDocsRoute[],
  prerenderPaths: readonly string[],
  directory = 'public/__static/docs',
): SharedPlatformPayloadIndex | undefined {
  if (
    routes.length !== prerenderPaths.length ||
    routes.some(({ url }, i) => url !== prerenderPaths[i])
  ) {
    return undefined;
  }

  const byUrl = new Map(routes.map((route) => [route.url, route]));
  if (byUrl.size !== routes.length) return undefined;

  const candidates = new Set(
    routes
      .filter((route) => route.platform)
      .map((route) => route.canonicalPath),
  );
  const pages: SharedPlatformPayloadIndex['pages'] = {};
  for (const canonicalPath of candidates) {
    const parent = byUrl.get(canonicalPath);
    if (
      !canonicalPath.startsWith('/en/') ||
      path.posix.normalize(canonicalPath) !== canonicalPath ||
      parent?.canonicalPath !== canonicalPath ||
      parent.platform
    )
      continue;
    try {
      const file = path.join(directory, `${canonicalPath}.json`);
      const supported = sharedPayloadPlatforms(
        JSON.parse(readFileSync(file, 'utf8')),
        canonicalPath,
      );
      const shared = supported.filter((platform) => {
        const url = `${canonicalPath}/${platform}`;
        const route = byUrl.get(url);
        return (
          route?.canonicalPath === canonicalPath &&
          route.platform === platform &&
          !statSync(path.join(directory, `${url}.json`), {
            throwIfNoEntry: false,
          })
        );
      });
      if (shared.length) pages[canonicalPath] = shared;
    } catch {
      // If the payload is malformed or unreadable, keep exact-first lookup.
    }
  }
  return { version: 1, pages };
}

export async function writeStaticDocsRouteManifests({
  directory = path.dirname(PUBLISHED_DOCS_ROUTES_MANIFEST_PATH),
  machineReadableRoutes,
  prerenderRoutes,
}: {
  directory?: string;
  machineReadableRoutes: readonly PublishedDocsRoute[];
  prerenderRoutes: readonly PublishedDocsRoute[];
}) {
  await mkdir(directory, { recursive: true });
  await Promise.all([
    writeFile(
      path.join(directory, path.basename(PUBLISHED_DOCS_ROUTES_MANIFEST_PATH)),
      `${JSON.stringify(machineReadableRoutes)}\n`,
    ),
    writeFile(
      path.join(directory, path.basename(DOCS_PRERENDER_PATHS_MANIFEST_PATH)),
      `${JSON.stringify(prerenderRoutes.map((route) => route.url))}\n`,
    ),
  ]);
}

export function readPublishedDocsRoutes(
  manifestPath = PUBLISHED_DOCS_ROUTES_MANIFEST_PATH,
) {
  const routes = readRequiredManifest(manifestPath, 'published docs routes');

  if (!Array.isArray(routes) || !routes.every(isPublishedDocsRoute)) {
    throw new Error(
      `Invalid published docs routes manifest at ${manifestPath}.`,
    );
  }

  return routes;
}

export function readDocsPrerenderPaths(
  manifestPath = DOCS_PRERENDER_PATHS_MANIFEST_PATH,
) {
  const paths = readRequiredManifest(manifestPath, 'docs prerender paths');
  if (
    !Array.isArray(paths) ||
    !paths.every(
      (value): value is string =>
        typeof value === 'string' && value.startsWith('/'),
    )
  ) {
    throw new Error(
      `Invalid docs prerender paths manifest at ${manifestPath}.`,
    );
  }
  return paths;
}

function readRequiredManifest(manifestPath: string, name: string): unknown {
  let value: string;

  try {
    value = readFileSync(manifestPath, 'utf8');
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    ) {
      throw new Error(
        `Missing ${name} manifest at ${manifestPath}. Run docs:static-payload before the static app build.`,
      );
    }

    throw error;
  }

  return JSON.parse(value);
}

function isPublishedDocsRoute(value: unknown): value is PublishedDocsRoute {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const route = value as Partial<PublishedDocsRoute>;

  return (
    typeof route.canonicalPath === 'string' &&
    typeof route.markdownPath === 'string' &&
    typeof route.url === 'string' &&
    (route.platform === undefined || isKnownPlatform(route.platform)) &&
    (route.version === undefined || typeof route.version === 'string')
  );
}
