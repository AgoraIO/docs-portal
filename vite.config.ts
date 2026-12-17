import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import mdx from 'fumadocs-mdx/vite';
import { nitro } from 'nitro/vite';
import { configDefaults, defineConfig } from 'vitest/config';
import { getOpenApiPrerenderPaths } from './src/lib/openapi/lanes';
import { createPlatformQueryIndex } from './src/lib/platforms/query-route';
import { getContentDocsPrerenderPaths } from './src/lib/prerender-content-routes';
import { shouldPrerenderPage } from './src/lib/prerender-filter';
import {
  createDocsPrerenderPaths,
  selectStaticDocsPrerenderPaths,
} from './src/lib/prerender-pages';
import {
  buildSharedPlatformPayloadIndex,
  readDocsPrerenderPaths,
  readPublishedDocsRoutes,
} from './src/lib/published-docs-routes.server';
import { readCnSdkNestedPublications } from './src/lib/search/cn-sdk-nested-publications.server';

const isTest = process.env.VITEST === 'true';
const buildTarget = process.env.DOCS_BUILD_TARGET;
if (buildTarget && !['static', 'service'].includes(buildTarget)) {
  throw new Error('DOCS_BUILD_TARGET must be static or service');
}
const isServiceDeployment = buildTarget === 'service';
const isStaticDeployment =
  !isServiceDeployment &&
  (buildTarget === 'static' ||
    process.env.TSS_STATIC_PRERENDER === 'true' ||
    process.env.TSS_SPA_STATIC_EXPERIMENT === 'true');
const selectedPrerenderPaths = process.env.TSS_PRERENDER_PATHS?.split(',')
  .map((path) => path.trim())
  .filter(Boolean);
const publishedDocsRoutes =
  !isTest && isStaticDeployment ? readPublishedDocsRoutes() : [];
const publishedPaths =
  !isTest && isStaticDeployment ? readDocsPrerenderPaths() : [];
const isChinese = process.env.VITE_DOCS_REGION === 'cn';
const sharedPlatformPayloads =
  !isTest && isStaticDeployment && !isChinese
    ? buildSharedPlatformPayloadIndex(publishedDocsRoutes, publishedPaths)
    : undefined;
const docsPrerenderPaths =
  isTest || isServiceDeployment
    ? []
    : isStaticDeployment
      ? [...publishedPaths, isChinese ? '/zh-CN/search' : '/en/search']
      : createDocsPrerenderPaths({
          openApiPaths: getOpenApiPrerenderPaths(),
          pages: getContentDocsPrerenderPaths().map((url) => ({ url })),
        });
const prerenderPages = (
  isStaticDeployment
    ? selectStaticDocsPrerenderPaths(docsPrerenderPaths, selectedPrerenderPaths)
    : docsPrerenderPaths
).map((path) => ({ path }));

export default defineConfig({
  define: {
    'import.meta.env.DOCS_PLATFORM_QUERY_INDEX':
      isStaticDeployment && !isTest && isChinese
        ? JSON.stringify(createPlatformQueryIndex(publishedDocsRoutes))
        : 'undefined',
    ...(sharedPlatformPayloads
      ? {
          __GLOBAL_SHARED_PLATFORM_PAYLOADS__: JSON.stringify(
            sharedPlatformPayloads,
          ),
        }
      : {}),
    // Nested SDK publications (navScope.versionOverrides) named in CN search.
    // Only Chinese builds and tests read this metadata and receive the constant.
    ...(isTest || process.env.VITE_DOCS_REGION === 'cn'
      ? {
          __CN_SDK_NESTED_PUBLICATIONS__: JSON.stringify(
            readCnSdkNestedPublications(),
          ),
        }
      : {}),
  },
  // The service build must not overwrite the separately published static site.
  ...(isServiceDeployment
    ? { publicDir: false, build: { outDir: 'dist/service' } }
    : {}),
  server: {
    host: '127.0.0.1',
    port: 3000,
  },
  preview: {
    host: '127.0.0.1',
  },
  optimizeDeps: {
    include: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
  test: {
    exclude: [...configDefaults.exclude, '.agent/**'],
    environment: 'happy-dom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    pool: 'forks',
  },
  plugins: [
    mdx(await import('./source.config')),
    tailwindcss(),
    ...(isTest
      ? [react()]
      : [
          tanstackStart({
            ...(isServiceDeployment
              ? {
                  router: {
                    entry: 'router.service.ts',
                    // Keep Start's route transforms, without rewriting the web router's types.
                    generatedRouteTree:
                      'node_modules/.tmp/docs-service/routeTree.gen.ts',
                  },
                }
              : {}),
            pages: prerenderPages,
            prerender: {
              // Static deployments prerender only the paths listed above.
              // Discovery would add every fixed-path route with a component,
              // such as /en/search, to builds that do not publish it.
              autoStaticPathsDiscovery: !isStaticDeployment,
              // The stream renderer waits for all Suspense content for crawlers.
              headers: { 'User-Agent': 'DocsPortal Prerender' },
              // Recover transient preview-server disconnects without skipping pages.
              retryCount: 2,
              retryDelay: 500,
              failOnError: true,
              crawlLinks: false,
              enabled: !isServiceDeployment,
              filter: shouldPrerenderPage,
            },
            ...(isStaticDeployment
              ? {
                  spa: {
                    enabled: true,
                    prerender: {
                      crawlLinks: false,
                      outputPath: '/index.html',
                    },
                  },
                }
              : {}),
          }),
          react(),
          // please see https://tanstack.com/start/latest/docs/framework/react/guide/hosting#nitro for guides on hosting
          ...(isStaticDeployment
            ? []
            : [
                nitro({
                  preset: isServiceDeployment ? 'node-server' : 'vercel',
                  ...(isServiceDeployment ? { noPublicDir: true } : {}),
                }),
              ]),
        ]),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    dedupe: ['react', 'react-dom'],
    tsconfigPaths: true,
  },
});
