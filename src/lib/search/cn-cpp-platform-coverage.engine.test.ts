// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { selectPlatformMarkdown } from '../../test/platform-markdown';
import { exportPublishedCnRecords } from './cn-records.server';
import { queryCnSearch } from './cn-search.server';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from './meilisearch-index.server';
import { parseSearchApiQuery } from './search-api.server';

const host = process.env.MEILI_INTEGRATION_URL;
const key = process.env.MEILI_INTEGRATION_KEY ?? 'local-integration-key';
const native = '/api-reference/rtc/cpp-all-platforms';
const csharp = '/api-reference/rtc/csharp-windows/channel';
const raw = '/realtime-media/rtc/build/audio/raw-audio-data';
const relay = '/realtime-media/rtc/build/advanced-channel/media-relay';
const rtm = '/api-reference/rtm/cpp/configuration';
const recording =
  '/api-reference/local-server-recording/cpp/iagoramediartcrecorder.cpp';

describe.skipIf(!host)('CN C++ coverage against Meilisearch', () => {
  let indexUid: string;
  beforeAll(async () => {
    if (
      !host ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(host).hostname)
    )
      throw new Error('Coverage tests require a local engine');
    const sources = [
      ...[
        'channel',
        'audio/audio-raw',
        'cloud-media-relay/channel-media-relay',
        'video/camera-capture',
        'video/screencapture',
        'class-deviceinfo',
        'device-management/video-device',
      ].map((leaf) => ({
        url: `${native}/${leaf}`,
        source: `${native}/(current)/${leaf}`,
      })),
      {
        url: csharp,
        source: '/api-reference/rtc/csharp-windows/(current)/channel',
      },
      { url: rtm, source: rtm },
      { url: recording, source: recording },
    ];
    const records = await exportPublishedCnRecords({
      pages: sources.map(({ url }) => ({
        url,
        title: url.split('/').at(-1) ?? url,
      })),
      routes: sources.map(({ url, source }) => ({
        url,
        canonicalPath: url,
        markdownPath: `content/docs/zh-CN${source}.mdx`,
      })),
      readMarkdown: async (path) =>
        (await readFile(path, 'utf8')).replace(/^---\n[\s\S]*?\n---\n/, ''),
    });
    for (const path of [raw, relay]) {
      const source = await readFile(`content/docs/zh-CN${path}.mdx`, 'utf8');
      records.push(
        ...(await exportPublishedCnRecords({
          pages: [
            {
              url: path,
              title: path === raw ? '原始音频数据' : '跨频道媒体流转发',
            },
          ],
          routes: (['android', 'windows', 'unity', 'macos'] as const).map(
            (platform) => ({
              url: `${path}/${platform}`,
              canonicalPath: path,
              markdownPath: platform,
              platform,
              defaultPlatform: 'android',
            }),
          ),
          readMarkdown: async (platform) =>
            selectPlatformMarkdown(
              source,
              platform as 'android' | 'windows' | 'unity' | 'macos',
            ),
        })),
      );
    }
    indexUid = (
      await prepareSearchIndex({
        client: createSearchIndexClient({ host, writeKey: key }),
        indexUid: 'cn_cpp_coverage',
        records,
        revision: 'cpp-coverage-test',
      })
    ).stagedUid;
  }, 30_000);
  afterAll(async () => {
    if (host && indexUid) {
      const response = await fetch(`${host}/indexes/${indexUid}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!response.ok) throw new Error('Failed to remove coverage index');
      await createSearchIndexClient({ host, writeKey: key }).wait(
        (await response.json()).taskUid,
      );
    }
  });
  const search = async (q: string, platform: string, type = 'all') =>
    queryCnSearch(
      { host: host ?? '', indexUid, searchOnlyKey: key },
      parseSearchApiQuery(new URLSearchParams({ q, platform, type })),
    );
  const hits = (result: Awaited<ReturnType<typeof search>>) =>
    result.groups.flatMap((g) => g.sections);

  it.each(['client-cpp', 'cpp-all-platforms', 'windows'])(
    'finds native RTC overloads with %s',
    async (platform) => {
      const result = hits(await search('joinChannel', platform, 'api'));
      for (const n of ['1/2', '2/2'])
        expect(result).toContainEqual(
          expect.objectContaining({
            canonicalUrl: `${native}/channel`,
            sectionTitle: `joinChannel [${n}]`,
          }),
        );
      if (platform === 'windows')
        expect(result.some((h) => h.canonicalUrl === csharp)).toBe(true);
      else expect(result.some((h) => h.canonicalUrl === csharp)).toBe(false);
    },
  );
  it.each(['client-cpp', 'cpp-all-platforms', 'windows'])(
    'finds both native APIs and actual Windows guides with %s',
    async (platform) => {
      for (const [q, guide, reference] of [
        ['registerAudioFrameObserver', raw, `${native}/audio/audio-raw`],
        [
          'startOrUpdateChannelMediaRelay',
          relay,
          `${native}/cloud-media-relay/channel-media-relay`,
        ],
      ]) {
        const result = await search(q, platform);
        expect(result.groups.some((g) => g.pageUrl === reference)).toBe(true);
        const guides = hits(result).filter((h) => h.canonicalUrl === guide);
        expect(guides.length).toBeGreaterThan(0);
        expect(guides.every((h) => h.url.startsWith(`${guide}/windows#`))).toBe(
          true,
        );
        expect(
          guides.every((h) => h.platform?.includes('cpp-all-platforms')),
        ).toBe(true);
      }
    },
  );
  it('keeps mobile-only methods and overloads out of Windows', async () => {
    const mobile = hits(
      await search('setCameraStabilizationMode', 'windows', 'api'),
    );
    expect(
      mobile.some((h) => h.sectionTitle === 'setCameraStabilizationMode'),
    ).toBe(false);
    expect(
      hits(
        await search('setCameraStabilizationMode', 'cpp-all-platforms', 'api'),
      ).some((h) => h.sectionTitle === 'setCameraStabilizationMode'),
    ).toBe(true);
    const screen = hits(await search('startScreenCapture', 'windows', 'api'));
    expect(
      screen.some((h) => h.sectionTitle === 'startScreenCapture [1/2]'),
    ).toBe(false);
    expect(
      screen.some((h) => h.sectionTitle === 'startScreenCapture [2/2]'),
    ).toBe(true);
    for (const q of [
      'isCameraExposurePositionSupported',
      'isCameraAutoExposureFaceModeSupported',
      'setCameraTorchOn',
    ]) {
      expect(
        hits(await search(q, 'windows', 'api')).some(
          (h) => h.sectionTitle === q,
        ),
        q,
      ).toBe(false);
      expect(
        hits(await search(q, 'cpp-all-platforms', 'api')).some(
          (h) => h.sectionTitle === q,
        ),
        q,
      ).toBe(true);
    }
  });
  it('preserves the separate RTM and server filters', async () => {
    expect(
      hits(await search('RtmConfig', 'client-cpp', 'api')).some(
        (h) => h.canonicalUrl === rtm,
      ),
    ).toBe(true);
    expect(
      hits(await search('RtmConfig', 'cpp-all-platforms', 'api')).some(
        (h) => h.canonicalUrl === rtm,
      ),
    ).toBe(false);
    for (const platform of ['cpp', 'server-cpp']) {
      const result = hits(await search('joinChannel', platform, 'api'));
      expect(
        result.some(
          (h) =>
            h.canonicalUrl === recording && h.sectionTitle === 'joinChannel',
        ),
      ).toBe(true);
      expect(
        result.some(
          (h) =>
            h.canonicalUrl?.startsWith(native) || h.canonicalUrl === csharp,
        ),
      ).toBe(false);
    }
    for (const platform of ['client-cpp', 'cpp-all-platforms', 'windows'])
      expect(
        hits(await search('joinChannel', platform, 'api')).some(
          (h) => h.canonicalUrl === recording,
        ),
      ).toBe(false);
  });
});
