import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { englishIndexObjects } from '../../../scripts/search/english-index-objects';
import { buildAlgoliaContentDocsRecords } from './algolia-records.server';
import {
  englishAppleMemberUrl,
  publishedEnglishSdkHits,
} from './english-sdk-destinations';

const root = 'https://api-ref.agora.io/en/';
const rtc = { field: 'product', value: 'rtc' } as const;
function pageObjects(slug: string) {
  const url = '/en/realtime-media/rtc/reference/' + slug;
  const file =
    slug === 'release-notes' ? 'release-notes.mdx' : 'error-codes.md';
  const source = readFileSync(
    'content/docs/en/realtime-media/rtc/reference/' + file,
    'utf8',
  ).replace(/^---[\s\S]*?---\n/, '');
  return buildAlgoliaContentDocsRecords(
    [{ content: source, title: slug, url }],
    new Map([['en', new Map([[url, ['Reference']]])]]),
  ).flatMap(englishIndexObjects);
}
describe('English publication destinations', () => {
  it('tags the actual Web section and preserves shared-page grouping', () => {
    const objects = pageObjects('release-notes');
    for (const id of ['v470', 'vp9-codec']) {
      const matches = objects.filter((row) => row.section_id === id);
      expect(matches.length).toBeGreaterThan(0);
      for (const row of matches)
        expect(row).toMatchObject({
          page_id: 'docs:/en/realtime-media/rtc/reference/release-notes',
          url: '/en/realtime-media/rtc/reference/release-notes/web',
          platform: ['web'],
        });
    }
    expect(objects.find((r) => r.section_id === 'v470-1')?.platform).toEqual([
      'android',
    ]);
    expect(new Set(objects.map((r) => r.objectID)).size).toBe(objects.length);
  }, 30000);
  it('indexes standalone error-code cells in the owning section', () => {
    const objects = pageObjects('error-codes');
    for (const code of ['5', '109']) {
      const matches = objects.filter((row) => row.error_codes?.includes(code));
      expect(matches.map((r) => r.section_id)).toEqual(['common-error-codes']);
    }
  });
  it('limits verified platform candidates to the requested product and platform', async () => {
    const flutter = await publishedEnglishSdkHits(
      'adaptUpBandwidth',
      'flutter',
      rtc,
    );
    expect(flutter.map((hit) => hit.url)).toEqual([
      root +
        'video-sdk/flutter/6.x/API/enum_qualityadaptindication.html#:~:text=adaptUpBandwidth',
      root +
        'voice-sdk/flutter/6.x/API/enum_qualityadaptindication.html#:~:text=adaptUpBandwidth',
    ]);
    expect(
      await publishedEnglishSdkHits('adaptUpBandwidth', 'flutter', {
        field: 'product',
        value: 'im',
      }),
    ).toEqual([]);
    const windows = await publishedEnglishSdkHits(
      'addVideoWatermark',
      'windows',
      rtc,
    );
    expect(windows.map((r) => r.title)).toEqual([
      'addVideoWatermark [1/3]',
      'addVideoWatermark [2/3]',
      'addVideoWatermark [3/3]',
    ]);
    expect(
      windows.every(
        (r) => r.url.includes('/cpp/4.x/') && r.platform === 'windows',
      ),
    ).toBe(true);
  });
  it('only replaces AppleDoc page anchors that the published class actually declares', async () => {
    for (const product of ['voice-sdk', 'video-sdk']) {
      const url =
        root +
        product +
        '/ios/3.x/Classes/AgoraRtcLocalVideoStats.html#content';
      expect(await englishAppleMemberUrl(url, 'qualityAdaptIndication')).toBe(
        url.replace('#content', '#//api/name/qualityAdaptIndication'),
      );
      expect(await englishAppleMemberUrl(url, 'missingProperty')).toBe(url);
    }
  });
});
