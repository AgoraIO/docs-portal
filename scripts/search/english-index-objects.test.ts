import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  buildAlgoliaContentDocsRecords,
  englishNavigationProductLookup,
} from '../../src/lib/search/algolia-records.server';
import { getAlgoliaSearchPublication } from '../../src/lib/search/algolia-search-source.server';
import { normalizeOverviewName } from '../../src/lib/search/english-docs-ranking';
import { englishIndexObjects } from './english-index-objects';

const englishPublicationObjects = (
  pages: Parameters<typeof englishIndexObjects>[0][],
) => pages.flatMap(englishIndexObjects);

type Page = Parameters<typeof buildAlgoliaContentDocsRecords>[0][number];
function published(pages: Page[]) {
  const nav = new Map(pages.map(({ url }) => [url, ['Products']]));
  return englishPublicationObjects(
    buildAlgoliaContentDocsRecords(pages, new Map([['en', nav]])),
  );
}

it('gives each published title and API identity its own record at the canonical destination', () => {
  const page = buildAlgoliaContentDocsRecords(
    [
      {
        title: 'Track a parcel',
        url: '/en/courier/track',
        content: '## Track status\nSee Track a parcel for details.',
      },
    ],
    new Map([['en', new Map([['/en/courier/track', ['Courier']]])]]),
  )[0];
  const objects = englishIndexObjects({
    ...page,
    operation: {
      method: 'get',
      path: '/v1/parcels/{id}',
      operationId: 'trackParcel',
    },
  });
  const names = objects.filter((item) => item.published_name);
  expect(names.map((item) => item.published_name)).toEqual([
    'Track a parcel',
    'GET /v1/parcels/{id}',
    'trackParcel',
  ]);
  expect(new Set(names.map((item) => item.objectID)).size).toBe(3);
  for (const item of names) {
    expect(item).toMatchObject({
      url: page.url,
      page_id: page._id,
      is_rest_operation: true,
      published_name_length: item.published_name!.length,
    });
  }
  expect(objects.find((item) => item.section)).not.toHaveProperty(
    'published_name',
  );
});

it('indexes numeric identities from the declared column and keeps error code signs distinct', () => {
  const url = '/en/new-products/spectral-agent/observability';
  const content = [
    '## Signaling diagnostics',
    '| Sample rate | Error code | Port |',
    '| --- | --- | --- |',
    '| 96000 | `-7331` | 9090 |',
    '| 44100 | `7331` | 8080 |',
    '## Network transport',
    '| ID | Port |',
    '| --- | --- |',
    '| 82 | 7332 |',
  ].join('\n');
  const objects = published([{ title: 'Diagnostics', url, content }]);
  const addressed = objects.filter((row) => row.error_codes);
  expect(addressed).toHaveLength(1);
  expect(addressed[0]).toMatchObject({
    url,
    section_id: 'signaling-diagnostics',
    error_codes: ['-7331', '7331'],
  });
  const signed = published([
    {
      title: 'Diagnostics',
      url,
      content: content.replace('| 44100 | `7331` | 8080 |', ''),
    },
  ]);
  expect(signed.find((row) => row.error_codes)?.error_codes).toEqual(['-7331']);
});

it('looks up signed aliases only for a publication declaring magnitude-style errors', () => {
  const page = {
    title: 'Adapter failures',
    url: '/en/new-products/prism/adapter',
    content:
      '## Link failures\n\n| Error code | Cause |\n| --- | --- |\n| 637 | Socket closed |',
  };
  const lookup = (declared: boolean) =>
    published([{ ...page, unsignedErrorCodes: declared }]).find(
      (row) => row.error_codes,
    )?.error_codes;
  expect(lookup(false)).toEqual(['637']);
  expect(lookup(true)).toEqual(['637', '-637']);
});

it('indexes version headings and preserves the language of each published section', () => {
  const page = {
    title: 'Build history',
    url: '/en/new-products/spectral-agent/build-history',
    content: [
      '<PlatformStructured platform="web">',
      '',
      '### v8.9.17',
      '',
      'Published driver.',
      '',
      '</PlatformStructured>',
      '',
      '<PlatformStructured platform="cpp">',
      '',
      '### Version 8.9.17',
      '',
      'Published native driver.',
      '',
      '</PlatformStructured>',
      '',
      '## Migrate from 9.1.8',
      '',
      '9.5.2 appears in prose.',
    ].join('\n'),
  };
  const releases = published([page]).filter((row) => row.release_versions);
  expect(
    releases.map((row) => [row.release_versions, row.platform, row.url]),
  ).toEqual([
    [['v8.9.17'], ['web'], `${page.url}/web`],
    [['v8.9.17'], ['cpp'], `${page.url}/cpp`],
  ]);
});

