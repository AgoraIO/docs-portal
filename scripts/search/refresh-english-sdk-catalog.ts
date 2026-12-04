// Derive exact English SDK destinations from the published reference templates.
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { load } from 'cheerio';

import { windowsEngineMethods } from './english-windows-methods';

const origin = 'https://api-ref.agora.io';
const root = '/en/video-sdk/';
const destination = new URL(
  '../../src/lib/search/english-sdk-catalog.json',
  import.meta.url,
);
const cache = process.env.ENGLISH_SDK_SOURCE_DIRECTORY;
async function source(path: string) {
  if (cache) return readFile(cache + path, 'utf8');
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(origin + path, {
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error(`${response.status} ${path}`);
      return await response.text();
    } catch (error) {
      if (attempt >= 3) throw error;
      await delay(1000 * attempt);
    }
  }
}
const sitemap = load(await source('/en/sitemaps/sitemap-video-sdk.xml'), {
  xmlMode: true,
});
const paths = sitemap('loc')
  .map((_, node) => {
    const url = new URL(sitemap(node).text());
    return url.origin === origin && url.pathname.startsWith(root)
      ? url.pathname
      : null;
  })
  .get()
  .filter(
    (path) =>
      /\/API\/enum_[\w-]+\.html$/.test(path) ||
      /\/(?:cpp|android)\/4\.x\/API\/class_irtcengine\.html$/.test(path),
  );
const classes: string[] = [];
for (const product of ['video-sdk', 'voice-sdk']) {
  const appleIndex = '/en/' + product + '/ios/3.x/index.html';
  const apple = load(await source(appleIndex));
  const links = apple('a[href]')
    .map((_, link) => apple(link).attr('href'))
    .get()
    .filter((href) => /^Classes\/[\w-]+\.html$/.test(href));
  if (!links.length)
    throw new Error('Missing AppleDoc classes in ' + appleIndex);
  classes.push(
    ...links.map((href) => new URL(href, origin + appleIndex).pathname),
  );
}
if (!classes.length || !paths.length)
  throw new Error('Missing English SDK publication inventory');
const inventory = [...new Set([...paths, ...classes])].sort();
async function readPage(path: string) {
  const $ = load(await source(path));
  const relative = path.slice('/en/'.length);
  if (path.includes('/Classes/')) {
    const members = $('a[name^="//api/name/"]')
      .map((_, a) => $(a).attr('name')?.slice('//api/name/'.length))
      .get();
    return {
      path: relative,
      title: relative.slice(relative.lastIndexOf('/') + 1, -'.html'.length),
      members: [...new Set(members)],
    };
  }
  const title = $('article h1').first().text().trim();
  if (!title) throw new Error('Missing SDK title at ' + path);
  if (path.includes('/API/enum_')) {
    const members = $('article dl dt')
      .map((_, el) => {
        const name = $(el).text().trim();
        const anchor =
          $(el).attr('id') || $(el).find('[id]').first().attr('id');
        return /^[A-Za-z_]\w*$/.test(name)
          ? name + (anchor ? '#' + anchor : '')
          : null;
      })
      .get();
    if (!members.length) throw new Error('Missing SDK enum values at ' + path);
    return { path: relative, title, members: [...new Set(members)] };
  }
  const members = $('article h2.topictitle2 a[href*="#"]')
    .map((_, el) => {
      const name = $(el).text().trim();
      const anchor = $(el).attr('href')?.split('#')[1];
      return anchor && /^[\w]+(?: \[\d+\/\d+\])?$/.test(name)
        ? name + '#' + anchor
        : null;
    })
    .get();
  if (!members.length) throw new Error('Missing SDK methods at ' + path);
  const windows = path.includes('/cpp/')
    ? members.flatMap((entry) => {
        const method = /^(\w+)(?: \[\d+\/(\d+)\])?#/.exec(entry);
        return method &&
          windowsMethods.get(method[1]) === Number(method[2] ?? 1)
          ? [method[1]]
          : [];
      })
    : [];
  return {
    path: relative,
    title,
    members: [...new Set(members)],
    ...(windows.length ? { windows: [...new Set(windows)] } : {}),
  };
}
const windowsMethods = await windowsEngineMethods(cache);
const pages = [];
for (let i = 0; i < inventory.length; i += 8) {
  pages.push(...(await Promise.all(inventory.slice(i, i + 8).map(readPage))));
}
const data =
  '[\n' +
  pages.map((page) => '  ' + JSON.stringify(page)).join(',\n') +
  '\n]\n';
if (process.argv.includes('--check')) {
  if ((await readFile(destination, 'utf8')) !== data)
    throw new Error(
      'Published SDK definitions changed. Refresh the English SDK catalog and review the diff.',
    );
} else await writeFile(destination, data);
console.log(
  `Verified ${pages.length} English SDK pages and ${pages.reduce((sum, page) => sum + page.members.length, 0)} member entries.`,
);
