// Source adapters for the structured DITA and AppleDoc English publications.
// Other reference templates remain available through the remote SDK index.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { load } from 'cheerio';
import {
  type CatalogMember,
  type CatalogPage,
  SDK_CATALOG_BUCKETS,
  sdkCatalogHash,
  sdkCatalogKey,
} from '../../src/lib/search/english-sdk-catalog-key';
import {
  checkPublishedSdkSample,
  publishedSdkExpectations,
} from './check-english-sdk-sample';
import { windowsNativeTypes } from './english-windows-declarations';

const origin = 'https://api-ref.agora.io';
const cache = process.env.ENGLISH_SDK_SOURCE_DIRECTORY;
const sdkSource = new URL('../../src/lib/search/', import.meta.url);
const check = process.argv.includes('--check');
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
async function sitemapUrls(path: string) {
  const $ = load(await source(path), { xmlMode: true });
  return $('loc')
    .map((_, node) => new URL($(node).text()))
    .get()
    .filter((url) => url.origin === origin && url.pathname.startsWith('/en/'))
    .map((url) => url.pathname);
}
const inventory = new Set<string>();
for (const sitemap of await sitemapUrls('/en/sitemap.xml')) {
  for (const path of await sitemapUrls(sitemap)) {
    if (/\/(?:API\/(?:class|enum)_[\w-]+|Classes\/[\w-]+)\.html$/u.test(path))
      inventory.add(path);
  }
}
if (!inventory.size)
  throw new Error('Missing structured English reference publications');
// The public sitemap indexes current versions. Retain the published AppleDoc
// archives also targeted by the English SDK search index.
for (const product of ['video-sdk', 'voice-sdk']) {
  const index = '/en/' + product + '/ios/3.x/index.html';
  const $ = load(await source(index));
  const links = $('a[href]')
    .map((_, a) => $(a).attr('href'))
    .get()
    .filter((href) => /^Classes\/[\w-]+\.html$/u.test(href));
  if (!links.length) throw new Error('Missing AppleDoc classes in ' + index);
  for (const link of links)
    inventory.add(new URL(link, origin + index).pathname);
}
const windows = await windowsNativeTypes(cache);
const expectations: ReturnType<typeof publishedSdkExpectations> = [];
async function readPage(path: string): Promise<CatalogPage> {
  const $ = load(await source(path));
  if (check) expectations.push(...publishedSdkExpectations(path, $));
  if (path.includes('/Classes/')) {
    const title = path.slice(path.lastIndexOf('/') + 1, -'.html'.length);
    const members: CatalogMember[] = [['class', title, '']];
    for (const a of $('a[name^="//api/name/"]').toArray()) {
      const anchor = $(a).attr('name');
      if (!anchor) continue;
      const name = anchor.slice('//api/name/'.length);
      if (!/^[A-Za-z_]\w*(?:(?::[A-Za-z_]\w*)*:)?$/u.test(name)) continue;
      // AppleDoc places a named anchor immediately before the declaration.
      const kind =
        name.includes(':') ||
        $(a)
          .parent()
          .find('.method-declaration')
          .first()
          .text()
          .trim()
          .match(/^[+-]/)
          ? 'method'
          : 'field';
      members.push([kind, name, anchor]);
    }
    return { path: path.slice('/en/'.length), title, members };
  }
  const article = $('article').first();
  const title = article.find('h1').first().text().trim();
  if (!title) throw new Error('Missing SDK type title at ' + path);
  const isEnum = path.includes('/API/enum_');
  const native = path.startsWith('/en/video-sdk/cpp/')
    ? windows.get(title)
    : undefined;
  function declared(
    kind: CatalogMember[0],
    name: string,
    anchor: string,
    nativeWindows?: boolean,
  ): CatalogMember {
    return nativeWindows ? [kind, name, anchor, true] : [kind, name, anchor];
  }
  const members: CatalogMember[] = [];
  if (/^[A-Za-z_]\w*$/u.test(title))
    members.push(
      declared(isEnum ? 'enum' : 'class', title, '', Boolean(native)),
    );
  // Nested method topics have their own parameters and return values. Only
  // this type's own published parameter list declares its fields/enum values.
  const parameters = article
    .find('section[id$="__parameters"]')
    .filter((_, e) => $(e).closest('article').get(0) === article.get(0));
  const articleText = article.text();
  for (const el of parameters.find('dl.parml > dt').toArray()) {
    const name = $(el).text().trim();
    if (!/^[A-Za-z_]\w*$/u.test(name)) continue;
    // A prototype can mention this field before its definition. In that case
    // a text directive needs the adjacent published description as context.
    const repeated =
      articleText.indexOf(name) !== articleText.lastIndexOf(name);
    const suffix = repeated
      ? $(el).next('dd').text().trim().split(/\s+/u).slice(0, 5).join(' ')
      : '';
    const directive =
      ':~:text=' +
      encodeURIComponent(name) +
      (suffix ? ',-' + encodeURIComponent(suffix).replace(/-/g, '%2D') : '');
    const anchor =
      $(el).attr('id') || $(el).find('[id]').first().attr('id') || directive;
    members.push(
      declared(
        isEnum ? 'enum-value' : 'field',
        name,
        anchor,
        native?.values.has(name),
      ),
    );
  }
  if (isEnum && !members.some(([kind]) => kind === 'enum-value'))
    throw new Error('Missing SDK enumerators at ' + path);
  // The nested article is the actual published declaration. Its heading's
  // navigation link can point at an inherited or unrelated reference page.
  for (const heading of article.find('article[id] h2.topictitle2').toArray()) {
    const label = $(heading).text().trim();
    const method = /^(\w+)(?: \[\d+\/(\d+)\])?$/u.exec(label);
    const fragment = $(heading).closest('article').attr('id');
    if (method && fragment)
      members.push(
        declared(
          'method',
          label,
          fragment,
          native?.methods.get(method[1]) === Number(method[2] ?? 1),
        ),
      );
  }
  return { path: path.slice('/en/'.length), title, members };
}

