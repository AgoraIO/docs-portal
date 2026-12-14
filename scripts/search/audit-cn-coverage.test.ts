import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';

const temporaryDirectories: string[] = [];
afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

it('rejects retained SDK history in an index snapshot even when its HTML and anchors still exist', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cn-history-index-'));
  temporaryDirectories.push(root);
  const current = '/zh-CN/api-reference/rtc/android/channel';
  const history = '/zh-CN/api-reference/rtc/android/4.6.0/channel';
  const unlinked = '/zh-CN/api-reference/rtc/android/enum-unlinked';
  const catalog = '/zh-CN/reference/new-directory';
  const guide = '/zh-CN/reference/faq/account';
  await mkdir(path.join(root, '__static/docs-search'), { recursive: true });
  await writeFile(
    path.join(root, '__static/docs-routes.json'),
    JSON.stringify([
      { url: current, canonicalPath: current, version: '4.7.0' },
      {
        url: unlinked,
        canonicalPath: unlinked,
        version: '4.7.0',
        searchableSdkPage: true,
      },
      // Retained history stays readable but is not an active publication.
      { url: history, canonicalPath: history },
      { url: catalog, canonicalPath: catalog },
      { url: guide, canonicalPath: guide },
    ]),
  );
  await writeFile(
    path.join(root, '__static/docs-search/zh-CN.json'),
    JSON.stringify([
      { url: current },
      {
        url: catalog,
        content: '---\ntitle: 新目录\n---\n<FaqLanding locale="zh-CN" />\n',
      },
      {
        url: guide,
        content: '<FaqCategory category="account" />\n\n新增正文。',
      },
    ]),
  );
  for (const url of [current, history, unlinked, catalog, guide]) {
    await mkdir(path.join(root, url), { recursive: true });
    await writeFile(
      path.join(root, url, 'index.html'),
      '<article data-static-docs-body><h2 id="joinchannel">joinChannel</h2></article>',
    );
  }
  await writeFile(
    path.join(root, 'sitemap.xml'),
    `<urlset>${[current, history, unlinked, catalog, guide].map((url) => `<url><loc>https://docs.example${url}</loc></url>`).join('')}</urlset>`,
  );
  await writeFile(
    path.join(root, 'records.json'),
    JSON.stringify(
      [current, history].map((url, index) => ({
        id: String(index),
        url: `${url}#joinchannel`,
        canonicalUrl: url,
        locale: 'zh-CN',
        docType: 'docs',
        version: index === 0 ? '4.7.0' : '4.6.0',
      })),
    ),
  );
  const reportPath = path.join(root, 'report.json');
  const result = spawnSync(
    process.execPath,
    [
      'scripts/search/audit-cn-coverage.mjs',
      `--records=${path.join(root, 'records.json')}`,
      `--html=${root}`,
      `--out=${reportPath}`,
    ],
    { encoding: 'utf8' },
  );
  const report = JSON.parse(await readFile(reportPath, 'utf8'));
  expect(result.status, result.stderr).toBe(1);
  expect(report.findings.nonSearchableRecords).toEqual([
    `${history.replace('/zh-CN', '')}#joinchannel`,
  ]);
  expect(report.coverageExceptions.unexpectedEligibleWithoutRecords).toEqual([
    unlinked.replace('/zh-CN', ''),
    guide.replace('/zh-CN', ''),
  ]);
  expect(report.findings.missingHtml).toEqual([]);
  expect(report.findings.invalidIndexedAnchors).toEqual([]);
  expect(report.findings.routeVersionMismatch).toEqual([]);
});

