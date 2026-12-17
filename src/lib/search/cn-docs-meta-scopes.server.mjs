import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * @typedef {{
 *   scopeUrl: string,
 *   title?: string,
 *   pages?: unknown[],
 *   searchPlatforms?: string[],
 *   navScope?: import('../docs-meta-schema').DocsNavScope,
 * }} CnDocsMetaScope
 */

// Reader of the maintained Chinese meta.json files for build jobs, the search
// export and its audit (Vite config, Bun, Node and Vitest). The browser and the
// search service never import it. Do not call it for another locale.
/**
 * @param {string} [directory] Directory below content/docs/zh-CN.
 * @param {string} [contentRoot]
 * @returns {CnDocsMetaScope[]}
 */
export function readCnDocsMetaScopes(
  directory = '',
  contentRoot = path.resolve(process.cwd(), 'content/docs'),
) {
  const base = path.posix.join('zh-CN', directory);
  return readdirSync(path.join(contentRoot, base), {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((file) => path.basename(file) === 'meta.json')
    .sort()
    .map((file) => {
      const meta = JSON.parse(
        readFileSync(path.join(contentRoot, base, file), 'utf8'),
      );
      return {
        scopeUrl: [
          '',
          ...base.split('/'),
          ...path.dirname(file).split(path.sep),
        ]
          .filter((segment) => segment !== '.' && !/^\(.+\)$/.test(segment))
          .join('/'),
        title: meta.title,
        pages: meta.pages,
        searchPlatforms: meta.searchPlatforms,
        navScope: meta.navScope,
      };
    });
}
