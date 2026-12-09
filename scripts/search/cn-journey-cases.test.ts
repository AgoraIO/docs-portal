import { describe, expect, it } from 'vitest';
import {
  checkJourneyCase,
  deriveCnJourneyCases,
  type JourneyRecord,
  matchesFirstPageDestinations,
  type VisibleEntry,
} from './cn-journey-cases';

const record = (
  url: string,
  headingPath: string[],
  extra: Partial<JourneyRecord> = {},
): JourneyRecord => ({
  url,
  pageTitle: headingPath[0],
  sectionTitle: headingPath.at(-1) ?? '',
  headingPath,
  product: 'rtc',
  ...extra,
});
const notes = '/realtime-media/local-server-recording/reference/release-notes';
const api = '/api-reference/rtc/android/channel';
const ios = '/api-reference/rtc/ios/channel';
const android = { platform: ['android'], version: '4.7.1' };
const records: JourneyRecord[] = [
  ...['4.4.151 版', '4.4.150 版', '4.3.9 版'].map((title, index) =>
    record(`${notes}/cpp#r${index}`, ['发版说明', title], {
      product: 'local-server-recording',
    }),
  ),
  record(`${notes}/java#r0`, ['发版说明', '4.4.151 版'], {
    product: 'local-server-recording',
  }),
  record(`${notes}/java#r1`, ['发版说明', '4.4.150 版'], {
    product: 'local-server-recording',
  }),
  record('/realtime-media/rtc/reference/release-notes/android#v471', [
    '发版说明',
    'v4.7.1',
  ]),
  record('/realtime-media/rtc/reference/release-notes/android#v470', [
    '发版说明',
    'v4.7.0',
  ]),
  ...['5.4.1 监控', '5.4.2 灾备与冗余'].map((title, index) =>
    record(`/introduction/security/whitepaper#o${index}`, [
      '安全白皮书',
      '5.4 业务连续性管理',
      title,
    ]),
  ),
  record(`${api}#joinchannel-12`, ['频道相关', 'joinChannel [1/2]'], android),
  record(`${api}#joinchannel-22`, ['频道相关', 'joinChannel [2/2]'], android),
  record(`${api}#leavechannel`, ['频道相关', 'leaveChannel'], android),
  // Published twice for the same platform: not a unique member.
  record(`${api}#setclientrole`, ['频道相关', 'setClientRole'], android),
  record(`${api}-ex#setclientrole`, ['多频道', 'setClientRole'], android),
  // Objective-C methods: only the multi-argument one is a subsection journey.
  ...[
    ['setClientRole:'],
    ['setClientRole:', '参数'],
    ['setClientRole:options:'],
    ['setClientRole:options:', '参数'],
    ['setClientRole:options:', '返回值'],
  ].map((path, index) =>
    record(`${ios}#s${index}`, ['频道相关', ...path], {
      platform: ['ios'],
      version: '4.7.1',
    }),
  ),
];
const derive = () =>
  deriveCnJourneyCases(records, { pinnedReleases: ['4.4.151'] });
const visible = (url: string, title: string, extra = {}): VisibleEntry => ({
  url,
  title,
  labels: [],
  ...extra,
});

