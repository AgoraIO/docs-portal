import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mdx from 'fumadocs-mdx/vite';
import { build } from 'vite';

// Like the static payload job, execute collection/source code in an isolated
// SSR bundle. No source filesystem access is introduced in deployment handlers.
const repo = process.cwd();
const temp = path.join(repo, 'node_modules/.tmp/api-correspondence');
await fs.mkdir(temp, { recursive: true });
const configEntry = path.join(temp, 'config-entry.mjs');
const workerEntry = path.join(temp, 'worker-entry.mjs');
await fs.writeFile(
  configEntry,
  `export * from ${JSON.stringify(path.join(repo, 'source.config.ts'))};\n`,
);
await fs.writeFile(
  workerEntry,
  `import { generateApiCorrespondence } from ${JSON.stringify(path.join(repo, 'scripts/generate-api-correspondence.worker.mjs'))};\nawait generateApiCorrespondence({ check: ${process.argv.includes('--check')} });\n`,
);
const shared = {
  configFile: false,
  root: repo,
  publicDir: false,
  logLevel: 'warn',
  define: {
    'process.env.FUMADOCS_STATIC_PAYLOAD_DYNAMIC': JSON.stringify('true'),
    'process.env.DOCS_DEV_SCOPE': JSON.stringify(''),
    'process.env.VITE_DOCS_REGION': JSON.stringify('cn'),
    'import.meta.env.VITE_DOCS_REGION': JSON.stringify('cn'),
  },
  resolve: {
    alias: {
      '@': path.join(repo, 'src'),
      'collections/server': path.join(repo, '.source/dynamic.ts'),
      'collections/browser': path.join(repo, '.source/browser.ts'),
    },
    dedupe: ['react', 'react-dom'],
    tsconfigPaths: true,
  },
};
await build({
  ...shared,
  build: {
    ssr: true,
    target: 'node22',
    outDir: path.join(temp, 'config'),
    emptyOutDir: true,
    lib: { entry: configEntry, formats: ['es'], fileName: () => 'config.mjs' },
    rollupOptions: { external: [/^node:/] },
  },
});
const configFiles = (await fs.readdir(path.join(temp, 'config'))).filter((f) =>
  /\.(mjs|js)$/.test(f),
);
if (configFiles.length !== 1)
  throw new Error('Ambiguous bundled API correspondence config');
const config = await import(
  pathToFileURL(path.join(temp, 'config', configFiles[0])).href
);
await build({
  ...shared,
  plugins: [mdx(config, { updateViteConfig: false })],
  build: {
    ssr: true,
    target: 'node22',
    outDir: path.join(temp, 'worker'),
    emptyOutDir: true,
    lib: {
      entry: workerEntry,
      formats: ['es'],
      fileName: () => 'generate.mjs',
    },
    rollupOptions: { external: [/^node:/] },
  },
});
await import(pathToFileURL(path.join(temp, 'worker', 'worker-entry.js')).href);