it('accepts the published platform, OpenAPI and FAQ records from the same search snapshot', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cn-published-index-'));
  temporaryDirectories.push(root);
  const routes = [
    {
      url: '/zh-CN/realtime-media/rtc/build/token-authentication/ios',
      canonicalPath: '/zh-CN/realtime-media/rtc/build/token-authentication',
      platform: 'ios',
      version: '4.7.0',
      docType: 'docs',
    },
    {
      url: '/zh-CN/api-reference/api-ref/cloud-recording/start',
      canonicalPath: '/zh-CN/api-reference/api-ref/cloud-recording/start',
      docType: 'openapi',
    },
    {
      url: '/zh-CN/reference/faq/account/billing_basis',
      canonicalPath: '/zh-CN/reference/faq/account/billing_basis',
      docType: 'docs',
    },
  ];
  await mkdir(path.join(root, '__static/docs-search'), { recursive: true });
  await writeFile(
    path.join(root, '__static/docs-routes.json'),
    JSON.stringify(routes),
  );
  await writeFile(
    path.join(root, '__static/docs-search/zh-CN.json'),
    JSON.stringify(routes.map((route) => ({ url: route.canonicalPath }))),
  );
  for (const route of routes) {
    await mkdir(path.join(root, route.url), { recursive: true });
    await writeFile(
      path.join(root, route.url, 'index.html'),
      '<h2 id="details">说明</h2>',
    );
  }
  await writeFile(
    path.join(root, 'sitemap.xml'),
    `<urlset>${routes.map((route) => `<url><loc>https://docs.example${route.url}</loc></url>`).join('')}</urlset>`,
  );
  await writeFile(
    path.join(root, 'records.json'),
    JSON.stringify(
      routes.map((route, index) => ({
        id: String(index),
        url: `${route.url.replace('/zh-CN', '')}#details`,
        canonicalUrl: route.canonicalPath.replace('/zh-CN', ''),
        locale: 'zh-CN',
        docType: route.docType,
        platform: route.platform ? [route.platform] : undefined,
        version: route.version,
      })),
    ),
  );
  const reportPath = path.join(root, 'report.json');
  const result = spawnSync(
    process.execPath,
    [
      'scripts/search/audit-cn-coverage.mjs',
      `--records=${path.join(root, 'records.json')}`,
      `--html=${root}`,
      `--out=${reportPath}`,
    ],
    { encoding: 'utf8' },
  );
  expect(result.status, result.stderr).toBe(0);
  const report = JSON.parse(await readFile(reportPath, 'utf8'));
  expect(report.findings.nonSearchableRecords).toEqual([]);
  expect(report.counts.checkedPages).toBe(3);

  const endpoint = routes.find((route) => route.docType === 'openapi');
  if (!endpoint) throw new Error('Missing endpoint fixture');
  const field = 'options.retryLimit';
  await writeFile(
    path.join(root, endpoint.url, 'index.html'),
    `<h2 id="details">说明</h2><div data-openapi-operation-panel="documentation"><section data-openapi-schema-path="${field}"><span id="${field}"></span></section></div>`,
  );
  const recordsPath = path.join(root, 'records.json');
  const records = JSON.parse(await readFile(recordsPath, 'utf8'));
  records.find(
    (record: { docType: string }) => record.docType === 'openapi',
  ).openApiFields = [{ path: 'missing', anchor: 'broken-link' }];
  await writeFile(recordsPath, JSON.stringify(records));
  const invalid = spawnSync(process.execPath, [
    'scripts/search/audit-cn-coverage.mjs',
    `--records=${recordsPath}`,
    `--html=${root}`,
    `--out=${reportPath}`,
  ]);
  expect(invalid.status).toBe(1);
  const { findings } = JSON.parse(await readFile(reportPath, 'utf8'));
  const url = endpoint.url.replace('/zh-CN', '');
  expect(findings.invalidIndexedAnchors).toEqual([`${url}#broken-link`]);
  expect(findings.missingRestFields).toEqual([{ url, field }]);
});