describe('held-out Chinese search journeys', () => {
  it('expects either spelling of a release to open a heading of the same product', () => {
    const [pinned] = derive();
    expect(pinned).toEqual({
      kind: 'release',
      query: { q: '4.4.151', product: 'local-server-recording' },
      sameAs: ['v4.4.151'],
      targets: [
        { url: `${notes}/cpp#r0`, title: '4.4.151 版' },
        { url: `${notes}/java#r0`, title: '4.4.151 版' },
      ],
    });
  });

  it('derives literal guide headings that collide with an API spelling', () => {
    const url = '/realtime-media/example/concepts#stream-key';
    const apiUrl = `${api}#streamkey`;
    const cases = deriveCnJourneyCases(
      [
        record(url, ['Concepts', 'Stream Key']),
        record(`${url}-rotation`, ['Concepts', 'Stream Key Rotation']),
        record(apiUrl, ['Credentials', 'streamKey() [1/2]'], android),
      ],
      {},
    );
    const phrases = cases.filter(({ kind }) => kind === 'phrase');
    expect(phrases.map(({ query }) => query)).toEqual([{ q: 'Stream Key' }]);
    expect(checkJourneyCase(phrases[0], [visible(url, 'Stream Key')])).toEqual(
      [],
    );
    expect(
      checkJourneyCase(phrases[0], [visible(apiUrl, 'streamKey')]),
    ).toHaveLength(1);
  });

  it('fails closed when a pinned release is no longer published', () => {
    expect(() =>
      deriveCnJourneyCases(records, { pinnedReleases: ['9.9.9'] }),
    ).toThrow('No published release heading for 9.9.9');
  });

  it('derives outline, overload and unique-member journeys from the records', () => {
    const cases = derive();
    expect(
      cases.filter(({ kind }) => kind === 'outline').map(({ query }) => query),
    ).toEqual([
      { q: '5.4.1', product: 'rtc' },
      { q: '5.4.2', product: 'rtc' },
    ]);
    expect(cases.find(({ kind }) => kind === 'overload')).toEqual({
      kind: 'overload',
      query: {
        q: 'joinChannel',
        product: 'rtc',
        platform: 'android',
        type: 'api',
      },
      targets: [
        {
          url: `${api}#joinchannel-12`,
          title: 'joinChannel [1/2]',
          ...android,
        },
        {
          url: `${api}#joinchannel-22`,
          title: 'joinChannel [2/2]',
          ...android,
        },
      ],
    });
    expect(
      cases.filter(({ kind }) => kind === 'member').map(({ query }) => query.q),
    ).toEqual(['leaveChannel']);
  });
});

describe('held-out journey checks', () => {
  const [release] = derive();
  const overload = derive().find(({ kind }) => kind === 'overload');
  if (!overload) throw new Error('missing overload journey');
  const overloadEntry = (index: number, extra = {}) =>
    visible(overload.targets[index].url, overload.targets[index].title, {
      ...android,
      labels: ['Android SDK 4.7.1'],
      ...extra,
    });

  it('accepts a published heading shown with its source label', () => {
    expect(
      checkJourneyCase(release, [visible(`${notes}/java#r0`, '4.4.151 版')]),
    ).toEqual([]);
  });

  it('rejects another first destination and a rewritten label', () => {
    expect(
      checkJourneyCase(release, [visible(`${notes}/cpp#r1`, '4.4.150 版')])[0],
    ).toContain('is not a published destination');
    expect(
      checkJourneyCase(release, [visible(`${notes}/cpp#r0`, 'v4.4.151')]),
    ).toEqual(['title "v4.4.151" is not "4.4.151 版"']);
  });

  it('requires each overload as its own result with its title, platform and version', () => {
    expect(
      checkJourneyCase(overload, [overloadEntry(0), overloadEntry(1)]),
    ).toEqual([]);
    expect(checkJourneyCase(overload, [overloadEntry(0)])).toEqual([
      `no visible result for ${api}#joinchannel-22`,
    ]);
    expect(
      checkJourneyCase(overload, [
        overloadEntry(0),
        overloadEntry(1, { title: 'joinChannel [1/2]' }),
      ]),
    ).toEqual(['title "joinChannel [1/2]" is not "joinChannel [2/2]"']);
    expect(
      checkJourneyCase(overload, [
        overloadEntry(0, { platform: ['ios'] }),
        overloadEntry(1, { version: '4.6.2', labels: ['Android SDK 4.6.2'] }),
      ]),
    ).toEqual([
      'platform android is missing',
      'version 4.6.2 is not 4.7.1',
      'labels ["Android SDK 4.6.2"] omit version 4.7.1',
    ]);
  });

  it('requires the published version in the visible context labels', () => {
    expect(
      checkJourneyCase(overload, [
        overloadEntry(0, { labels: ['Android'] }),
        overloadEntry(1),
      ]),
    ).toEqual(['labels ["Android"] omit version 4.7.1']);
  });
});

