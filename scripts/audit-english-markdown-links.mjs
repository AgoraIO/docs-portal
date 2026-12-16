// Run after docs:static-payload. HTML paths outside the manifest can be
// redirects, so report them separately for verification on the published site.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

const root = process.argv[2] ?? 'public';
const read = (file) => readFileSync(join(root, file), 'utf8');
const routes = JSON.parse(read('__static/docs-routes.json')).filter((route) =>
  route.markdownPath.startsWith('/en/'),
);
const expected = new Set([
  '/en.md',
  ...routes.map((route) => decodeURI(route.markdownPath)),
]);
const files = new Set(
  globSync(['en.md', 'en/**/*.md'], { cwd: root }).map((file) => `/${file}`),
);
const missing = [...expected].filter((file) => !files.has(file));
const html = new Set([
  ...routes.map((route) => decodeURI(route.url)),
  ...JSON.parse(read('__static/docs-prerender-paths.json')).map(decodeURI),
]);

const parser = unified().use(remarkParse).use(remarkGfm);
const failed = [];
const missingMarkdown = new Map();
const unlistedHtml = new Map();
let links = 0;
let internal = 0;
let markdown = 0;
for (const file of files) {
  try {
    const tree = parser.parse(read(file));
    const definitions = new Map();
    visit(tree, 'definition', (node) => {
      definitions.set(node.identifier, node.url);
    });
    visit(tree, (node) => {
      const href =
        node.type === 'link'
          ? node.url
          : node.type === 'linkReference'
            ? definitions.get(node.identifier)
            : undefined;
      if (href === undefined) return;
      links++;
      if (href.startsWith('#')) return;
      const url = new URL(href, `https://docs.agora.io${file}`);
      if (url.origin !== 'https://docs.agora.io') return;
      const path = decodeURI(url.pathname).replace(/\/$/, '') || '/';
      const isMarkdown = /\.mdx?$/i.test(path);
      if (!isMarkdown && !html.has(path) && /\.[^/]+$/.test(path)) return;
      internal++;
      if (isMarkdown) markdown++;
      if ((isMarkdown ? files : html).has(path)) return;
      const findings = isMarkdown ? missingMarkdown : unlistedHtml;
      const occurrences = findings.get(path) ?? [];
      occurrences.push({ file, href });
      findings.set(path, occurrences);
    });
  } catch (error) {
    failed.push({ file, error: error.message });
  }
}

console.log(
  JSON.stringify(
    {
      expected: expected.size,
      scanned: files.size,
      missing,
      failed,
      links,
      internal,
      markdown,
      missingMarkdown: Object.fromEntries(missingMarkdown),
      unlistedHtml: Object.fromEntries(unlistedHtml),
    },
    null,
    2,
  ),
);
if (!routes.length || missing.length || failed.length || missingMarkdown.size)
  process.exitCode = 1;