it.each([
  ['/zh-CN', false],
  ['/zh-CN', true],
  ['', false],
  ['', true],
] as const)(
  'audits unprefixed results against %s build artifacts with concrete navigation=%s',
  async (prefix, concreteNavigation) => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cn-url-audit-'));
    temporaryDirectories.push(root);
    const publicPath = '/realtime-media/rtc/build/token-authentication/ios';
    const buildPath = `${prefix}${publicPath}`;
    const canonicalPath = `${prefix}/realtime-media/rtc/build/token-authentication`;
    await mkdir(path.join(root, '__static/docs-search'), { recursive: true });
    await mkdir(path.join(root, buildPath, 'index.html', '..'), {
      recursive: true,
    });
    await writeFile(
      path.join(root, buildPath, 'index.html'),
      '<h2 id="token">Token</h2>',
    );
    await writeFile(
      path.join(root, '__static/docs-routes.json'),
      JSON.stringify([
        { url: buildPath, canonicalPath, platform: 'ios', version: '4.6.0' },
      ]),
    );
    await writeFile(
      path.join(root, '__static/docs-search/zh-CN.json'),
      JSON.stringify([{ url: concreteNavigation ? buildPath : canonicalPath }]),
    );
    await writeFile(
      path.join(root, 'sitemap.xml'),
      `<urlset><url><loc>https://docs.example${buildPath}</loc></url></urlset>`,
    );
    await writeFile(
      path.join(root, 'records.json'),
      JSON.stringify([
        {
          id: 'token',
          url: `${publicPath}#token`,
          canonicalUrl: '/realtime-media/rtc/build/token-authentication',
          locale: 'zh-CN',
          platform: ['ios'],
          version: '4.6.0',
          docType: 'docs',
        },
      ]),
    );
    const reportPath = path.join(root, 'report.json');
    const result = spawnSync(
      process.execPath,
      [
        'scripts/search/audit-cn-coverage.mjs',
        `--records=${path.join(root, 'records.json')}`,
        `--html=${root}`,
        `--out=${reportPath}`,
      ],
      { encoding: 'utf8' },
    );
    expect(result.status, result.stderr).toBe(0);
    const report = JSON.parse(await readFile(reportPath, 'utf8'));
    expect(report.counts).toMatchObject({
      checkedPages: 1,
      fragments: 1,
      platformVariantPages: 1,
    });
    expect(report.findings.unknownRoutes).toEqual([]);
    expect(report.findings.invalidIndexedAnchors).toEqual([]);
    expect(report.coverageExceptions.navigationWithoutRoutes).toEqual([]);
    expect(report.findings.nonSearchableRecords).toEqual([]);

    // A concrete platform link is valid only when its rendered route exists.
    await writeFile(
      path.join(root, '__static/docs-search/zh-CN.json'),
      JSON.stringify([{ url: `${canonicalPath}/missing` }]),
    );
    const missing = spawnSync(
      process.execPath,
      [
        'scripts/search/audit-cn-coverage.mjs',
        `--records=${path.join(root, 'records.json')}`,
        `--html=${root}`,
        `--out=${reportPath}`,
      ],
      { encoding: 'utf8' },
    );
    expect(missing.status).toBe(1);
    const missingReport = JSON.parse(await readFile(reportPath, 'utf8'));
    expect(missingReport.coverageExceptions.navigationWithoutRoutes).toEqual([
      '/realtime-media/rtc/build/token-authentication/missing',
    ]);
    expect(missingReport.findings.nonSearchableRecords).toEqual([
      `${publicPath}#token`,
    ]);
  },
);

it.each(['/zh-CN', ''])(
  'reports excluded products separately for %s build paths',
  async (prefix) => {
    const { result, report } = await auditProductFixture(prefix);
    expect(result.status, result.stderr).toBe(0);
    expect(report.exclusions.excludedProducts).toEqual([
      '/api-reference/api-ref/danmaku/start-cloud-game',
    ]);
    expect(report.coverageExceptions.unexpectedEligibleWithoutRecords).toEqual(
      [],
    );
  },
);

it('still blocks missing records for a non-excluded product with a similar name', async () => {
  const missing = '/api-reference/api-ref/danmaku-extra/start-cloud-game';
  const { result, report } = await auditProductFixture('', { missing });
  expect(result.status).toBe(1);
  expect(report.coverageExceptions.unexpectedEligibleWithoutRecords).toEqual([
    missing,
  ]);
});

it('blocks excluded products that leak into the exported records', async () => {
  const { result, report } = await auditProductFixture('', {
    indexExcluded: true,
  });
  expect(result.status).toBe(1);
  expect(report.findings.excludedProductRecords).toEqual([
    '/api-reference/api-ref/danmaku/start-cloud-game#game',
  ]);
});