describe('Objective-C subsection journeys', () => {
  const journey = derive().find(({ kind }) => kind === 'subsection');
  if (!journey) throw new Error('missing subsection journey');
  const ios471 = { platform: ['ios'], version: '4.7.1', labels: ['iOS 4.7.1'] };
  const owner = 'setClientRole:options:';

  it('searches the selector and expects its sections under the method name', () => {
    expect(journey.query).toEqual({
      q: owner,
      product: 'rtc',
      platform: 'ios',
      type: 'api',
    });
    expect(journey.owner?.url).toBe(`${ios}#s2`);
    expect(journey.targets.map(({ url, title }) => [url, title])).toEqual([
      [`${ios}#s3`, `${owner} · 参数`],
      [`${ios}#s4`, `${owner} · 返回值`],
    ]);
  });

  it('accepts sections inside the method entry or titled with the method', () => {
    expect(
      checkJourneyCase(journey, [
        visible(`${ios}#s2`, owner, { ...ios471, sections: [`${ios}#s3`] }),
      ]),
    ).toEqual([]);
    expect(
      checkJourneyCase(journey, [
        visible(`${ios}#s4`, `${owner} · 返回值`, {
          ...ios471,
          sections: [`${ios}#s3`],
        }),
      ]),
    ).toEqual([]);
  });

  it('rejects a section without its method, in another entry, or missing', () => {
    expect(
      checkJourneyCase(journey, [
        visible(`${ios}#s2`, owner, ios471),
        visible(`${ios}#s3`, '参数', ios471),
      ]),
    ).toEqual([`title "参数" is not "${owner} · 参数"`]);
    expect(
      checkJourneyCase(journey, [
        visible(`${ios}#s0`, 'setClientRole:', {
          ...ios471,
          sections: [`${ios}#s3`],
        }),
      ]),
    ).toEqual([`${ios}#s3 is shown inside "setClientRole:" (${ios}#s0)`]);
    expect(
      checkJourneyCase(journey, [visible(`${ios}#s2`, owner, ios471)]),
    ).toEqual([`no section of ${ios}#s2 is visible on page one`]);
  });
});

it('requires every supported definition on page one and one of them first', () => {
  const targets = ['/first', '/second'];
  expect(
    matchesFirstPageDestinations(['/second', '/extra', '/first'], targets),
  ).toBe(true);
  expect(matchesFirstPageDestinations(['/first', '/second'], targets)).toBe(
    true,
  );
  expect(matchesFirstPageDestinations(['/first'], targets)).toBe(false);
  expect(matchesFirstPageDestinations(['/extra', ...targets], targets)).toBe(
    false,
  );
  expect(
    matchesFirstPageDestinations(['/first#child', '/second'], targets),
  ).toBe(false);
});

