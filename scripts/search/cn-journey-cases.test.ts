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