async function auditProductFixture(
  prefix: string,
  {
    missing,
    indexExcluded = false,
  }: { missing?: string; indexExcluded?: boolean } = {},
) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cn-product-audit-'));
  temporaryDirectories.push(root);
  const ordinary = '/api-reference/rtc/android/channel';
  const excluded = '/api-reference/api-ref/danmaku/start-cloud-game';
  const urls = [ordinary, excluded, ...(missing ? [missing] : [])];
  await mkdir(path.join(root, '__static/docs-search'), { recursive: true });
  for (const url of urls) {
    await mkdir(path.join(root, `${prefix}${url}`), { recursive: true });
    await writeFile(
      path.join(root, `${prefix}${url}`, 'index.html'),
      '<h2 id="game">Game</h2>',
    );
  }
  await writeFile(
    path.join(root, '__static/docs-routes.json'),
    JSON.stringify(
      urls.map((url) => ({
        url: `${prefix}${url}`,
        canonicalPath: `${prefix}${url}`,
      })),
    ),
  );
  await writeFile(
    path.join(root, '__static/docs-search/zh-CN.json'),
    JSON.stringify(urls.map((url) => ({ url: `${prefix}${url}` }))),
  );
  await writeFile(
    path.join(root, 'sitemap.xml'),
    `<urlset>${urls.map((url) => `<url><loc>https://docs.example${prefix}${url}</loc></url>`).join('')}</urlset>`,
  );
  const records = [ordinary, ...(indexExcluded ? [excluded] : [])].map(
    (url) => ({
      id: url,
      url: `${url}#game`,
      canonicalUrl: url,
      locale: 'zh-CN',
      docType: 'docs',
    }),
  );
  const recordsPath = path.join(root, 'records.json');
  const reportPath = path.join(root, 'report.json');
  await writeFile(recordsPath, JSON.stringify(records));
  const result = spawnSync(
    process.execPath,
    [
      'scripts/search/audit-cn-coverage.mjs',
      `--records=${recordsPath}`,
      `--html=${root}`,
      `--out=${reportPath}`,
    ],
    { encoding: 'utf8' },
  );
  return { result, report: JSON.parse(await readFile(reportPath, 'utf8')) };
}

it('detects a linked SDK page missing from the index and an omitted enum value', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'sdk-search-audit-'));
  temporaryDirectories.push(root);
  const chapter = '/api-reference/rtc/flutter/types';
  const detail = '/api-reference/rtc/flutter/quality';
  const routes = [chapter, detail].map((url) => ({
    url,
    canonicalPath: url,
    searchableSdkPage: true,
  }));
  await mkdir(path.join(root, '__static/docs-search'), { recursive: true });
  await writeFile(
    path.join(root, '__static/docs-routes.json'),
    JSON.stringify(routes),
  );
  await writeFile(
    path.join(root, '__static/docs-search/zh-CN.json'),
    JSON.stringify([{ url: chapter }]),
  );
  await writeFile(
    path.join(root, 'sitemap.xml'),
    `<urlset>${routes.map((r) => `<url><loc>https://docs.example${r.url}</loc></url>`).join('')}</urlset>`,
  );
  await Promise.all(
    routes.map((r) => mkdir(path.join(root, r.url), { recursive: true })),
  );
  await writeFile(
    path.join(root, chapter, 'index.html'),
    `<article data-static-docs-body><a href="${detail}">Quality</a></article>`,
  );
  await writeFile(
    path.join(root, detail, 'index.html'),
    '<article data-static-docs-body><table><tr data-parameter-item><th scope="row"><a id="adaptnone"></a><code>adaptNone</code></th></tr></table></article>',
  );
  for (const includeDetail of [false, true]) {
    await writeFile(
      path.join(root, 'records.json'),
      JSON.stringify(
        routes
          .slice(0, includeDetail ? 2 : 1)
          .map((r) => ({ id: r.url, url: r.url, locale: 'zh-CN' })),
      ),
    );
    const result = spawnSync(
      process.execPath,
      [
        'scripts/search/audit-cn-coverage.mjs',
        `--html=${root}`,
        `--records=${root}/records.json`,
        `--out=${root}/report.json`,
      ],
      { encoding: 'utf8' },
    );
    expect(result.status, result.stderr).toBe(1);
    const report = JSON.parse(
      await readFile(path.join(root, 'report.json'), 'utf8'),
    );
    if (includeDetail)
      expect(report.findings.missingSdkMembers).toEqual([
        { url: `${detail}#adaptnone`, name: 'adaptNone' },
      ]);
    else
      expect(
        report.coverageExceptions.unexpectedEligibleWithoutRecords,
      ).toEqual([detail]);
  }
});

