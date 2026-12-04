import { describe, expect, it } from 'vitest';
import {
  englishAppleMemberUrl,
  publishedEnglishSdkHits,
} from './english-sdk-destinations';

describe('searching the published English SDK declarations', () => {
  it('resolves a qualified native enumerator from the shipping Windows declarations', async () => {
    const candidates = await publishedEnglishSdkHits(
      'AUDIO_SCENARIO_TYPE::AUDIO_SCENARIO_CHORUS',
      'windows',
    );
    expect(candidates.map((c) => c.url)).toEqual([
      'https://api-ref.agora.io/en/video-sdk/cpp/4.x/API/enum_audioscenariotype.html#:~:text=AUDIO_SCENARIO_CHORUS',
    ]);
    expect(
      await publishedEnglishSdkHits(
        'OtherType::AUDIO_SCENARIO_CHORUS',
        'windows',
      ),
    ).toEqual([]);
  });
  it('uses class ownership and call syntax, including overloads', async () => {
    const bare = await publishedEnglishSdkHits('addVideoWatermark', 'windows');
    expect(bare).toHaveLength(3);
    expect(
      await publishedEnglishSdkHits(
        'IRtcEngine::addVideoWatermark()',
        'windows',
      ),
    ).toEqual(bare);
    const unrelated = await publishedEnglishSdkHits(
      'OtherEngine::addVideoWatermark()',
      'windows',
    );
    expect(unrelated).toEqual([]);
  });
  it.each(['registerVideoEncodedFrameObserver', 'setExternalAudioSink'])(
    'resolves inherited navigation links to the actual IMediaEngine declaration for %s',
    async (method) => {
      const hits = await publishedEnglishSdkHits(
        'IMediaEngine::' + method + '()',
        'android',
      );
      expect(hits.map((hit) => hit.url)).toContain(
        'https://api-ref.agora.io/en/video-sdk/android/4.x/API/class_imediaengine.html#api_imediaengine_' +
          method.toLowerCase(),
      );
    },
  );
  it('keeps exact class/case and declared public field links', async () => {
    const found = await publishedEnglishSdkHits(
      'qualityAdaptIndication',
      'ios',
    );
    expect(found.every((c) => c.title === 'qualityAdaptIndication')).toBe(true);
    const unscoped = await publishedEnglishSdkHits('qualityAdaptIndication');
    expect(unscoped.every((c) => c.memberKind === 'member')).toBe(true);
    expect(found.length).toBeGreaterThan(0);
    expect(found[0].url).toContain('#//api/name/qualityAdaptIndication');
    expect(
      await englishAppleMemberUrl(
        found[0].url.split('#')[0] + '#content',
        'missing',
      ),
    ).toContain('#content');
    const page = await publishedEnglishSdkHits(
      'QualityAdaptIndication',
      'flutter',
    );
    expect(page.map((p) => p.title)).toContain('QualityAdaptIndication');
  });
  it('ranks a literal declaration ahead of other published binding aliases', async () => {
    const hits = await publishedEnglishSdkHits('FeatureType');
    expect(hits[0].title).toBe('FeatureType');
    expect(hits.map((hit) => hit.title)).toContain('EFEATURE_TYPE');
  });
  it('only repairs query-matching remote rows when the caller has resolved publications', async () => {
    const page =
      'https://api-ref.agora.io/en/video-sdk/ios/3.x/Classes/AgoraRtcLocalVideoStats.html#content';
    const field = 'qualityAdaptIndication';
    // This real field has a catalog record: falling back to another lookup
    // despite [] would change the URL and fetch an unrelated bucket.
    expect(await englishAppleMemberUrl(page, field, [])).toBe(page);
    const known = await publishedEnglishSdkHits(field, 'ios');
    expect(await englishAppleMemberUrl(page, field, known)).toBe(
      page.replace('#content', '#//api/name/' + field),
    );
  });
  it('looks up SDK names independently of prose, input spacing and case', async () => {
    expect(await publishedEnglishSdkHits('network quality')).toEqual([]);
    expect(await publishedEnglishSdkHits('camera', 'android')).toEqual([]);
    expect(await publishedEnglishSdkHits('Camera', 'flutter')).toEqual([]);
    expect(await publishedEnglishSdkHits('Deprecated', 'cpp')).toEqual([]);
    expect(await publishedEnglishSdkHits('Since', 'android')).toEqual([]);
    const original = await publishedEnglishSdkHits('joinChannel', 'android');
    expect(original.length).toBeGreaterThan(0);
    expect(await publishedEnglishSdkHits('join Channel', 'android')).toEqual(
      original,
    );
    expect(await publishedEnglishSdkHits('joinchannel', 'android')).toEqual(
      original,
    );
  });
  it('indexes DITA types and methods outside the RTC engine and their published product', async () => {
    const hit = await publishedEnglishSdkHits('AudioParams', 'android');
    expect(hit.some((x) => x.url.endsWith('/API/class_audioparams.html'))).toBe(
      true,
    );
    expect(
      await publishedEnglishSdkHits('AudioParams', 'android', {
        field: 'product',
        value: 'rtm',
      }),
    ).toEqual([]);
    const player = await publishedEnglishSdkHits(
      'IMediaPlayer::getDuration()',
      'cpp',
    );
    expect(
      player.some((x) => x.url.includes('/class_imediaplayer.html#')),
    ).toBe(true);
  });
});