const pages = [...inventory].sort();
const buckets = Array.from(
  { length: SDK_CATALOG_BUCKETS },
  () => new Map<string, CatalogPage>(),
);
const keys = new Set<number>();
let count = 0;
const declarations: CatalogPage[] = [];
for (let i = 0; i < pages.length; i += 8)
  declarations.push(
    ...(await Promise.all(pages.slice(i, i + 8).map(readPage))),
  );
// Bindings reuse DITA source topic IDs across platforms. This provides the
// language-specific type names for lookups without maintaining a name list.
const topicTitles = new Map<string, Set<string>>();
function topic(page: CatalogPage) {
  const [product] = page.path.split('/');
  return page.path.includes('/API/')
    ? product + '/' + page.path.split('/').at(-1)
    : page.path;
}
for (const page of declarations) {
  const key = topic(page);
  const titles = topicTitles.get(key) ?? new Set<string>();
  if (/^[A-Za-z_]\w*$/u.test(page.title)) titles.add(page.title);
  topicTitles.set(key, titles);
}
for (const page of declarations) {
  const aliases = [...(topicTitles.get(topic(page)) ?? [])].filter(
    (name) => name !== page.title,
  );
  if (aliases.length) page.aliases = aliases;
  const seen = new Set<string>();
  for (const member of page.members) {
    const identity = JSON.stringify(member);
    if (seen.has(identity)) continue;
    seen.add(identity);
    const key = sdkCatalogKey(member[1].replace(/ \[\d+\/\d+\]$/u, ''));
    const spellings =
      member[0] === 'class' || member[0] === 'enum'
        ? [key, ...aliases.map(sdkCatalogKey)]
        : [key];
    const destinations = new Set<number>();
    for (const spelling of spellings) {
      const hash = sdkCatalogHash(spelling);
      keys.add(hash);
      destinations.add(hash % buckets.length);
    }
    for (const id of destinations) {
      const bucket = buckets[id];
      let group = bucket.get(page.path);
      if (!group) {
        group = { ...page, members: [] };
        bucket.set(page.path, group);
      }
      group.members.push(member);
    }
    count++;
  }
}
async function output(path: string, data: string) {
  const url = new URL(path, sdkSource);
  if (check) {
    if ((await readFile(url, 'utf8')) !== data)
      throw new Error(
        'English SDK publication changed: ' +
          path +
          '. Regenerate the catalog and review the diff.',
      );
  } else await writeFile(url, data);
}
if (!check)
  await mkdir(new URL('english-sdk-catalog/', sdkSource), { recursive: true });
await output(
  'english-sdk-catalog.json',
  JSON.stringify([...keys].sort((a, b) => a - b)) + '\n',
);
for (const [id, bucket] of buckets.entries()) {
  const rows = [...bucket.values()].map((p) => '  ' + JSON.stringify(p));
  await output(
    'english-sdk-catalog/' + id + '.json',
    '[\n' + rows.join(',\n') + '\n]\n',
  );
}
if (check) await checkPublishedSdkSample(expectations);
console.log(
  `Verified ${pages.length} reference pages, ${count} declarations and ${keys.size} lookup keys.`,
);