it('requires records for an unseen REST reference published outside navigation', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cn-rest-audit-'));
  temporaryDirectories.push(root);
  const endpoint = '/zh-CN/api-reference/api-ref/console/create-project';
  const chapter = '/zh-CN/api-reference/new-rest/general/api/agent';
  const hidden = '/zh-CN/api-reference/new-rest/general/api/draft';
  // A GUI guide in the same sidebar as the REST endpoints.
  const guide = '/zh-CN/api-reference/new-rest/general/user-guides/token';
  const content = path.join(root, 'content');
  const general = path.join(content, 'zh-CN/api-reference/new-rest/general');
  await mkdir(path.join(general, 'api'), { recursive: true });
  await writeFile(
    path.join(general, 'meta.json'),
    JSON.stringify({
      title: 'New RESTful',
      pages: [`[创建项目](${endpoint})`, 'user-guides/token', 'api/agent'],
    }),
  );
  // Only the maintained platform of the API directory publishes its pages.
  await writeFile(
    path.join(general, 'api/meta.json'),
    JSON.stringify({
      searchPlatforms: ['restful'],
      pages: ['agent', '!draft'],
    }),
  );
  const routes = [endpoint, chapter, hidden, guide].map((url) => ({
    url,
    canonicalPath: url,
    searchableSdkPage: true,
  }));
  await mkdir(path.join(root, '__static/docs-search'), { recursive: true });
  await writeFile(
    path.join(root, '__static/docs-routes.json'),
    JSON.stringify(routes),
  );
  await writeFile(
    path.join(root, '__static/docs-search/zh-CN.json'),
    JSON.stringify([{ url: endpoint }]),
  );
  for (const { url } of routes) {
    await mkdir(path.join(root, url), { recursive: true });
    await writeFile(
      path.join(root, url, 'index.html'),
      '<article data-static-docs-body><p>正文</p></article>',
    );
  }
  await writeFile(
    path.join(root, 'sitemap.xml'),
    `<urlset>${routes.map(({ url }) => `<url><loc>https://docs.example${url}</loc></url>`).join('')}</urlset>`,
  );
  const audit = async (records: object[]) => {
    await writeFile(path.join(root, 'records.json'), JSON.stringify(records));
    const result = spawnSync(
      process.execPath,
      [
        'scripts/search/audit-cn-coverage.mjs',
        `--records=${path.join(root, 'records.json')}`,
        `--html=${root}`,
        `--content=${content}`,
        `--out=${path.join(root, 'report.json')}`,
      ],
      { encoding: 'utf8' },
    );
    return {
      result,
      report: JSON.parse(
        await readFile(path.join(root, 'report.json'), 'utf8'),
      ),
    };
  };
  const record = (url: string, platform?: string[]) => ({
    id: url,
    url: url.replace('/zh-CN', ''),
    locale: 'zh-CN',
    docType: 'docs',
    ...(platform ? { platform } : {}),
  });
  const missing = await audit([record(endpoint, ['restful'])]);
  expect(missing.result.status, missing.result.stderr).toBe(1);
  expect(missing.report.counts.restReferencePages).toBe(1);
  expect(
    missing.report.coverageExceptions.unexpectedEligibleWithoutRecords,
  ).toEqual([chapter.replace('/zh-CN', '')]);
  // `!draft` stays hidden; the GUI guide is not REST because of its sidebar.
  expect(missing.report.exclusions.notNavigation).toEqual([
    hidden.replace('/zh-CN', ''),
    guide.replace('/zh-CN', ''),
  ]);

  for (const platform of [undefined, ['android']]) {
    const wrong = await audit([
      record(endpoint, ['restful']),
      record(chapter, platform),
    ]);
    expect(wrong.result.status, wrong.result.stderr).toBe(1);
    expect(wrong.report.findings.restPlatformMismatch).toEqual([
      { url: chapter.replace('/zh-CN', ''), actual: platform ?? null },
    ]);
  }

  const covered = await audit([
    record(endpoint, ['restful']),
    record(chapter, ['restful']),
  ]);
  expect(covered.result.status, covered.result.stderr).toBe(0);
  expect(covered.report.findings.restPlatformMismatch).toEqual([]);
});