it('keeps incoming labels searchable without turning arbitrary prose into product aliases', () => {
  const url = '/en/new-products/heliograph';
  const overview = {
    title: 'Heliograph introduction',
    url,
    overviewNames: ['heliograph'],
    productHome: true,
    content: 'Inspect weather sensors.\n\n## Build\n\nLink a sensor.',
  };
  const article = {
    title: 'Quickstart',
    url: `${url}/quickstart`,
    content: `Read the [weather recorder](${url}).`,
  };
  const rows = published([overview, article]);
  const landing = rows.filter((row) => row.is_overview);
  expect(landing).toHaveLength(1);
  expect(landing[0].overview_keywords).toContain('weather recorder');
  expect(landing[0].content).not.toContain('weather recorder');
  expect(landing[0].declared_product_names).toEqual(['heliograph']);
  expect(landing[0].is_product_home).toBe(true);
  expect(landing[0].url).toBe(url);
  expect(landing[0].section_id).toBeUndefined();
  expect(normalizeOverviewName('IoT-SDK')).toBe('iot sdk');
});

it('exposes verified C++ samples and declarations without treating all Windows material as C++', () => {
  const pages: Page[] = [
    {
      title: 'Driver setup',
      url: '/en/new-products/pulse/drivers',
      content: 'Use the C++ SDK to communicate with the driver.',
    },
    {
      title: 'Windows guide',
      url: '/en/new-products/pulse/windows',
      content: 'The Windows application needs a driver.',
    },
    {
      title: 'Windows import',
      url: '/en/new-products/pulse/examples',
      content: '```cpp\nvoid initialize();\n```',
    },
    {
      title: 'Language-specific guide',
      url: '/en/new-products/pulse/guide',
      platforms: ['web'],
      content: 'Compared with the C++ API, the Web API uses promises.',
    },
  ];
  pages.push({
    title: 'Supported runtimes',
    url: '/en/new-products/pulse/targets',
    content:
      'These drivers apply to the following platforms:\n\n- Native: Windows, macOS\n- Frameworks: React Native, Electron',
  });
  const rows = published(pages);
  expect(rows.find((r) => r.url === pages[4].url)?.platform).toContain(
    'react-native',
  );
  expect([
    ...new Set(
      rows.filter((r) => r.platform?.includes('cpp')).map((r) => r.url),
    ),
  ]).toEqual([pages[0].url, pages[2].url]);
});

it('keeps repeated published link labels searchable without promoting them to product names', () => {
  const home = '/en/services/heliograph';
  const linked = (path: string, label: string) => ({
    url: path,
    title: 'Published catalog',
    content: `See [${label}](${home}).`,
  });
  const pages = [
    {
      url: home,
      title: 'Heliograph',
      overviewNames: ['heliograph'],
      content: 'Solar telemetry powers this system.',
    },
    linked('/en/discover/a', 'Solar Telemetry & Control'),
    linked('/en/discover/b', 'Solar Telemetry and Control'),
    linked('/en/discover/c', 'See below'),
    linked('/en/discover/d', 'See below'),
    linked('/en/drafts/a', 'Unreleased Technology'),
    linked('/en/drafts/b', 'Unreleased Technology'),
  ];
  const nav = new Map([['en', new Map([[home, ['Products']]])]]);
  const records = englishPublicationObjects(
    buildAlgoliaContentDocsRecords(
      pages,
      nav,
      new Set(pages.slice(0, 5).map((p) => p.url)),
    ),
  );
  const landing = records.find((r) => r.is_overview);
  expect(landing?.declared_product_names).toEqual(['heliograph']);
  expect(landing?.overview_keywords).toContain('solar telemetry and control');
  expect(landing?.overview_keywords).toContain('see below');
  expect(landing?.content).not.toContain('see below');
  expect(landing?.overview_keywords).not.toContain('unreleased technology');
  expect(records.every((r) => r.url === home)).toBe(true);
});

