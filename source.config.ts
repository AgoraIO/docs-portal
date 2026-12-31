import { readdirSync } from 'node:fs';
import { defineConfig, defineDocs } from 'fumadocs-mdx/config';
import { z } from 'zod';
import { DOCS_PAGE_TYPES } from './src/lib/analytics/docs-page-type';
import { createScopedDocsFiles } from './src/lib/docs-dev-scope';
import { parseHttpMethod, parseHttpMethods } from './src/lib/docs-http-method';
import { docsMetaSchema } from './src/lib/docs-meta-schema';
import { createDocsMdxOptions } from './src/lib/mdx/docs-preset';
import {
  hasRetiredCnDocsUnder,
  isRetiredCnDocsPath,
} from './src/lib/retired-cn-docs.mjs';
import { sharedArticles } from './src/lib/shared-articles';

const useDynamicDocsRuntime =
  process.env.FUMADOCS_STATIC_PAYLOAD_DYNAMIC === 'true';
const scopedDocsFiles = createScopedDocsFiles(process.env.DOCS_DEV_SCOPE ?? '');
const scopedPath = scopedDocsFiles?.docs[0].split('/**/')[0];
// This Fumadocs version prefixes negative globs with "./" and its collection
// matcher treats negatives as alternatives. Use positive paths for publication.
// Split only the directories that contain retired content. Unaffected subtrees
// keep glob imports so collection matching and fresh builds stay inexpensive.
// Character classes keep route-group parentheses literal even after Fumadocs
// normalizes backslashes to slashes for Vite's import.meta.glob.
const collectionPath = (path: string) =>
  path.replace(/[()]/g, (character) => `[${character}]`);

function publishedCollectionFiles(
  directory: string,
  kind: 'docs' | 'meta',
): string[] {
  if (isRetiredCnDocsPath(directory)) return [];
  const prefix = directory ? `${directory}/` : '';
  const pattern = kind === 'docs' ? '*.{md,mdx}' : 'meta.{json,yaml}';
  if (!hasRetiredCnDocsUnder(directory)) {
    return [`${collectionPath(prefix)}**/${pattern}`];
  }

  return readdirSync(`content/docs/${directory}`, {
    withFileTypes: true,
  }).flatMap((entry) => {
    const file = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return publishedCollectionFiles(file, kind);
    const matches =
      kind === 'docs'
        ? /\.(md|mdx)$/.test(entry.name)
        : /^meta\.(json|yaml)$/.test(entry.name);
    return matches && !isRetiredCnDocsPath(file) ? [collectionPath(file)] : [];
  });
}

const rawDocSchema = z.object({
  analyticsPageType: z.enum(DOCS_PAGE_TYPES).optional(),
  httpMethod: z.unknown().transform(parseHttpMethod).optional(),
  httpMethods: z.unknown().transform(parseHttpMethods).optional(),
  title: z.string().optional(),
  seoTitle: z.string().optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  hidePlatformTabs: z.boolean().optional(),
  hideToc: z.boolean().optional(),
  layout: z.enum(['platform-group']).optional(),
  tocMaxDepth: z.number().int().min(1).max(6).optional(),
  platforms: z.array(z.string()).optional(),
  titlePlatforms: z.array(z.string()).optional(),
  // Other titles customers search for this page. Read by Chinese search only.
  searchAliases: z.array(z.string()).optional(),
  defaultPlatform: z.string().optional(),
  _openapi: z.looseObject({}).optional(),
  _migration: z
    .object({
      generator: z.string().optional(),
      warnings: z.array(z.object({ code: z.string() })).optional(),
    })
    .optional(),
});

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    async: true,
    dynamic: useDynamicDocsRuntime,
    files: [
      ...publishedCollectionFiles(scopedPath ?? '', 'docs'),
      // Scoped local previews can include an entrance outside its source tab.
      ...Array.from(sharedArticles).flatMap(([entry, target]) =>
        scopedPath &&
        entry.startsWith('/' + scopedPath + '/') &&
        !target.startsWith('/' + scopedPath + '/')
          ? [target.slice(1) + '.md']
          : [],
      ),
    ],
    schema: rawDocSchema,
    mdxOptions: createDocsMdxOptions(
      process.env.VITE_DOCS_REGION === 'cn' ? 'cn' : 'global',
    ),
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    files: [
      ...(scopedDocsFiles?.meta.slice(0, -1).map(collectionPath) ?? []),
      ...publishedCollectionFiles(scopedPath ?? '', 'meta'),
    ],
    schema: docsMetaSchema,
  },
});

export default defineConfig();
