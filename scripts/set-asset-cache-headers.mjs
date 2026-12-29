import { readFile, writeFile } from 'node:fs/promises';

// Vercel appends compiled redirects after vercel.json routes. Start the hit
// phase only in the final build output so those redirects stay unconditional.
const path = '.vercel/output/config.json';
const config = JSON.parse(await readFile(path, 'utf8'));
const { routes } = config;
if (config.version !== 3 || !Array.isArray(routes)) {
  throw new Error('Expected Vercel Build Output API v3 routes');
}
if (routes.some((route) => route.handle === 'hit')) {
  throw new Error(
    'Review existing hit rules before adding asset cache headers',
  );
}

// A removed chunk still looks fingerprinted. Only set headers on file hits.
const errorIndex = routes.findIndex((route) => route.handle === 'error');
routes.splice(
  errorIndex < 0 ? routes.length : errorIndex,
  0,
  { handle: 'hit' },
  {
    src: '^/assets/[A-Za-z0-9_.-]+-[A-Za-z0-9_-]{8}\\.(?:js|css)$',
    methods: ['GET', 'HEAD'],
    headers: {
      'Cache-Control': 'public, max-age=60, s-maxage=3600, must-revalidate',
      'Vercel-CDN-Cache-Control': 'public, max-age=3600',
    },
    continue: true,
  },
);
await writeFile(path, `${JSON.stringify(config, null, 2)}\n`);