describe('REST declaration journeys', () => {
  const rest = (
    url: string,
    title: string,
    product: string,
    extra: Partial<JourneyRecord>,
  ): JourneyRecord => ({
    url: `/zh-CN/api-reference/api-ref/${url}`,
    pageTitle: title,
    sectionTitle: title,
    headingPath: [title],
    product,
    platform: ['restful'],
    docType: 'openapi',
    ...extra,
  });
  const op = (operationId: string, method: string, path: string) => [
    { operationId, method, path },
  ];
  const field = (path: string, anchor = path) => ({ path, anchor });
  const join = '/api-reference/api-ref/conversational-ai/join';
  const acquire = '/api-reference/api-ref/cloud-recording/acquire';
  const start = '/api-reference/api-ref/cloud-recording/start';
  const restRecords = [
    rest('conversational-ai/join', '创建对话式智能体', 'conversational-ai', {
      openApiOperations: op('start-agent', 'post', '/v2/projects/{appid}/join'),
      openApiFields: [
        field('properties.avatar'),
        field('properties.avatar.enable'),
        // Declared twice on one page: which anchor opens is ambiguous.
        field('properties.token'),
        field('properties.token', 'response.properties.token'),
      ],
    }),
    rest('cloud-recording/acquire', '获取云端录制资源', 'cloud-recording', {
      openApiOperations: op(
        'acquire-cloud-recording-resource',
        'post',
        '/v1/apps/{appid}/cloud_recording/acquire',
      ),
      openApiFields: [
        field('clientRequest.startParameter.recordingConfig.maxIdleTime'),
        field('clientRequest.resourceExpiredHour'),
      ],
    }),
    rest('cloud-recording/start', '开始云端录制', 'cloud-recording', {
      openApiOperations: op('start-cloud-recording', 'post', '/v2/ncs/ip'),
      openApiFields: [
        field('clientRequest.recordingConfig.maxIdleTime'),
        // Another spelling of a name that acquire declares.
        field('clientRequest.resource_expired_hour'),
      ],
    }),
    // The same request in other products.
    rest('rtc/ncs-ip', '查询 IP', 'rtc', {
      openApiOperations: op('get-ncs-ip', 'get', '/v2/ncs/ip'),
    }),
    rest('media-push/ncs-ip', '查询 IP', 'media-push', {
      openApiOperations: op('get-ncs-ip', 'get', '/v2/ncs/ip'),
      openApiFields: [field('converter.idleTimeout')],
    }),
    // An SDK member of the same product spells the field name.
    record(
      '/api-reference/media-push/java#idletimeout',
      ['类', 'idleTimeout'],
      { product: 'media-push', platform: ['java'] },
    ),
  ];
  const derived = deriveCnJourneyCases(restRecords).filter(({ kind }) =>
    kind.startsWith('rest-'),
  );
  const find = (q: string, product?: string) =>
    derived.find(
      ({ query }) => query.q === q && (!product || query.product === product),
    );

  it('opens the page entry for an operation and every owner of a shared request', () => {
    expect(find('start-agent')).toEqual({
      kind: 'rest-operation',
      query: {
        q: 'start-agent',
        product: 'conversational-ai',
        platform: 'restful',
        type: 'api',
      },
      targets: [
        { url: join, title: '创建对话式智能体', platform: ['restful'] },
      ],
    });
    expect(find('POST /v2/projects/{appid}/join')?.query).toEqual({
      q: 'POST /v2/projects/{appid}/join',
      type: 'api',
    });
    expect(find('GET /v2/ncs/ip')?.targets.map(({ url }) => url)).toEqual([
      '/api-reference/api-ref/rtc/ncs-ip',
      '/api-reference/api-ref/media-push/ncs-ip',
    ]);
    // A shared operationId stays scoped to each product.
    expect(find('get-ncs-ip', 'rtc')?.targets).toHaveLength(1);
    expect(find('get-ncs-ip', 'media-push')?.targets).toHaveLength(1);
  });

  it('opens the declaring anchor for a field path or name', () => {
    expect(find('properties.avatar.enable')?.targets[0].url).toBe(
      `${join}#properties.avatar.enable`,
    );
    expect(find('avatar')).toMatchObject({
      kind: 'rest-field',
      query: { q: 'avatar', product: 'conversational-ai', type: 'api' },
      targets: [{ url: `${join}#properties.avatar` }],
    });
    expect(find('maxIdleTime')?.targets.map(({ url }) => url)).toEqual([
      `${acquire}#clientRequest.startParameter.recordingConfig.maxIdleTime`,
      `${start}#clientRequest.recordingConfig.maxIdleTime`,
    ]);
  });

  it('skips spellings whose destination is ambiguous', () => {
    // Two anchors on one page, two spellings, or an SDK member of the product.
    for (const q of [
      'properties.token',
      'resourceExpiredHour',
      'resource_expired_hour',
      'idleTimeout',
    ])
      expect(find(q)).toBeUndefined();
  });

  it('requires a declaring destination first and every one on page one', () => {
    const journey = find('maxIdleTime');
    if (!journey) throw new Error('missing journey');
    const [first, second] = journey.targets;
    const entry = (url: string, title: string): VisibleEntry => ({
      url,
      title,
      platform: ['restful'],
      labels: [],
    });
    const other = entry('/api-reference/cloud-recording/java#x', 'maxIdleTime');
    expect(
      checkJourneyCase(journey, [
        entry(second.url, second.title),
        other,
        entry(first.url, first.title),
      ]),
    ).toEqual([]);
    expect(
      checkJourneyCase(journey, [
        other,
        entry(first.url, first.title),
        entry(second.url, second.title),
      ]),
    ).toEqual([
      `first visible result ${other.url} is not a declaring destination such as ${first.url}`,
    ]);
    // The page entry is not the field anchor.
    expect(
      checkJourneyCase(journey, [
        entry(acquire, first.title),
        entry(second.url, second.title),
      ]),
    ).toHaveLength(2);
  });
});
