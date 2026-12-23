import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vite';
import portal from '../../vite.config.ts';

const base = process.env.DOCS_BASE_PATH;
const root = fileURLToPath(new URL('../../src/', import.meta.url));
const runtime = fileURLToPath(new URL('./jsx-runtime.mjs', import.meta.url));

// Restrict the adapters to the portal. Dependencies, window.fetch and normal
// builds continue to use the original runtime.
export default mergeConfig(portal, {
  base,
  plugins: [
    {
      name: 'pages-project-path',
      enforce: 'pre',
      resolveId(source, importer) {
        if (source === 'react/jsx-runtime' && importer?.startsWith(root)) {
          return runtime;
        }
      },
      transform(code, id) {
        if (!id.startsWith(root)) {
          return;
        }
        if (id.endsWith('/routes/__root.tsx')) {
          return code.replaceAll(
            /href: '\/(?=favicon|shengwang-favicon)/g,
            `href: '${base}`,
          );
        }
        // Search assigns the final link again at click time, after rendering.
        if (id.endsWith('/analytics/measurement.ts')) {
          return (
            "import { publicPath } from '/.github/pages/path.mjs';\n" +
            code.replace(/selectBrowserResult\([^)]+\)/, 'publicPath($&)')
          );
        }
        if (/\bfetch\(/.test(code) && !id.includes('.server.')) {
          if (id.includes('/docs-copy-menu')) {
            code = code.replace(
              ': window.location.origin;',
              ': window.location.origin + import.meta.env.BASE_URL.slice(0, -1);',
            );
          }
          return `import { pagesFetch as fetch } from '/.github/pages/fetch.mjs';\n${code}`;
        }
      },
    },
  ],
});
