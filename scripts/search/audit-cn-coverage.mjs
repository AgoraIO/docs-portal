import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { load } from 'cheerio';
import { CN_REST_SEARCH_PLATFORMS, findCnRestReferencePages, findLinkedSdkPages, readCnRestReferenceScope } from './linked-sdk-pages.mjs';
import { getCnSearchRoutePlatform } from '../../src/lib/search/cn-route-platform.mjs';
import { applyCnSearchGuidePlatforms, getCnSearchGuidePlatforms } from '../../src/lib/search/cn-guide-platforms.mjs';
import { isPublicCnSearchUrl, toCnPublicSearchUrl } from '../../src/lib/search/cn-search-urls.mjs';
import { getCnSearchPathProduct, isExcludedCnProduct } from '../../src/lib/search/cn-product-policy.mjs';

// 仅审计已构建的文件；不会构建、查询或写入 Meilisearch。
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    records: { type: 'string' },
    html: { type: 'string', default: 'dist/client' },
    out: { type: 'string', default: 'dist/search/cn-coverage-audit.json' },
    // Maintained meta.json source of the same build. Tests point it at fixtures.
    content: { type: 'string' },
  },
});
if (positionals.length > 1 || (values.records && positionals.length)) {
  throw new Error('Use one positional records path or --records=path');
}
const recordsPath = path.resolve(values.records ?? positionals[0] ?? 'dist/search/cn-records-version-verified.json');
const htmlRoot = path.resolve(values.html);
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const before = await stat(recordsPath);
const bytes = await readFile(recordsPath);
const records = JSON.parse(bytes.toString('utf8'));
if (!Array.isArray(records) || records.some(r => r.locale !== 'zh-CN' || !isPublicCnSearchUrl(r.url) || (r.canonicalUrl !== undefined && !isPublicCnSearchUrl(r.canonicalUrl)))) {
  throw new Error('Expected an array of CN records');
}
// Public addresses and physical build paths can differ during the migration.
const routes = (await json(path.join(htmlRoot, '__static/docs-routes.json')))
  .filter(r => isPublicCnSearchUrl(r.url))
  .map(r => ({ ...r, buildUrl: r.url, url: toCnPublicSearchUrl(r.url), canonicalPath: toCnPublicSearchUrl(r.canonicalPath) }));
const routesByUrl = new Map(routes.map(r => [r.url, r]));
const navigation = await json(path.join(htmlRoot, '__static/docs-search/zh-CN.json'));
const navigationUrls = new Set(navigation.map(p => toCnPublicSearchUrl(p.url)));
const canonicalUrls = new Set(routes.map(route => route.canonicalPath));
// Navigation can target the shared page or an existing rendered platform route.
// Do not infer publication of hidden sibling routes from a concrete entry.
const navigationWithoutRoutes = [...navigationUrls].filter(url => !canonicalUrls.has(url) && !routesByUrl.has(url));
// Version metadata comes from the maintained SDK publication, independently of link discovery.
const isEligible = route => navigationUrls.has(route.url) || navigationUrls.has(route.canonicalPath) || Boolean(route.searchableSdkPage && route.version);
// These maintained components render directories of links. Exempt a directory
// only when its source consists entirely of the component and its frontmatter.
// Adding guide text to the same page makes coverage mandatory on the next build.
const catalogOnly = /^<(?:ApiReferenceCards|FaqLanding|FaqCategory|SdksCatalog)\b[^<>]*\/\s*>$/;
const nonTextPages = new Set(navigation.filter(({ content }) =>
  typeof content === 'string' && catalogOnly.test(content.replace(/^---\r?\n[\s\S]*?\r?\n---(?=\s|$)/, '').trim())
).map(({ url }) => toCnPublicSearchUrl(url)));
const sitemap = load(await readFile(path.join(htmlRoot, 'sitemap.xml'), 'utf8'), { xmlMode: true });
const published = new Set(sitemap('loc').map((_, e) => toCnPublicSearchUrl(new URL(sitemap(e).text()).pathname)).get());
// Handwritten REST references published by their maintained REST platform, outside the guide tree.
const restReferencePages = findCnRestReferencePages(routes.filter(route => published.has(route.url)),
  readCnRestReferenceScope(values.content && path.resolve(values.content)));
for (const url of restReferencePages) navigationUrls.add(url);
const linkedSdkPages = await findLinkedSdkPages(htmlRoot,
  routes.filter(route => published.has(route.url)).map(route => ({...route, url: route.buildUrl})),
  navigationUrls);