it('uses published product IDs across guide, reference and generated endpoint namespaces', async () => {
  const { englishScopes } = await getAlgoliaSearchPublication(['en']);
  const roots = [
    '/en/api-reference/api-ref/signaling',
    '/en/api-reference/api-ref/server-gateway',
    '/en/api-reference/api-ref/cloud-transcoding',
  ];
  const names = new Map(
    roots.map((root) => {
      const meta = JSON.parse(
        readFileSync(`content/docs${root}/meta.json`, 'utf8'),
      );
      expect(meta.navScope).toBeDefined();
      return [root, [meta.title]];
    }),
  );
  const resolve = englishNavigationProductLookup(englishScopes, names);
  expect(resolve('/en/api-reference/api-ref/signaling/windows-cpp')).toBe(
    'rtm',
  );
  expect(
    resolve('/en/api-reference/api-ref/signaling/peer-to-peer-message'),
  ).toBe('rtm');
  expect(resolve('/en/api-reference/api-ref/server-gateway/python')).toBe(
    'rtc-server-sdk',
  );
  expect(resolve('/en/api-reference/api-ref/cloud-transcoding/acquire')).toBe(
    'transcoding',
  );
  expect(resolve('/en/ai/build/start-stop-agent')).toBe('ai');
  expect(
    resolve('/zh-CN/api-reference/api-ref/signaling/windows-cpp'),
  ).toBeUndefined();
});

it('inherits only unambiguous published product names for unfamiliar namespaces', () => {
  const resolve = englishNavigationProductLookup(
    [
      {
        root: '/en/products/garden-kit',
        label: 'Signal Garden',
        id: 'garden-kit',
      },
      { root: '/en/products/spruce', label: 'Spruce', id: 'spruce' },
      { root: '/en/reference', label: 'Reference', id: 'reference' },
    ],
    new Map([
      ['/en/products/garden-kit', ['Shared telemetry', 'Whistling Grove']],
      ['/en/products/spruce', ['Shared telemetry']],
      ['/en/reference/protocol/iris', ['Signal Garden']],
      ['/en/reference/protocol/heritage', ['Whistling Grove']],
      ['/en/reference/protocol/shadow', ['Shared telemetry']],
    ]),
  );
  expect(resolve('/en/reference/protocol/iris/browser')).toBe('garden-kit');
  expect(resolve('/en/reference/protocol/heritage/browser')).toBe('garden-kit');
  expect(resolve('/en/reference/protocol/shadow/browser')).toBe('reference');
  expect(resolve('/en/reference/unscoped/garden-kit')).toBe('reference');
  expect(resolve('/en/products/spruce')).toBe('spruce');
});

it('keeps cross-references out of platform-specific document filters', () => {
  const pages = [
    { name: 'Linux C++', slug: 'linux-cpp', expected: ['linux-cpp', 'cpp'] },
    { name: 'Windows C++', slug: 'windows-cpp', expected: ['windows', 'cpp'] },
    { name: 'React Native', slug: 'react-native', expected: ['react-native'] },
    { name: 'iOS', slug: 'ios', expected: ['ios'] },
  ];
  for (const { name, slug, expected } of pages) {
    const jobs = published([
      {
        title: name,
        url: `/en/references/servo/${slug}`,
        content: 'For other platforms, see the macOS SDK and the Android SDK.',
      },
    ]);
    expect(jobs[0].platform?.sort()).toEqual(expected.sort());
  }
});

it('adds the authored collection description only to the page summary', () => {
  const guide = {
    title: 'Prism',
    url: '/en/guides/prism',
    description: 'Configure Prism.',
    content: '## Settings\n\nChoose the sample rate.',
  };
  const before = published([guide]);
  const after = published([
    { ...guide, collectionDescription: 'Calibrate optical instruments.' },
  ]);
  expect(after[0].content).toBe(
    before[0].content + '\nCalibrate optical instruments.',
  );
  expect(after[0].objectID).toBe(before[0].objectID);
  expect(after.slice(1)).toEqual(before.slice(1));
});

