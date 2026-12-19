import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { loadEnv } from 'vite';

/** Automatic preparation follows Vite's mode/env precedence; explicit maintenance remains CN-only. */
export async function prepareApiCorrespondence({
  mode = 'production',
  cwd = process.cwd(),
  generate = () => import('./generate-api-correspondence.mjs'),
} = {}) {
  const region =
    loadEnv(mode, cwd, 'VITE_DOCS_REGION').VITE_DOCS_REGION || 'global';
  if (region !== 'cn' && region !== 'global') {
    throw new Error(
      `Unsupported VITE_DOCS_REGION "${region}". Expected "global" or "cn".`,
    );
  }
  if (region === 'global') {
    console.log('[api-correspondence] Skipping Chinese generation for global.');
    return;
  }
  await generate();
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const { values } = parseArgs({
    options: { mode: { type: 'string', default: 'production' } },
  });
  await prepareApiCorrespondence({ mode: values.mode });
}