for (const url of linkedSdkPages) navigationUrls.add(url);
const variantCanonical = new Set(routes.filter(r => r.platform).map(r => r.canonicalPath));
const pages = new Map();
for (const record of records) {
  const url = toCnPublicSearchUrl(record.url).split(/[?#]/)[0];
  if (!pages.has(url)) pages.set(url, []);
  pages.get(url).push(record);
}
// Some published generated declarations have an empty body. Inspect it again
// every build so adding searchable content removes the exemption automatically.
for (const route of routes) {
  if (!route.searchableSdkPage || !route.version || !published.has(route.url) || pages.has(route.url)) continue;
  const $ = load(await readFile(path.join(htmlRoot, route.buildUrl, 'index.html'), 'utf8'));
  const body = $('[data-static-docs-body]');
  if (body.length && !body.text().trim() && !body.find('pre,code,table,img,a[href],audio,video').length)
    nonTextPages.add(route.url);
}
const exclusions = { notPublished: [], notNavigation: [], canonicalReplacedByVariants: [], excludedProducts: [], eligibleWithoutRecords: [] };
for (const route of routes) {
  if (pages.has(route.url)) continue;
  const category = !published.has(route.url) ? 'notPublished'
    : !isEligible(route) ? 'notNavigation'
    : !route.platform && variantCanonical.has(route.canonicalPath) ? 'canonicalReplacedByVariants'
    : isExcludedCnProduct(getCnSearchPathProduct(route.canonicalPath)) ? 'excludedProducts'
    : 'eligibleWithoutRecords';
  exclusions[category].push(route.url);
}
// Report reachable public pages outside the guide navigation policy separately.
const outsideNavigation = new Set(exclusions.notNavigation);
const linkedOutsideSearch = new Map();
const findings = {
  missingHtml: [], unknownRoutes: [], invalidIndexedAnchors: [], brokenTocTargets: [],
  genuineMissingToc: [], otherPlatformToc: [], platformMetadataMismatch: [],
  wrongPanelAnchors: [], duplicateIdsAcrossPanels: [], routeVersionMismatch: [],
  excludedProductRecords: [], nonSearchableRecords: [], missingSdkMembers: [],
  restPlatformMismatch: [], missingRestFields: [],
};
let fragments = 0;
let restFieldAnchors = 0;
let tocAnchors = 0;
let checkedPages = 0;
for (const [url, rows] of pages) {
  const route = routesByUrl.get(url);
  if (!route) { findings.unknownRoutes.push(url); continue; }
  const pathname = path.resolve(htmlRoot, `.${route.buildUrl}`, 'index.html');
  if (!pathname.startsWith(`${htmlRoot}${path.sep}`)) throw new Error('Unsafe HTML path');
  let html;
  try { html = await readFile(pathname, 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; findings.missingHtml.push(url); continue; }
  checkedPages++;
  const $ = load(html);
  const destinations = new Set();
  for (const anchor of $('[data-static-docs-body] a[href]').toArray()) {
    if ($(anchor).closest('[hidden], [aria-hidden="true"]').length) continue;
    const href = $(anchor).attr('href');
    const target = href && URL.parse(href, 'https://docs.shengwang.cn' + url);
    if (!target || target.origin !== 'https://docs.shengwang.cn') continue;
    const dest = toCnPublicSearchUrl(target.pathname).replace(/\/$/, '');
    if (outsideNavigation.has(dest) && !isExcludedCnProduct(getCnSearchPathProduct(dest))) destinations.add(dest);
  }
  for (const dest of destinations) {
    const previous = linkedOutsideSearch.get(dest) ?? { url: dest, sources: [] };
    previous.sources.push(url);
    linkedOutsideSearch.set(dest, previous);
  }
  const ids = new Map();
  $('[id]').each((_, element) => {
    const id = $(element).attr('id');
    if (!ids.has(id)) ids.set(id, []);
    ids.get(id).push(element);
  });
  const scopesFor = id => [...new Set(ids.get(id).map(e => $(e).closest('[data-platform-panel]').attr('data-platform-panel') ?? 'outside-panel'))];
  const expectedPlatforms = new Map();
  if (route.platform) {
    let markdown = '';
    if (route.platform === 'windows' && /^\/realtime-media\/rtc(?:\/|$)/.test(route.canonicalPath)) {
      const markdownPath = path.resolve(htmlRoot, `.${route.markdownPath ?? `${route.buildUrl}.md`}`);
      if (!markdownPath.startsWith(`${htmlRoot}${path.sep}`)) throw new Error('Unsafe Markdown path');
      try { markdown = await readFile(markdownPath, 'utf8'); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    // Recompute applicability from this build's content, not from claimed tags.
    // The publication identity remains mandatory, including on dual-tag guides.
    const basePlatforms = getCnSearchGuidePlatforms(route.canonicalPath, route.platform, markdown);
    for (const expected of applyCnSearchGuidePlatforms(rows.map(record => ({
      ...record, canonicalUrl: route.canonicalPath, platform: basePlatforms,
    })), $)) expectedPlatforms.set(expected.url, expected.platform ?? []);
  }
  const indexed = new Set();
  if (rows.some(record => record.docType === 'openapi')) {
    const fields = rows.flatMap(record => record.openApiFields ?? []);
    const paths = new Set(fields.map(field => field.path));
    const panel = '[data-openapi-operation-panel="documentation"]';
    for (const { anchor } of fields) {
      restFieldAnchors++;
      const targets = ids.get(anchor) ?? [];
      if (targets.length !== 1 || !$(targets[0]).closest(panel).length)
        findings.invalidIndexedAnchors.push(`${url}#${anchor}`);
    }
    // An independently rendered, unambiguous field permalink must survive export.
    for (const node of $(panel).find('[data-openapi-schema-path]').toArray()) {
      const field = $(node).attr('data-openapi-schema-path');
      const targets = ids.get(field) ?? [];
      if (targets.length !== 1 || $(node).closest('[role="tabpanel"][hidden],[data-state="inactive"]').length) continue;
      if ($(targets[0]).closest('[data-openapi-schema-path]')[0] === node && !paths.has(field))
        findings.missingRestFields.push({ url, field });
    }
  }
  for (const record of rows) {
    // Retained SDK history may have valid routes/HTML while the same build's
    // publication policy deliberately omits it from the searchable snapshot.
    if (!isEligible(route)) {
      findings.nonSearchableRecords.push(toCnPublicSearchUrl(record.url));
    }
    const products = record.products ?? (record.product ? [record.product] : []);
    if (isExcludedCnProduct(getCnSearchPathProduct(record.url)) ||
      (products.length > 0 && products.every(isExcludedCnProduct))) {
      findings.excludedProductRecords.push(record.url);
    }
    if (route.platform) {
      const expected = expectedPlatforms.get(record.url) ?? [getCnSearchRoutePlatform(route.canonicalPath, route.platform)];
      if (!Array.isArray(record.platform) || record.platform.length !== expected.length ||
        new Set(record.platform).size !== expected.length || expected.some(platform => !record.platform.includes(platform))) {
        findings.platformMetadataMismatch.push({ url: record.url, expected: expected.length === 1 ? expected[0] : expected, actual: record.platform });
      }
    }
    if (route.version && record.version !== route.version) findings.routeVersionMismatch.push(record.url);
    // The REST filter finds these records only through a REST platform facet.
    if (restReferencePages.has(url) && !record.platform?.some(platform => CN_REST_SEARCH_PLATFORMS.includes(platform)))
      findings.restPlatformMismatch.push({ url: record.url, actual: record.platform ?? null });
    const fragment = record.url.includes('#') ? decodeURIComponent(record.url.split('#')[1]) : undefined;
    if (!fragment) continue;
    fragments++;
    indexed.add(fragment);
    if (!ids.has(fragment)) { findings.invalidIndexedAnchors.push(record.url); continue; }
    if (route.platform) {
      const scopes = scopesFor(fragment);
      if (scopes.every(p => p !== 'outside-panel' && p !== route.platform)) {
        findings.wrongPanelAnchors.push({ url: record.url, selected: route.platform, scopes });
      }
      if (scopes.includes(route.platform) && scopes.some(p => p !== 'outside-panel' && p !== route.platform)) {
        findings.duplicateIdsAcrossPanels.push(record.url);
      }
    }
  }
  // Check the rendered destination independently of the Markdown/record generator.
  if (url.startsWith('/api-reference/')) {
    const titlesByAnchor = new Map(rows.map(record => [record.url.split('#')[1], record.sectionTitle]));
    const checkedRows = new Set();
    for (const anchor of $('[data-static-docs-body] [data-parameter-item] a[id]').toArray()) {
      if ($(anchor).closest('[hidden][data-platform-panel]').length) continue;
      const item = $(anchor).closest('[data-parameter-item]');
      const parent = $(anchor).parent();
      if (!(parent.is('th[scope="row"], [data-parameter-main]') || parent.is(item))) continue;
      if (checkedRows.has(item[0])) continue;
      checkedRows.add(item[0]);
      const name = parent.find('code').first().text().trim().replace(/\?$/, '');
      const destinations = parent.children('a[id]').map((_, el) => $(el).attr('id')).get()
        .filter(id => ids.get(id)?.length === 1);
      if (name && destinations.length && !destinations.some(id => titlesByAnchor.get(id) === name)) {
        findings.missingSdkMembers.push({ url: `${url}#${destinations[0]}`, name });
      }
    }
  }
  // 与当前独立 TOC 渲染器一致；不把正文中的普通 fragment 链接当作 TOC。
  const toc = new Set();
  $('nav.flex.flex-col.border-l.border-border a[href^="#"]').each((_, e) => toc.add(decodeURIComponent($(e).attr('href').slice(1))));
  tocAnchors += toc.size;
  for (const fragment of toc) {
    const target = `${url}#${fragment}`;
    if (!ids.has(fragment)) { findings.brokenTocTargets.push(target); continue; }
    if (indexed.has(fragment)) continue;
    const scopes = scopesFor(fragment);
    const item = { url: target, selected: route.platform, scopes };
    // 未指定单平台时不将其他 panel 的标题认定为合理排除。
    const otherOnly = route.platform && scopes.every(p => p !== 'outside-panel' && p !== route.platform);
    findings[otherOnly ? 'otherPlatformToc' : 'genuineMissingToc'].push(item);
  }
}
const after = await stat(recordsPath);
if (before.mtimeMs !== after.mtimeMs || before.size !== after.size) throw new Error('Records changed during audit; rerun');
const report = {
  coverageExceptions: { knownNonTextPages: [...nonTextPages], navigationWithoutRoutes,
    unexpectedEligibleWithoutRecords: exclusions.eligibleWithoutRecords.filter(url => !nonTextPages.has(url)) },
  snapshot: { recordsPath, htmlRoot, bytes: before.size, mtime: before.mtime.toISOString(), sha256: createHash('sha256').update(bytes).digest('hex') },
  counts: {
    records: records.length, uniqueIds: new Set(records.map(r => r.id)).size, indexedPages: pages.size,
    docs: records.filter(r => r.docType === 'docs').length, openapi: records.filter(r => r.docType === 'openapi').length,
    cnRoutes: routes.length, publishedCnRoutes: routes.filter(r => published.has(r.url)).length,
    canonicalScopes: new Set([...pages.keys()].map(u => routesByUrl.get(u)?.canonicalPath).filter(Boolean)).size,
    platformVariantPages: routes.filter(r => r.platform && pages.has(r.url)).length,
    checkedPages, fragments, restFieldAnchors, tocAnchors, linkedSdkPages: linkedSdkPages.size,
    restReferencePages: restReferencePages.size,
    missingPlatformRecords: records.filter(r => !r.platform?.length).length,
    missingVersionRecords: records.filter(r => !r.version).length,
    exclusions: Object.fromEntries(Object.entries(exclusions).map(([k, v]) => [k, v.length])),
    findings: Object.fromEntries(Object.entries(findings).map(([k, v]) => [k, v.length])),
  },
  exclusions, findings,
  linkedOutsideSearch: [...linkedOutsideSearch.values()].sort((a, b) => a.url.localeCompare(b.url)),
  limitations: [
    'Navigation exclusions are contractual; reasons require content/meta review, not automatic defect classification.',
    'Missing metadata is not automatically an error. Version check uses published route.version, not source meta.json.',
    'Panel checks validate anchor ownership, not arbitrary prose leakage; duplicated IDs can still affect browser navigation.',
    'TOC selector is renderer-specific; revalidate it if TOC markup changes. No browser interaction or Meili audit.',
    'HTML/routes/navigation/sitemap must come from the same completed build. Record stability alone cannot establish their provenance.',
    'Local coverage checks physical build artifacts, not public routing. Run verify-cn-public-urls.mjs against the deployed frontend before index promotion.',
  ],
};
await mkdir(path.dirname(path.resolve(values.out)), { recursive: true });
await writeFile(values.out, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report.counts, null, 2));
console.log(`Coverage report: ${values.out}`);
// 搜索收录/锚点缺陷阻止验收；源页面 TOC 和跨 panel 重复 ID 另列待修。
if (report.counts.uniqueIds !== records.length || [
  'missingHtml', 'unknownRoutes', 'invalidIndexedAnchors', 'genuineMissingToc',
  'platformMetadataMismatch', 'wrongPanelAnchors', 'routeVersionMismatch',
  'excludedProductRecords', 'nonSearchableRecords', 'missingSdkMembers',
  'restPlatformMismatch', 'missingRestFields',
].some(key => findings[key].length) || navigationWithoutRoutes.length || report.coverageExceptions.unexpectedEligibleWithoutRecords.length) process.exitCode = 1;
