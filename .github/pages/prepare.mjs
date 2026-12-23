import {
  globSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

process.chdir('dist/client');
const locale = process.env.DOCS_DEV_SCOPE;
const routes = JSON.parse(
  readFileSync('__static/docs-prerender-paths.json', 'utf8'),
);
const shell = readFileSync('index.html', 'utf8').replace(
  '<head>',
  '<head><meta name="referrer" content="no-referrer">',
);

// Pages has no server rewrites. Serve the same SPA entry on refresh, including
// both the internal /zh-CN/... paths and their public, prefix-free URLs.
function entry(path) {
  // Keep Unicode filenames intact. Pages decodes the request path.
  const dir = `.${resolve('/', path)}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, shell);
}
for (const path of [...routes, `/${locale}`, `/${locale}/search`]) {
  entry(path);
  if (locale === 'zh-CN') {
    entry(path.slice('/zh-CN'.length) || '/');
  }
}
if (locale === 'zh-CN') {
  writeFileSync('404.html', shell);
}

// The generator validates machine-readable links before the project is mounted.
const site =
  locale === 'zh-CN' ? 'https://docs.shengwang.cn/' : 'https://docs.agora.io/';
for (const file of globSync([
  'llms*.txt',
  'llms/**/*.txt',
  'sitemap.xml',
  `${locale}/**/*.md`,
])) {
  const text = readFileSync(file, 'utf8');
  if (text.includes(site)) {
    writeFileSync(file, text.replaceAll(site, `${process.env.PAGES_URL}/`));
  }
}

// Keep both full sets of payloads within the Pages site size limit.
for (const file of globSync('__static/{docs,docs-search}/**/*.json')) {
  writeFileSync(`${file}.gz`, gzipSync(readFileSync(file)));
  unlinkSync(file);
}
console.log(locale, routes.length, 'published paths');