it('preserves existing chunk IDs when a page has no description', () => {
  const page = {
    title: 'Prism',
    url: '/en/guides/prism',
    content: '## Settings\n\nChoose the sample rate.',
  };
  const before = published([page]);
  const after = published([
    { ...page, collectionDescription: 'Calibrate optical instruments.' },
  ]);
  expect(after.filter((record) => !record.page_title)).toEqual(
    before.filter((record) => !record.page_title),
  );
  expect(after.at(-1)?.objectID).toBe(before.at(-1)?.objectID);
  expect(
    after
      .filter((record) => record.page_title)
      .map((record) => record.page_title),
  ).toEqual(['Prism']);
  expect(after.at(-1)?.content).toBe('Calibrate optical instruments.');
});

it('derives search labels only from the published page and its nearest navigation label', () => {
  const [first] = published([
    {
      title: 'Quickstart',
      url: '/en/prism/initialize-sensor',
      description: 'Initialize a new sensor.',
      content: '## Setup\n\nUse the probe.',
    },
  ]);
  expect(first).toMatchObject({
    page_labels: ['Quickstart', 'Products Quickstart', 'initialize sensor'],
  });
});

it('adds one parent destination only for passages published by multiple platforms', () => {
  const page = {
    title: 'Receiver',
    url: '/en/prism/receiver',
    description: 'Manage a receiver.',
    content: [
      '<PlatformStructured platform="web">',
      '',
      '### Adjust gain',
      '',
      'Calibrate the receiver.',
      '',
      'Browser details.',
      '',
      '</PlatformStructured>',
      '',
      '<PlatformStructured platform="ios">',
      '',
      '### Adjust gain',
      '',
      'Calibrate the receiver.',
      '',
      'Native details.',
      '',
      '</PlatformStructured>',
    ].join('\n'),
  };
  const rows = published([page]);
  const shared = rows.filter((r) => r.shared_platform_count);
  expect(shared.map((r) => r.content)).toContain('Adjust gain');
  expect(
    shared.every(
      (r) => r.url === page.url && !r.section_id && !r.platform?.length,
    ),
  ).toBe(true);
  expect(shared.some((r) => /details/.test(r.content))).toBe(false);
  expect(
    rows.some(
      (r) => r.url === page.url + '/web' && r.platform?.includes('web'),
    ),
  ).toBe(true);
  expect(
    rows.some(
      (r) => r.url === page.url + '/ios' && r.platform?.includes('ios'),
    ),
  ).toBe(true);
});

it('qualifies canonical titles with only the names of their published product', () => {
  const pages = [
    {
      url: '/en/optics',
      title: 'Optics',
      description: 'Telemetry.',
      content:
        'See [Optical sensing](optics/starter) and [Other wording](/en/optics/other).',
      overviewNames: ['optical sensing'],
      productHome: true,
    },
    {
      url: '/en/optics/starter',
      title: 'Quickstart',
      description: 'Start here.',
      content: '',
    },
    {
      url: '/en/optics/other',
      title: 'Quickstart',
      description: 'Set up.',
      content: '',
    },
  ];
  const nav = new Map(pages.map((p) => [p.url, ['Products']]));
  const records = buildAlgoliaContentDocsRecords(
    pages,
    new Map([['en', nav]]),
    new Set(),
    (url) => url.split('/')[2],
  );
  const labels = englishPublicationObjects(records).filter((r) => r.page_title);
  expect(labels.find((r) => r.url === pages[1].url)?.page_labels).toEqual(
    expect.arrayContaining([
      'optical sensing Quickstart',
      'optic sens quickstart',
    ]),
  );
  expect(labels.find((r) => r.url === pages[2].url)?.page_labels).not.toContain(
    'optical sensing Quickstart',
  );
});

it('appends published operation identifiers to the same labels used by every canonical page', () => {
  const operation = {
    method: 'post',
    path: '/v3/jobs/{key}',
    operationId: 'launchJob',
  };
  const page = buildAlgoliaContentDocsRecords(
    [{ url: '/en/tools/launch', title: 'Launch a job', content: 'Details.' }],
    new Map([['en', new Map([['/en/tools/launch', ['Tools']]])]]),
  )[0];
  const unchanged = englishIndexObjects(page);
  const result = englishIndexObjects({ ...page, operation });
  expect(result.filter((r) => !r.published_name)).toEqual(
    unchanged.filter((r) => !r.published_name),
  );
  expect(result.find((r) => r.page_title)?.page_labels).toEqual([
    ...unchanged.find((r) => r.page_title)!.page_labels!,
    'POST /v3/jobs/{key}',
    'launchJob',
  ]);
});
