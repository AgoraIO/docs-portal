import { zhCNRtsaSdkDownloadPlatform } from './rtsa-sdk-downloads-data.zh-cn';
import type {
  SdkDownloadPlatform,
  SdkDownloadVersion,
} from './sdk-downloads-data';

const latestWebRtcSdkVersion: SdkDownloadVersion = {
  id: '4.25.0',
  label: '版本 4.25.0（最新）',
  downloadLink:
    'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_25_0_FULL.zip',
  packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.25.0',
  releaseDate: '2026 年 12 月 24 日',
};

const zhCNSdkDownloadSourcePlatforms: readonly SdkDownloadPlatform[] = [
  {
    id: 'android',
    label: 'Android',
    core: [
      {
        id: 'voice-sdk-android',
        label: '语音 SDK',
        info: '适用于语音通话、纯音频互动直播和纯音频极速直播的实时互动 SDK',
        versions: [
          {
            id: '4.7.1-voice-sdk-android',
            label: '版本 4.7.1（最新）',
            releaseDate: '2026 年 11 月 18 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.7.1_VOICE.zip',
            md5: 'ad3318830f59fe7343a0e4675d9e5853',
            packageSize:
              'armeabi-v7a 5.23 MB；arm64-v8a 5.79 MB；x86 5.55 MB；x86_64 5.41 MB',
            packageName: 'io.agora.rtc2.voice',
          },
          {
            id: '4.7.0-voice-sdk-android',
            label: '版本 4.7.0',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.7.0_VOICE.zip',
            md5: 'acb70a13f5e001e324cb33e46624edf8',
            packageSize:
              'armeabi-v7a 7.27 MB；arm64-v8a 7.82 MB；x86 7.67 MB；x86_64 7.49 MB',
            packageName: 'io.agora.rtc2.voice',
          },
          {
            id: '4.6.3-voice-sdk-android',
            label: '版本 4.6.3',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.6.3_VOICE.zip',
            md5: '2801dfea3c96a32e6aaaa354d819ec71',
            packageName: 'io.agora.rtc2.voice',
            packageManager:
              'https://central.sonatype.com/artifact/cn.shengwang.rtc/voice-sdk/4.6.3/aar',
            releaseDate: '2026 年 2 月 9 日',
          },
          {
            id: '4.4.1-voice-sdk-android',
            label: '版本 4.4.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.4.1_VOICE.zip',
            md5: '3e0982995f94b9b9247aa928b40f2ae7',
            packageSize:
              'armeabi-v7a 8.48 MB；arm64-v8a 9.99 MB；x86 10.56 MB；x86_64 10.27 MB',
            releaseDate: '2024 年 8 月 8 日',
            packageName: 'io.agora.rtc2',
          },
          {
            id: '4.6.2-voice-sdk-android',
            label: '版本 4.6.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.2_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.6.2/aar',
          },
          {
            id: '4.6.1-voice-sdk-android',
            label: '版本 4.6.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.1_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.6.1/aar',
          },
          {
            id: '4.6.0-voice-sdk-android',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.0_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.6.0/aar',
          },
          {
            id: '4.5.2-voice-sdk-android',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.2_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.5.2/aar',
          },
          {
            id: '4.5.1-voice-sdk-android',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.1_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.5.1/aar',
          },
          {
            id: '4.5.0-voice-sdk-android',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.0_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.5.0/aar',
          },
          {
            id: '4.4.0-voice-sdk-android',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.4.0_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.4.0/aar',
          },
          {
            id: '4.3.2-voice-sdk-android',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.3.2_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.3.2/aar',
          },
          {
            id: '4.3.1-voice-sdk-android',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.3.1_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.3.1/aar',
          },
          {
            id: '4.3.0-voice-sdk-android',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.3.0_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.3.0/aar',
          },
          {
            id: '4.2.6-voice-sdk-android',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.6_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.2.6/aar',
          },
          {
            id: '4.2.3-voice-sdk-android',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_rel.v4.2.3_53581_VOICE_20231008_1754_279680.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.2.3/aar',
          },
          {
            id: '4.2.2-voice-sdk-android',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.2_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.2.2/aar',
          },
          {
            id: '4.2.1-voice-sdk-android',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.1_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.2.1/aar',
          },
          {
            id: '4.2.0-voice-sdk-android',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.0_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.2.0/aar',
          },
          {
            id: '4.1.1-voice-sdk-android',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.1.1_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.1.1/aar',
          },
          {
            id: '4.1.0-voice-sdk-android',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_V4.1.0_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.1.0-1/aar',
          },
          {
            id: '4.0.1-voice-sdk-android',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.0.1_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/4.0.1/aar',
          },
          {
            id: '3.7.2.1-voice-sdk-android',
            label: '版本 3.7.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v3.7.2.1_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/3.7.1/aar',
          },
          {
            id: '3.7.2-voice-sdk-android',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_V3.7.2_VOICE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/voice-sdk/3.7.2/aar',
          },
        ],
      },
      {
        id: 'video-sdk-android',
        label: '视频 SDK',
        info: '适用于音视频通话、互动直播和极速直播的实时互动 SDK',
        versions: [
          {
            id: '4.7.1-video-sdk-android-full',
            label: '版本 4.7.1 Full（最新）',
            releaseDate: '2026 年 11 月 18 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.7.1_FULL.zip',
            md5: 'c3b3cbfae32ca1fe12d464e2577843b3',
            packageSize:
              'armeabi-v7a 15.26 MB；arm64-v8a 16.03 MB；x86 16.63 MB；x86_64 16.30 MB',
            packageName: 'io.agora.rtc2.video',
          },
          {
            id: '4.7.1-video-sdk-android-lite',
            label: '版本 4.7.1 Lite（最新）',
            releaseDate: '2026 年 11 月 18 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.7.1_LITE.zip',
            latestVariant: true,
            md5: 'f5a7e98abe8b10d3b013c8ead1dec286',
            packageSize:
              'armeabi-v7a 7.40 MB；arm64-v8a 8.07 MB；x86 8.12 MB；x86_64 7.97 MB',
            packageName: 'io.agora.rtc2.video',
          },
          {
            id: '4.7.0-video-sdk-android-full',
            label: '版本 4.7.0 Full',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.7.0_FULL.zip',
            md5: '867fb78c2eb1ec8ff02ba073a1fd2e1d',
            packageSize:
              'armeabi-v7a 16.55 MB；arm64-v8a 17.17 MB；x86 17.81 MB；x86_64 17.44 MB',
            packageName: 'io.agora.rtc2.video',
          },
          {
            id: '4.7.0-video-sdk-android-lite',
            label: '版本 4.7.0 Lite',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.7.0_LITE.zip',
            md5: 'b5bb69fa8c7e79bf939fe1caa1fd8f9c',
            packageSize:
              'armeabi-v7a 8.42 MB；arm64-v8a 9.02 MB；x86 9.08 MB；x86_64 8.92 MB',
            packageName: 'io.agora.rtc2.video',
          },
          {
            id: '4.6.3-video-sdk-android-full',
            label: '版本 4.6.3 Full',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.6.3_FULL.zip',
            md5: '70cb117df069f30501ca13f5147e3a99',
            packageName: 'io.agora.rtc2.video',
            packageManager:
              'https://central.sonatype.com/artifact/cn.shengwang.rtc/full-sdk/4.6.3/aar',
            releaseDate: '2026 年 2 月 9 日',
          },
          {
            id: '4.6.3-video-sdk-android-lite',
            label: '版本 4.6.3 Lite',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Android_v4.6.3_LITE.zip',
            md5: '00cb209f68c803e1aa17e8498efae94d',
            packageName: 'io.agora.rtc2.video',
            packageManager:
              'https://central.sonatype.com/artifact/cn.shengwang.rtc/lite-sdk/4.6.3/aar',
            releaseDate: '2026 年 2 月 9 日',
          },
          {
            id: '4.4.1-video-sdk-android-full',
            label: '版本 4.4.1 Full',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.4.1_FULL.zip',
            md5: '4d4fcfebad97ca79ff0420ed76d1caa9',
            packageSize:
              'armeabi-v7a 15.93 MB；arm64-v8a 17.91 MB；x86 20.38 MB；x86_64 19.24 MB',
            releaseDate: '2024 年 8 月 8 日',
            packageName: 'io.agora.rtc2',
          },
          {
            id: '4.6.3-video-sdk-android',
            label: '版本 4.6.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.3_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.6.3/aar',
          },
          {
            id: '4.6.2-video-sdk-android',
            label: '版本 4.6.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.2_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.6.2/aar',
          },
          {
            id: '4.6.2-video-sdk-android-lite',
            label: '版本 4.6.2 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.2_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.6.2/aar',
          },
          {
            id: '4.6.1-video-sdk-android',
            label: '版本 4.6.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.6.1/aar',
          },
          {
            id: '4.6.1-video-sdk-android-lite',
            label: '版本 4.6.1 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.1_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.6.1/aar',
          },
          {
            id: '4.6.0-video-sdk-android',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.0_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.6.0/aar',
          },
          {
            id: '4.6.0-video-sdk-android-lite',
            label: '版本 4.6.0 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.6.0_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.6.0/aar',
          },
          {
            id: '4.5.2-video-sdk-android',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.2_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.5.2/aar',
          },
          {
            id: '4.5.2-video-sdk-android-lite',
            label: '版本 4.5.2 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.2_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.5.2/aar',
          },
          {
            id: '4.5.1-video-sdk-android',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.5.1/aar',
          },
          {
            id: '4.5.1-video-sdk-android-lite',
            label: '版本 4.5.1 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.1_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.5.1/aar',
          },
          {
            id: '4.5.0-video-sdk-android',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.0_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.5.0/aar',
          },
          {
            id: '4.5.0-video-sdk-android-lite',
            label: '版本 4.5.0 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.5.0_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.5.0/aar',
          },
          {
            id: '4.4.1-video-sdk-android',
            label: '版本 4.4.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.4.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.4.1/aar',
          },
          {
            id: '4.4.1-video-sdk-android-lite',
            label: '版本 4.4.1 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.4.1_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.4.1/aar',
          },
          {
            id: '4.4.0-video-sdk-android',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.4.0_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.4.0/aar',
          },
          {
            id: '4.4.0-video-sdk-android-lite',
            label: '版本 4.4.0 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.4.0_LITE.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/lite-sdk/4.4.0/aar',
          },
          {
            id: '4.3.2-video-sdk-android',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.3.2_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.3.2/aar',
          },
          {
            id: '4.3.1-video-sdk-android',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.3.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.3.1/aar',
          },
          {
            id: '4.3.0-video-sdk-android',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.3.0_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.3.0/aar',
          },
          {
            id: '4.2.6-video-sdk-android',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.6_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.2.6/aar',
          },
          {
            id: '4.2.3-video-sdk-android',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_rel.v4.2.3_53580_FULL_20231008_1757_279679.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.2.3/aar',
          },
          {
            id: '4.2.2-video-sdk-android',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.2_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.2.2/aar',
          },
          {
            id: '4.2.1-video-sdk-android',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.2.1/aar',
          },
          {
            id: '4.2.0-video-sdk-android',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.2.0_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.2.0/aar',
          },
          {
            id: '4.1.1-video-sdk-android',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.1.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.1.1/aar',
          },
          {
            id: '4.1.0-video-sdk-android',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_V4.1.0_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.1.0/aar',
          },
          {
            id: '4.0.1-video-sdk-android',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.0.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/4.0.1/aar',
          },
          {
            id: '3.7.2.1-video-sdk-android',
            label: '版本 3.7.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v3.7.2.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/3.7.2.1/aar',
          },
          {
            id: '3.7.2-video-sdk-android',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_V3.7.2_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/3.7.2/aar',
          },
          {
            id: '3.7.1-video-sdk-android',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v3.7.1_FULL.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/full-sdk/3.7.1/aar',
          },
        ],
      },
      {
        id: 'rtm-sdk-android',
        label: 'Signaling SDK',
        info: '适用于低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.3.1-rtm-sdk-android',
            label: '版本 2.3.1（最新）',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_JAVA_SDK_for_Android_v2.3.1.zip',
            md5: '946c421df2b6248ab4b12b3ba6e7addf',
            packageName:
              'cn.shengwang.rtm:android-java / cn.shengwang.rtm:android-java-lite',
            releaseDate: '2026 年 11 月 17 日',
          },
          {
            id: '2.3.0-rtm-sdk-android',
            label: '版本 2.3.0',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_JAVA_SDK_for_Android_v2.3.0.zip',
            md5: '7f46400148ee312c1d1bd78f96efca0a',
            packageName:
              'cn.shengwang.rtm:android-java / cn.shengwang.rtm:android-java-lite',
            releaseDate: '2026 年 7 月 20 日',
          },
          {
            id: '2.2.8-rtm-sdk-android',
            label: '版本 2.2.8',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_JAVA_SDK_for_Android_v2.2.8.zip',
            md5: '2893634c7f24e4fc6945955f4753f13f',
            packageName: 'io.agora:agora-rtm',
            releaseDate: '2026 年 2 月 12 日',
          },
          {
            id: '2.2.6-rtm-sdk-android',
            label: '版本 2.2.6',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v2.2.6.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.2.6',
          },
          {
            id: '2.2.4-rtm-sdk-android',
            label: '版本 2.2.4',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v2.2.4.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.2.4',
          },
          {
            id: '2.2.2-rtm-sdk-android',
            label: '版本 2.2.2',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v2.2.2.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.2.2',
          },
          {
            id: '2.2.1-rtm-sdk-android',
            label: '版本 2.2.1',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v2.2.1.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.2.1',
          },
          {
            id: '2.1.12-rtm-sdk-android',
            label: '版本 2.1.12',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v2.1.12.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.1.12',
          },
          {
            id: '2.1.11-rtm-sdk-android',
            label: '版本 2.1.11',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v2.1.11.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.1.11',
          },
          {
            id: '2.1.10-rtm-sdk-android',
            label: '版本 2.1.10',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v2.1.10.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.1.10',
          },
          {
            id: '2.1.9-rtm-sdk-android',
            label: '版本 2.1.9',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v219.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.1.9',
          },
          {
            id: '2.1.7-rtm-sdk-android',
            label: '版本 2.1.7',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JAVA_SDK_for_Android_v217.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtm/rtm-sdk/2.1.7',
          },
          {
            id: '1.5.3-rtm-sdk-android',
            label: '版本 1.5.3',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Android_v1_5_3.zip',
          },
          {
            id: '1.5.2-rtm-sdk-android',
            label: '版本 1.5.2',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Android_v1_5_2.zip',
          },
          {
            id: '1.5.1-rtm-sdk-android',
            label: '版本 1.5.1',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Android_v1_5_1.zip',
          },
        ],
      },
      {
        id: 'chat-sdk-android',
        label: 'Chat SDK',
        info: 'SDK for Chat',
        versions: [
          {
            id: '1.3.2-chat-sdk-android',
            label: '版本 1.3.2 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_3_2.zip',
            packageManager:
              'https://search.maven.org/artifact/io.agora.rtc/chat-sdk/1.3.2/aar',
          },
          {
            id: '1.3.1-chat-sdk-android',
            label: '版本 1.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_3_1.zip',
            packageManager:
              'https://search.maven.org/artifact/io.agora.rtc/chat-sdk/1.3.1/aar',
          },
          {
            id: '1.3.0-chat-sdk-android',
            label: '版本 1.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_3_0.zip',
            packageManager:
              'https://search.maven.org/artifact/io.agora.rtc/chat-sdk/1.3.0/aar',
          },
          {
            id: '1.2.1-chat-sdk-android',
            label: '版本 1.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_2_1.zip',
            packageManager:
              'https://search.maven.org/artifact/io.agora.rtc/chat-sdk/1.2.1/aar',
          },
          {
            id: '1.2.0-chat-sdk-android',
            label: '版本 1.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_2_0.zip',
            packageManager:
              'https://search.maven.org/artifact/io.agora.rtc/chat-sdk/1.2.0/aar',
          },
          {
            id: '1.1.0-chat-sdk-android',
            label: '版本 1.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_1_0.zip',
            packageManager:
              'https://search.maven.org/artifact/io.agora.rtc/chat-sdk/1.1.0/aar',
          },
          {
            id: '1.0.9-chat-sdk-android',
            label: '版本 1.0.9',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_0_9.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/chat-sdk/1.0.9/aar',
          },
          {
            id: '1.0.8-chat-sdk-android',
            label: '版本 1.0.8',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_0_8.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/chat-sdk/1.0.8/aar',
          },
          {
            id: '1.0.7-chat-sdk-android',
            label: '版本 1.0.7',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_0_7.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/chat-sdk/1.0.7/aar',
          },
          {
            id: '1.0.6-chat-sdk-android',
            label: '版本 1.0.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_SDK_for_Android_v1_0_6.zip',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.rtc/chat-sdk/1.0.6/aar',
          },
        ],
      },
      {
        id: 'iot-sdk-android',
        label: 'IoT SDK',
        info: 'SDK for Embedded Devices',
        versions: [
          {
            id: 'Agora-RTSALite-LJAutRmAcAjCP-Android-v1.8.0',
            label: '版本 1.8.0 （最新）',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTSALite-LJAutRmAcAjCP-Android-v1.8.0-20230421_161341-262178.tgz',
          },
        ],
      },
      {
        id: 'mediaplayer-kit-android',
        label: 'Mediaplayer Kit SDK',
        info: 'SDK for Mediaplayer Kit',
        versions: [
          {
            id: '1.3.0-mediaplayer-kit-android',
            label: '版本 1.3.0 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Media_Player_for_Android_rel.v1.3.0_14564_ffmpeg_player_lite_20210723_1234.zip',
          },
        ],
      },
    ],
    addOns: [
      {
        id: 'interactive-whiteboard-android',
        label: '互动白板 SDK',
        info: 'SDK for Interactive Whiteboard',
        versions: [
          {
            id: '2.16.134-interactive-whiteboard-android',
            label: '版本 2.16.134（最新）',
            downloadLink:
              'https://github.com/netless-io/whiteboard-android/archive/refs/tags/2.16.134.zip',
            packageName: 'com.herewhite.sdk',
            releaseDate: '2026 年 10 月 21 日',
          },
          {
            id: '2.16.100-interactive-whiteboard-android',
            label: '版本 2.16.100',
            packageManager:
              'https://github.com/netless-io/whiteboard-android/releases/tag/2.16.100',
            downloadLink:
              'https://github.com/netless-io/whiteboard-android/archive/refs/tags/2.16.100.zip',
            md5: 'ecf0c9d1f35124d93264dc46810d3e28',
            packageName: 'com.herewhite.sdk',
            releaseDate: '2025 年 4 月 7 日',
          },
          {
            id: '2.16.86-interactive-whiteboard-android',
            label: '版本 2.16.86',
            packageManager:
              'https://github.com/netless-io/whiteboard-android/releases/tag/2.16.86',
          },
          {
            id: '2.16.81-interactive-whiteboard-android',
            label: '版本 2.16.81 ',
            packageManager:
              'https://github.com/netless-io/whiteboard-android/releases/tag/2.16.81',
          },
          {
            id: '2.16.59-interactive-whiteboard-android',
            label: '版本 2.16.59',
            packageManager:
              'https://github.com/netless-io/whiteboard-android/releases/tag/2.16.59',
          },
          {
            id: '2.16.100-interactive-whiteboard-android',
            label: '版本 2.16.100',
            downloadLink:
              'https://github.com/netless-io/whiteboard-android/archive/refs/tags/2.16.100.zip',
            md5: 'ecf0c9d1f35124d93264dc46810d3e28',
            packageName: 'com.herewhite.sdk',
            releaseDate: '2025 年 4 月 7 日',
          },
        ],
      },
      {
        id: 'fastboard-android',
        label: 'Interactive Whiteboard Fastboard',
        info: 'SDK for: Interactive Whiteboard Fastboard',
        versions: [
          {
            id: '1.8.2-fastboard-android',
            label: '版本 1.8.2（最新）',
            downloadLink:
              'https://github.com/netless-io/fastboard-android/archive/refs/tags/1.8.2.zip',
            packageName: 'io.agora.board.fast',
            releaseDate: '2026 年 9 月 28 日',
          },
          {
            id: '1.7.2-fastboard-android',
            label: '版本 1.7.2',
            releaseDate: '2025 年 7 月 11 日',
            packageManager:
              'https://github.com/netless-io/fastboard-android/releases/tag/1.7.2',
          },
          {
            id: '1.6.2-fastboard-android',
            label: '版本 1.6.2',
            packageManager:
              'https://github.com/netless-io/fastboard-android/releases/tag/1.6.2',
          },
          {
            id: '1.6.0-fastboard-android',
            label: '版本 1.6.0',
            packageManager:
              'https://github.com/netless-io/fastboard-android/releases/tag/1.6.0',
          },
          {
            id: '1.3.4-fastboard-android',
            label: '版本 1.3.4',
            packageManager:
              'https://github.com/netless-io/fastboard-android/releases/tag/1.3.4',
          },
          {
            id: '1.6.2-fastboard-android',
            label: '版本 1.6.2',
            downloadLink:
              'https://github.com/netless-io/fastboard-android/archive/refs/tags/1.6.2.zip',
            md5: '92a2240199faa74dc2bea46830623404',
            packageName: 'io.agora.board.fast',
            releaseDate: '2024 年 9 月 14 日',
          },
        ],
      },
      {
        id: 'flexible-classroom-sdk-android',
        label: '灵动课堂 SDK',
        info: '适用于教育场景和课堂 UI 定制的 Android SDK',
        versions: [
          {
            id: '2.8.101-flexible-classroom-sdk-android',
            label: '版本 2.8.101（最新）',
            downloadLink:
              'https://s01.oss.sonatype.org/content/repositories/releases/io/github/agoraio-community/AgoraClassSDK/2.8.101/AgoraClassSDK-2.8.101.aar',
            md5: '038bab8a382a76df6f597bf91965a534',
            packageName: 'io.agora.agoraclasssdk',
            packageManager:
              'gradle://io.github.agora-apaas/AgoraClassSDK/2.8.101',
          },
        ],
      },
      {
        id: 'cloud-scene-sdk-android',
        label: '云课堂 SDK',
        info: '适用于云课堂场景的 Android SDK',
        versions: [
          {
            id: '2.8.70-cloud-scene-sdk-android',
            label: '版本 2.8.70（最新）',
            packageManager:
              'gradle://io.github.agora-apaas/AgoraCloudScene/2.8.70',
          },
        ],
      },
      {
        id: 'meeting-sdk-android',
        label: '灵动会议 SDK',
        info: '适用于灵动会议场景的 Android SDK',
        versions: [
          {
            id: '3.1.0-meeting-sdk-android',
            label: '版本 3.1.0（最新）',
            packageManager:
              'https://central.sonatype.com/artifact/io.github.agora-apaas/FcrUIScene/3.1.0',
          },
        ],
      },
      {
        id: 'client-toolkit-sdk-android',
        label: '客户端组件 SDK',
        info: '用于在 Android 客户端集成对话式 AI 引擎能力的组件',
        versions: [
          {
            id: '2.9.0-client-toolkit-sdk-android',
            label: '版本 2.9.0（最新）',
            packageName: 'io.agora.agents:agora-agent-client-toolkit',
            packageManager:
              'https://central.sonatype.com/artifact/io.agora.agents/agora-agent-client-toolkit/2.9.0',
          },
        ],
      },
    ],
  },
  {
    id: 'ios',
    label: 'iOS',
    core: [
      {
        id: 'voice-sdk-ios',
        label: '语音 SDK',
        info: '适用于语音通话、纯音频互动直播和纯音频极速直播的实时互动 SDK',
        versions: [
          {
            id: '4.7.1-voice-sdk-ios',
            label: '版本 4.7.1（最新）',
            releaseDate: '2026 年 11 月 18 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.7.1_VOICE.zip',
            md5: 'afcb69331a575f86eb212494b13ca985',
            packageSize: '13.26 MB',
            packageName: 'AgoraRtcKit',
          },
          {
            id: '4.7.0-voice-sdk-ios',
            label: '版本 4.7.0',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.7.0_VOICE.zip',
            md5: 'db7fc92f1f56725758a5d71173e9fcab',
            packageSize: '13.15 MB',
            packageName: 'AgoraRtcKit',
          },
          {
            id: '4.6.2-voice-sdk-ios',
            label: '版本 4.6.2',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.6.2_VOICE.zip',
            md5: 'd1ef8c0f83ccea5110b8637d09357115',
            packageName: 'AgoraRtcKit',
            releaseDate: '2026 年 1 月 16 日',
          },
          {
            id: '4.4.0-voice-sdk-ios',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.4.0_VOICE.zip',
            md5: '5eeb612aed506daed4bd3c2cc2ee8c77',
            packageSize: '12.2 MB',
            releaseDate: '2024 年 8 月 5 日',
          },
          {
            id: '4.6.0-voice-sdk-ios',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.6.0_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.5.2-voice-sdk-ios',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.2_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.5.1-voice-sdk-ios',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.1_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.5.0-voice-sdk-ios',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.0_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.3.2-voice-sdk-ios',
            label: '版本 4.3.2 ',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.3.2_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.3.1-voice-sdk-ios',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.3.1_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.3.0-voice-sdk-ios',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.3.0_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.2.6-voice-sdk-ios',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.6_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.2.3-voice-sdk-ios',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_rel.v4.2.3_67502_VOICE_20231008_1754_279683.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.2.2-voice-sdk-ios',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.2_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.2.1-voice-sdk-ios',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.1_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.2.0-voice-sdk-ios',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.0_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.1.1-voice-sdk-ios',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.1.1_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.1.0-voice-sdk-ios',
            label: '版本 4.1.0 ',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_V4.1.0_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '4.0.1-voice-sdk-ios',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.0.1_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '3.7.2-voice-sdk-ios',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v3.7.2_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
          {
            id: '3.7.1-voice-sdk-ios',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v3.7.1_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_iOS',
          },
        ],
      },
      {
        id: 'video-sdk-ios',
        label: '视频 SDK',
        info: '适用于音视频通话、互动直播和极速直播的实时互动 SDK',
        versions: [
          {
            id: '4.7.1-video-sdk-ios-full',
            label: '版本 4.7.1 Full（最新）',
            releaseDate: '2026 年 11 月 18 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.7.1_FULL.zip',
            md5: 'e5e4c3f036426e251c2b3ed4feaaea1c',
            packageSize: '34.35 MB',
            packageName: 'AgoraRtcKit',
          },
          {
            id: '4.7.1-video-sdk-ios-lite',
            label: '版本 4.7.1 Lite（最新）',
            releaseDate: '2026 年 11 月 18 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.7.1_LITE.zip',
            latestVariant: true,
            md5: '9506b191ee9592a75bc8645577aa68ac',
            packageSize: '15.95 MB',
            packageName: 'AgoraRtcKit',
          },
          {
            id: '4.7.0-video-sdk-ios-full',
            label: '版本 4.7.0 Full',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.7.0_FULL.zip',
            md5: '044dafd641e8d44b9e2583c5481aeaa8',
            packageSize: '31.69 MB',
            packageName: 'AgoraRtcKit',
          },
          {
            id: '4.7.0-video-sdk-ios-lite',
            label: '版本 4.7.0 Lite',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.7.0_LITE.zip',
            md5: 'c29b295befc44fe4ab5023e166e93e41',
            packageSize: '14.97 MB',
            packageName: 'AgoraRtcKit',
          },
          {
            id: '4.6.2-video-sdk-ios-full',
            label: '版本 4.6.2 Full',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.6.2_FULL.zip',
            md5: '1752d1bd20ee99373fc6d811544c559f',
            packageName: 'AgoraRtcEngineKit',
            releaseDate: '2026 年 1 月 16 日',
          },
          {
            id: '4.6.2-video-sdk-ios-lite',
            label: '版本 4.6.2 Lite',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_iOS_v4.6.2_LITE.zip',
            md5: '15af353e5290ae883aa4ddde55a771a0',
            packageName: 'AgoraRtcEngineKit',
            releaseDate: '2026 年 1 月 16 日',
          },
          {
            id: '4.4.0-video-sdk-ios-full',
            label: '版本 4.4.0 Full',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.4.0_FULL.zip',
            md5: 'f13c0f11a91f9305f4af393e2945f0b4',
            packageSize: '24.7 MB',
            releaseDate: '2024 年 8 月 5 日',
          },
          {
            id: '4.6.2-video-sdk-ios',
            label: '版本 4.6.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.6.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.6.0-video-sdk-ios',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.6.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.6.0-video-sdk-ios-lite',
            label: '版本 4.6.0 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.6.0_LITE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraLite_iOS',
          },
          {
            id: '4.5.2-video-sdk-ios',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.5.2-video-sdk-ios-lite',
            label: '版本 4.5.2 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.2_LITE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraLite_iOS',
          },
          {
            id: '4.5.1-video-sdk-ios',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.5.1-video-sdk-ios-lite',
            label: '版本 4.5.1 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.1_LITE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraLite_iOS',
          },
          {
            id: '4.5.0-video-sdk-ios',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.5.0-video-sdk-ios-lite',
            label: '版本 4.5.0 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.5.0_LITE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraLite_iOS',
          },
          {
            id: '4.4.0-video-sdk-ios',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.4.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.4.0-video-sdk-ios-lite',
            label: '版本 4.4.0 Lite',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.4.0_LITE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraLite_iOS',
          },
          {
            id: '4.3.2-video-sdk-ios',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.3.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.3.1-video-sdk-ios',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.3.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.3.0-video-sdk-ios',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.3.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.2.6-video-sdk-ios',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.6_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.2.3-video-sdk-ios',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_rel.v4.2.3_67501_FULL_20231008_1801_279682.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.2.2-video-sdk-ios',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.2.1-video-sdk-ios',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.2.0-video-sdk-ios',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.2.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.1.1-video-sdk-ios',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.1.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.1.0-video-sdk-ios',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_V4.1.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '4.0.1-video-sdk-ios',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v4.0.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '3.7.2-video-sdk-ios',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v3.7.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
          {
            id: '3.7.1-video-sdk-ios',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_iOS_v3.7.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_iOS',
          },
        ],
      },
      {
        id: 'rtm-sdk-ios',
        label: 'Signaling SDK',
        info: '适用于低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.3.1-rtm-sdk-ios',
            label: '版本 2.3.1（最新）',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_OC_SDK_v2.3.1.zip',
            md5: 'b8d9b084375c9edfae866c2fd7c0a2ff',
            packageName: 'ShengWang-Rtm',
            releaseDate: '2026 年 11 月 17 日',
          },
          {
            id: '2.3.0-rtm-sdk-ios',
            label: '版本 2.3.0',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_OC_SDK_v2.3.0.zip',
            md5: '2f6c0c6ee5fdc5b714848b2106f1ead6',
            packageName: 'ShengWang-Rtm',
            releaseDate: '2026 年 7 月 20 日',
          },
          {
            id: '2.2.8-rtm-sdk-ios',
            label: '版本 2.2.8',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_OC_SDK_v2.2.8.zip',
            md5: '02e29fb1003a507702ea0ad9ad0e941b',
            packageName: 'AgoraRtm',
            releaseDate: '2026 年 2 月 12 日',
          },
          {
            id: '2.2.6-rtm-sdk-ios',
            label: '版本 2.2.6',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.6.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.2.4-rtm-sdk-ios',
            label: '版本 2.2.4',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.4.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.2.2-rtm-sdk-ios',
            label: '版本 2.2.2',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.2.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.2.1-rtm-sdk-ios',
            label: '版本 2.2.1',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.1.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.12-rtm-sdk-ios',
            label: '版本 2.1.12',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v2.1.12.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.11-rtm-sdk-ios',
            label: '版本 2.1.11',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v2.1.11.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.10-rtm-sdk-ios',
            label: '版本 2.1.10',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v2.1.10.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.9-rtm-sdk-ios',
            label: '版本 2.1.9',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v219.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.7-rtm-sdk-ios',
            label: '版本 2.1.7',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v217.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '1.5.1-rtm-sdk-ios',
            label: '版本 1.5.1',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_iOS_v1_5_1.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRTM_iOS',
          },
        ],
      },
      {
        id: 'chat-sdk-ios',
        label: 'Chat SDK',
        info: 'SDK for Chat',
        versions: [
          {
            id: '1.3.1-chat-sdk-ios',
            label: '版本 1.3.1 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraChat1_3_1.xcframework.zip',
            packageManager: 'https://github.com/AgoraIO/AgoraChat_iOS.git',
          },
          {
            id: '1.3.0-chat-sdk-ios',
            label: '版本 1.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraChat1_3_0.zip',
            packageManager: 'https://github.com/AgoraIO/AgoraChat_iOS.git',
          },
          {
            id: '1.2.0-chat-sdk-ios',
            label: '版本 1.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraChat1_2_0.xcframework.zip',
            packageManager: 'https://github.com/AgoraIO/AgoraChat_iOS.git',
          },
          {
            id: '1.1.0-chat-sdk-ios',
            label: '版本 1.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraChat1_1_0.xcframework.zip',
            packageManager: 'https://github.com/AgoraIO/AgoraChat_iOS.git',
          },
          {
            id: '1.0.9-chat-sdk-ios',
            label: '版本 1.0.9',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraChat1_0_9.xcframework.zip',
            packageManager: 'https://github.com/AgoraIO/AgoraChat_iOS.git',
          },
          {
            id: '1.0.8-chat-sdk-ios',
            label: '版本 1.0.8',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraChat_iOS_1_0_8.zip',
            packageManager: 'https://github.com/AgoraIO/AgoraChat_iOS.git',
          },
          {
            id: '1.0.7-chat-sdk-ios',
            label: '版本 1.0.7',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Chat_SDK_for_iOS_v1_0_7.zip',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.0.6-chat-sdk-ios',
            label: '版本 1.0.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_CHAT_Native_SDK_for_iOS_v1_0_6.zip',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
        ],
      },
      {
        id: 'mediaplayer-kit-ios',
        label: 'Mediaplayer Kit SDK',
        info: 'SDK for Mediaplayer Kit',
        versions: [
          {
            id: '1.3.0-mediaplayer-kit-ios',
            label: '版本 1.3.0 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Media_Player_for_iOS_rel.v1.3.0_53009_ffmpeg_player_lite_20210702_1606.zip',
          },
        ],
      },
    ],
    addOns: [
      {
        id: 'interactive-whiteboard-ios',
        label: '互动白板 SDK',
        info: 'SDK for Interactive Whiteboard',
        versions: [
          {
            id: '2.16.147-interactive-whiteboard-ios',
            label: '版本 2.16.147（最新）',
            downloadLink:
              'https://github.com/netless-io/Whiteboard-iOS/archive/refs/tags/2.16.147.zip',
            packageName: 'Whiteboard',
            releaseDate: '2026 年 10 月 21 日',
          },
          {
            id: '2.16.112-interactive-whiteboard-ios',
            label: '版本 2.16.112',
            packageManager:
              'https://github.com/netless-io/Whiteboard-iOS/releases/tag/2.16.112',
            downloadLink:
              'https://github.com/netless-io/Whiteboard-iOS/archive/refs/tags/2.16.112.zip',
            md5: '5446cb723f59e7626db8ec1472ec6dc8',
            packageName: 'Whiteboard',
            releaseDate: '2025 年 4 月 7 日',
          },
          {
            id: '2.16.95-interactive-whiteboard-ios',
            label: '版本 2.16.95',
            packageManager:
              'https://github.com/netless-io/Whiteboard-iOS/releases/tag/2.16.95',
          },
          {
            id: '2.16.88-interactive-whiteboard-ios',
            label: '版本 2.16.88',
            packageManager:
              'https://github.com/netless-io/Whiteboard-iOS/releases/tag/2.16.88',
          },
          {
            id: '2.16.62-interactive-whiteboard-ios',
            label: '版本 2.16.62',
            packageManager:
              'https://github.com/netless-io/Whiteboard-iOS/releases/tag/2.16.62',
          },
          {
            id: '2.16.112-interactive-whiteboard-ios',
            label: '版本 2.16.112',
            downloadLink:
              'https://github.com/netless-io/Whiteboard-iOS/archive/refs/tags/2.16.112.zip',
            md5: '5446cb723f59e7626db8ec1472ec6dc8',
            packageName: 'Whiteboard',
            releaseDate: '2025 年 4 月 7 日',
          },
        ],
      },
      {
        id: 'fastboard-ios',
        label: 'Interactive Whiteboard Fastboard',
        info: 'SDK for: Interactive Whiteboard Fastboard',
        versions: [
          {
            id: '1.4.6-fastboard-ios',
            label: '版本 1.4.6（最新）',
            downloadLink:
              'https://github.com/netless-io/fastboard-iOS/archive/refs/tags/1.4.6.zip',
            packageName: 'Fastboard',
            releaseDate: '2026 年 9 月 28 日',
          },
          {
            id: '1.4.2-fastboard-ios',
            label: '版本 1.4.2',
            packageManager:
              'https://github.com/netless-io/fastboard-iOS/releases/tag/1.4.2',
            downloadLink:
              'https://github.com/netless-io/fastboard-iOS/archive/refs/tags/1.4.2.zip',
            md5: 'b6366d11ab62b055b1ccd055290111e2',
            packageName: 'Fastboard',
            releaseDate: '2024 年 9 月 14 日',
          },
          {
            id: '1.4.0-fastboard-ios',
            label: '版本 1.4.0',
            packageManager:
              'https://github.com/netless-io/fastboard-iOS/releases/tag/1.4.0',
          },
          {
            id: '1.2.2-fastboard-ios',
            label: '版本 1.2.2',
            packageManager:
              'https://github.com/netless-io/fastboard-iOS/releases/tag/1.2.2',
          },
          {
            id: '1.4.2-fastboard-ios',
            label: '版本 1.4.2',
            downloadLink:
              'https://github.com/netless-io/fastboard-iOS/archive/refs/tags/1.4.2.zip',
            md5: 'b6366d11ab62b055b1ccd055290111e2',
            packageName: 'Fastboard',
            releaseDate: '2024 年 9 月 14 日',
          },
        ],
      },
      {
        id: 'flexible-classroom-sdk-ios',
        label: '灵动课堂 SDK',
        info: '适用于教育场景和课堂 UI 定制的 iOS SDK',
        versions: [
          {
            id: '2.8.101-flexible-classroom-sdk-ios',
            label: '版本 2.8.101（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraClassroomSDK_iOS_2.8.101.zip',
            md5: '15a5ee34e88dbd1e8b096085212d7c8b',
            packageName: 'AgoraClassroomSDK_iOS',
          },
        ],
      },
      {
        id: 'proctor-sdk-ios',
        label: '灵动监考 SDK',
        info: '适用于监考场景的 iOS SDK',
        versions: [
          {
            id: '1.0.2-proctor-sdk-ios',
            label: '版本 1.0.2（最新）',
            packageManager: 'cocoapods://AgoraProctorSDK?version=1.0.2',
          },
        ],
      },
      {
        id: 'meeting-sdk-ios',
        label: '灵动会议 SDK',
        info: '适用于灵动会议场景的 iOS SDK',
        versions: [
          {
            id: '3.1.0-meeting-sdk-ios',
            label: '版本 3.1.0（最新）',
            packageManager:
              'https://github.com/CocoaPods/Specs/blob/master/Specs/0/7/4/FcrUIScene/3.1.0/FcrUIScene.podspec.json',
          },
        ],
      },
      {
        id: 'client-toolkit-sdk-ios',
        label: '客户端组件 SDK',
        info: '用于在 iOS 客户端集成对话式 AI 引擎能力的组件',
        versions: [
          {
            id: '2.9.0-client-toolkit-sdk-ios',
            label: '版本 2.9.0（最新）',
            packageName: 'agent-client-toolkit-swift',
            packageManager:
              'https://github.com/CocoaPods/Specs/blob/master/Specs/0/9/0/agent-client-toolkit-swift/2.9.0/agent-client-toolkit-swift.podspec.json',
          },
        ],
      },
    ],
  },
  {
    id: 'web',
    label: 'Web',
    core: [
      {
        id: 'video-sdk-web',
        label: '视频 SDK',
        info: '适用于 Web 端音视频通话、互动直播和极速直播的实时互动 SDK',
        versions: [
          {
            ...latestWebRtcSdkVersion,
            id: `${latestWebRtcSdkVersion.id}-video-sdk-web`,
          },
          {
            id: '4.24.10-video-sdk-web',
            label: '版本 4.24.10',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_10_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.10',
            releaseDate: '2026 年 11 月 16 日',
          },
          {
            id: '4.24.6-video-sdk-web',
            label: '版本 4.24.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_6_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.6',
            releaseDate: '2026 年 7 月 13 日',
          },
          {
            id: '4.24.5-video-sdk-web',
            label: '版本 4.24.5',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_5_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.5',
            releaseDate: '2026 年 6 月 24 日',
          },
          {
            id: '4.8.0-video-sdk-web',
            label: '版本 4.8.0',
            downloadLink:
              'https://download.agora.io/sdk/release/AgoraRTC_N-4.8.0.js',
          },
          {
            id: '4.24.4-video-sdk-web',
            label: '版本 4.24.4',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_4_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.4',
          },
          {
            id: '4.24.3-video-sdk-web',
            label: '版本 4.24.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_3_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.3',
          },
          {
            id: '4.24.2-video-sdk-web',
            label: '版本 4.24.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_2_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.2',
          },
          {
            id: '4.24.1-video-sdk-web',
            label: '版本 4.24.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_1_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.1',
          },
          {
            id: '4.24.0-video-sdk-web',
            label: '版本 4.24.0 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.4-video-sdk-web',
            label: '版本 4.23.4',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_4_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.3-video-sdk-web',
            label: '版本 4.23.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_3_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.2-video-sdk-web',
            label: '版本 4.23.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.1-video-sdk-web',
            label: '版本 4.23.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.0-video-sdk-web',
            label: '版本 4.23.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.22.2-video-sdk-web',
            label: '版本 4.22.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_22_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.22.1-video-sdk-web',
            label: '版本 4.22.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_22_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.22.0-video-sdk-web',
            label: '版本 4.22.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_22_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.21.0-video-sdk-web',
            label: '版本 4.21.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_21_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.20.2-video-sdk-web',
            label: '版本 4.20.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_20_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.20.1-video-sdk-web',
            label: '版本 4.20.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_20_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.20.0-video-sdk-web',
            label: '版本 4.20.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_20_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.3-video-sdk-web',
            label: '版本 4.19.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_3_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.2-video-sdk-web',
            label: '版本 4.19.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.1-video-sdk-web',
            label: '版本 4.19.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.0-video-sdk-web',
            label: '版本 4.19.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.3-video-sdk-web',
            label: '版本 4.18.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_3_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.2-video-sdk-web',
            label: '版本 4.18.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.1-video-sdk-web',
            label: '版本 4.18.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.0-video-sdk-web',
            label: '版本 4.18.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.17.2-video-sdk-web',
            label: '版本 4.17.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_17_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.17.1-video-sdk-web',
            label: '版本 4.17.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_17_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.17.0-video-sdk-web',
            label: '版本 4.17.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_17_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.16.1-video-sdk-web',
            label: '版本 4.16.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_16_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.16.0-video-sdk-web',
            label: '版本 4.16.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_16_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.15.1-video-sdk-web',
            label: '版本 4.15.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_15_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.15.0-video-sdk-web',
            label: '版本 4.15.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_15_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.14.2-video-sdk-web',
            label: '版本 4.14.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_14_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.14.1-video-sdk-web',
            label: '版本 4.14.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_14_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.14.0-video-sdk-web',
            label: '版本 4.14.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_14_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
        ],
      },
      {
        id: 'rtm-sdk-web',
        label: 'Signaling SDK',
        info: '适用于低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.3.0-rtm-sdk-web',
            label: '版本 2.3.0（最新）',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.3.0.zip',
            md5: '13f63c0322c49b1edd3f7a0e2c8c89fc',
            packageName: 'agora-rtm',
            packageManager: 'https://www.npmjs.com/package/agora-rtm',
            releaseDate: '2026 年 8 月 10 日',
          },
          {
            id: '2.2.4-rtm-sdk-web',
            label: '版本 2.2.4',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.2.4.zip',
            md5: '6043262f5e5999a06e12d83c3c40a943',
            packageName: 'agora-rtm',
            packageManager: 'https://www.npmjs.com/package/agora-rtm',
            releaseDate: '2026 年 4 月 13 日',
          },
          {
            id: '2.2.4-signaling-sdk-web',
            label: '版本 2.2.4',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.2.4.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.2.4',
          },
          {
            id: '2.2.3-signaling-sdk-web',
            label: '版本 2.2.3',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.2.3.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.2.3',
          },
          {
            id: '2.2.2-signaling-sdk-web',
            label: '版本 2.2.2',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.2.2.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.2.2',
          },
          {
            id: '2.2.1-signaling-sdk-web',
            label: '版本 2.2.1',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.2.1.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.2.1',
          },
          {
            id: '2.2.0-signaling-sdk-web',
            label: '版本 2.2.0',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.2.0.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.2.0',
          },
          {
            id: '2.1.10-signaling-sdk-web',
            label: '版本 2.1.10',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.1.10.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.1.10',
          },
          {
            id: '2.1.9-signaling-sdk-web',
            label: '版本 2.1.9',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v2.1.9.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.1.9',
          },
          {
            id: '2.1.7-signaling-sdk-web',
            label: '版本 2.1.7',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v217.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.1.7',
          },
          {
            id: '2.1.5-signaling-sdk-web',
            label: '版本 2.1.5',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_JavaScript_SDK_for_Web_v215.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtm-sdk/v/2.1.5',
          },
          {
            id: '1.5.1-rtm-sdk-web',
            label: '版本 1.5.1',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Web_v1.5.1.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtm-sdk',
          },
        ],
      },
      {
        id: 'voice-sdk-web',
        label: '语音 SDK',
        info: 'SDK for Voice Calling, Interactive Live Streaming (voice only), and Broadcast Streaming (voice only)',
        versions: [
          {
            ...latestWebRtcSdkVersion,
            id: `${latestWebRtcSdkVersion.id}-voice-sdk-web`,
          },
          {
            id: '4.24.10-voice-sdk-web',
            label: '版本 4.24.10',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_10_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.10',
            releaseDate: '2026 年 11 月 16 日',
          },
          {
            id: '4.24.6-voice-sdk-web',
            label: '版本 4.24.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_6_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.6',
            releaseDate: '2026 年 7 月 13 日',
          },
          {
            id: '4.24.5-voice-sdk-web',
            label: '版本 4.24.5',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_5_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.5',
          },
          {
            id: '4.24.3-voice-sdk-web',
            label: '版本 4.24.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_3_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.3',
          },
          {
            id: '4.24.2-voice-sdk-web',
            label: '版本 4.24.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_2_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.2',
          },
          {
            id: '4.24.1-voice-sdk-web',
            label: '版本 4.24.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_1_FULL.zip',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-sdk-ng/v/4.24.1',
          },
          {
            id: '4.24.0-voice-sdk-web',
            label: '版本 4.24.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_24_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.4-voice-sdk-web',
            label: '版本 4.23.4',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_4_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.3-voice-sdk-web',
            label: '版本 4.23.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_3_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.2-voice-sdk-web',
            label: '版本 4.23.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.1-voice-sdk-web',
            label: '版本 4.23.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.23.0-voice-sdk-web',
            label: '版本 4.23.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_23_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.22.2-voice-sdk-web',
            label: '版本 4.22.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_22_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.22.1-voice-sdk-web',
            label: '版本 4.22.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_22_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.22.0-voice-sdk-web',
            label: '版本 4.22.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_22_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.21.2-voice-sdk-web',
            label: '版本 4.21.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_21_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.20.2-voice-sdk-web',
            label: '版本 4.20.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_20_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.20.1-voice-sdk-web',
            label: '版本 4.20.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_20_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.20.0-voice-sdk-web',
            label: '版本 4.20.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_20_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.3-voice-sdk-web',
            label: '版本 4.19.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_3_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.2-voice-sdk-web',
            label: '版本 4.19.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.1-voice-sdk-web',
            label: '版本 4.19.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.19.0-voice-sdk-web',
            label: '版本 4.19.0 ',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_19_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.3-voice-sdk-web',
            label: '版本 4.18.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_3_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.2-voice-sdk-web',
            label: '版本 4.18.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.1-voice-sdk-web',
            label: '版本 4.18.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.18.0-voice-sdk-web',
            label: '版本 4.18.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_18_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.17.2-voice-sdk-web',
            label: '版本 4.17.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_17_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.17.1-voice-sdk-web',
            label: '版本 4.17.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_17_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.17.0-voice-sdk-web',
            label: '版本 4.17.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_17_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.16.1-voice-sdk-web',
            label: '版本 4.16.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_16_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.16.0-voice-sdk-web',
            label: '版本 4.16.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_16_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.15.1-voice-sdk-web',
            label: '版本 4.15.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_15_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.15.0-voice-sdk-web',
            label: '版本 4.15.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_15_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.14.2-voice-sdk-web',
            label: '版本 4.14.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_14_2_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.14.1-voice-sdk-web',
            label: '版本 4.14.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_14_1_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
          {
            id: '4.14.0-voice-sdk-web',
            label: '版本 4.14.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_14_0_FULL.zip',
            packageManager: 'https://www.npmjs.com/package/agora-rtc-sdk-ng',
          },
        ],
      },
      {
        id: 'chat-sdk-web',
        label: 'Chat SDK',
        info: 'SDK for: Chat',
        versions: [
          {
            id: '1.3.1-chat-sdk-web',
            label: '版本 1.3.1 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-chat-1.3.1.zip',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.3.0-chat-sdk-web',
            label: '版本 1.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-chat-1.3.0.zip',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.2.0-chat-sdk-web',
            label: '版本 1.2.0',
            downloadLink:
              'https://downloadsdk.easemob.com/downloads/AgoraChat/Web/agora-chat-sdk/agora-chat-1.2.0.zip',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.1.0-chat-sdk-web',
            label: '版本 1.1.0',
            downloadLink:
              'https://downloadsdk.easemob.com/downloads/AgoraChat/Web/agora-chat-sdk/agora-chat-1.1.0.zip',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.0.8-chat-sdk-web',
            label: '版本 1.0.8',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.0.7-chat-sdk-web',
            label: '版本 1.0.7',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.0.6-chat-sdk-web',
            label: '版本 1.0.6',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
          {
            id: '1.0.5-chat-sdk-web',
            label: '版本 1.0.5',
            packageManager: 'https://www.npmjs.com/package/agora-chat',
          },
        ],
      },
    ],
    addOns: [
      {
        id: 'interactive-whiteboard-web',
        label: '互动白板 SDK',
        info: 'SDK for: Interactive Whiteboard',
        versions: [
          {
            id: '2.16.59-interactive-whiteboard-web',
            label: '版本 2.16.59（最新）',
            packageManager:
              'https://www.npmjs.com/package/white-web-sdk/v/2.16.59',
            releaseDate: '2026 年 10 月 10 日',
          },
          {
            id: '2.16.53-interactive-whiteboard-web',
            label: '版本 2.16.53',
            packageManager:
              'https://www.npmjs.com/package/white-web-sdk/v/2.16.53',
          },
          {
            id: '2.16.51-interactive-whiteboard-web',
            label: '版本 2.16.51',
            packageManager:
              'https://www.npmjs.com/package/white-web-sdk/v/2.16.51',
          },
          {
            id: '2.16.49-interactive-whiteboard-web',
            label: '版本 2.16.49',
            packageManager:
              'https://www.npmjs.com/package/white-web-sdk/v/2.16.49',
          },
          {
            id: '2.16.43-interactive-whiteboard-web',
            label: '版本 2.16.43',
            packageManager:
              'https://www.npmjs.com/package/white-web-sdk/v/2.16.43',
          },
          {
            id: 'white-web-sdk',
            label: 'npm 包',
            packageName: 'white-web-sdk',
            packageManager: 'https://www.npmjs.com/package/white-web-sdk',
            releaseDate: '2025 年 4 月 7 日',
          },
        ],
      },
      {
        id: 'fastboard-web',
        label: 'Interactive Whiteboard Fastboard',
        info: 'SDK for: Interactive Whiteboard Fastboard',
        versions: [
          {
            id: '1.1.10-fastboard-web',
            label: '版本 1.1.10（最新）',
            downloadLink:
              'https://github.com/netless-io/fastboard/archive/refs/tags/v1.1.10.zip',
            releaseDate: '2026 年 10 月 12 日',
          },
          {
            id: '1.1.0-interactive-whiteboard-web',
            label: '版本 1.1.0',
            releaseDate: '2025 年 7 月 11 日',
            packageManager:
              'https://www.npmjs.com/package/@netless/fastboard/v/1.1.0',
          },
          {
            id: '1.0.0-interactive-whiteboard-web',
            label: '版本 1.0.0',
            packageManager:
              'https://www.npmjs.com/package/@netless/fastboard/v/1.0.0',
          },
          {
            id: '0.3.10-interactive-whiteboard-web',
            label: '版本 0.3.10',
            packageManager:
              'https://www.npmjs.com/package/@netless/fastboard/v/0.3.10',
          },
          {
            id: '0.3.8-interactive-whiteboard-web',
            label: '版本 0.3.8',
            packageManager:
              'https://www.npmjs.com/package/@netless/fastboard/v/0.3.8',
          },
          {
            id: 'fastboard-web',
            label: 'GitHub 源码',
            downloadLink: 'https://github.com/netless-io/fastboard',
            releaseDate: '2024 年 12 月 12 日',
          },
        ],
      },
      {
        id: 'flexible-classroom-sdk-web',
        label: '灵动课堂 SDK',
        info: '适用于教育场景默认 UI 的 Web SDK',
        versions: [
          {
            id: '2.9.40-flexible-classroom-sdk-web',
            label: '版本 2.9.40（最新）',
            downloadLink:
              'https://download.agora.io/edu-apaas/release/edu_sdk@2.9.40.bundle.js',
            packageManager: 'npm://agora-classroom-sdk?version=2.9.40',
          },
        ],
      },
      {
        id: 'proctor-sdk-web',
        label: '灵动监考 SDK',
        info: '适用于监考场景默认 UI 的 Web SDK',
        versions: [
          {
            id: '1.0.40-proctor-sdk-web',
            label: '版本 1.0.40（最新）',
            downloadLink:
              'https://download.agora.io/edu-apaas/release/proctor_sdk@1.0.40.bundle.js',
            packageManager: 'npm://agora-proctor-sdk?version=1.0.40',
          },
        ],
      },
      {
        id: 'cloud-scene-sdk-web',
        label: '云课堂 SDK',
        info: '适用于云课堂场景默认 UI 的 Web SDK',
        versions: [
          {
            id: '1.0.40-cloud-scene-sdk-web',
            label: '版本 1.0.40（最新）',
            downloadLink:
              'https://download.agora.io/edu-apaas/release/scene_sdk@1.0.40.bundle.js',
            packageManager: 'npm://fcr-ui-scene?version=1.0.40',
          },
        ],
      },
      {
        id: 'client-toolkit-sdk-web',
        label: '客户端组件 SDK',
        info: '用于在 Web 客户端集成对话式 AI 引擎能力的组件',
        versions: [
          {
            id: '2.9.0-client-toolkit-sdk-web',
            label: '版本 2.9.0（最新）',
            packageName: 'agora-agent-client-toolkit',
            packageManager:
              'https://www.npmjs.com/package/agora-agent-client-toolkit/v/2.9.0',
          },
        ],
      },
    ],
  },
  {
    id: 'react-js',
    label: 'React',
    core: [
      {
        id: 'video-sdk-react-js',
        label: '视频 SDK',
        info: '适用于 React 应用的实时互动 SDK 封装',
        versions: [
          {
            id: '2.5.1-video-sdk-react-js',
            label: '版本 2.5.1（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-rtc-react.2.5.1.js',
            releaseDate: '2025 年 12 月 17 日',
          },
          {
            id: '2.5.0-video-sdk-react-js',
            label: '版本 2.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-rtc-react.2.5.0.js',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.5.0',
          },
          {
            id: '2.4.0-video-sdk-react-js',
            label: '版本 2.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-rtc-react.2.4.0.js',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.4.0',
          },
          {
            id: '2.3.0-video-sdk-react-js',
            label: '版本 2.3.0',
            downloadLink: 'https://unpkg.com/agora-rtc-react@2.3.0/dist/',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.3.0',
          },
          {
            id: '2.2.0-video-sdk-react-js',
            label: '版本 2.2.0',
            downloadLink: 'https://unpkg.com/agora-rtc-react@2.2.0/dist/',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.2.0',
          },
          {
            id: '2.1.0-video-sdk-react-js',
            label: '版本 2.1.0',
            downloadLink: 'https://unpkg.com/agora-rtc-react@2.1.0/dist/',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.1.0',
          },
          {
            id: '2.0.0-video-sdk-react-js',
            label: '版本 2.0.0',
            downloadLink: 'https://unpkg.com/agora-rtc-react@2.0.0/dist/',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.0.0',
          },
        ],
      },
      {
        id: 'voice-sdk-react-js',
        label: '语音 SDK',
        info: 'SDK for: Voice Calling',
        versions: [
          {
            id: '2.5.1-voice-sdk-react-js',
            label: '版本 2.5.1 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-rtc-react.2.5.1.js',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.5.1',
            releaseDate: '2025 年 12 月 17 日',
          },
          {
            id: '2.5.0-voice-sdk-react-js',
            label: '版本 2.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-rtc-react.2.5.0.js',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.5.0',
          },
          {
            id: '2.4.0-voice-sdk-react-js',
            label: '版本 2.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora-rtc-react.2.4.0.js',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.4.0',
          },
          {
            id: '2.3.0-voice-sdk-react-js',
            label: '版本 2.3.0',
            downloadLink: 'https://unpkg.com/agora-rtc-react@2.3.0/dist/',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.3.0',
          },
          {
            id: '2.2.0-voice-sdk-react-js',
            label: '版本 2.2.0 ',
            downloadLink: 'https://unpkg.com/agora-rtc-react@2.2.0/dist/',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.2.0',
          },
          {
            id: '2.1.0-voice-sdk-react-js',
            label: '版本 2.1.0',
            downloadLink: 'https://unpkg.com/agora-rtc-react@2.1.0/dist/',
            packageManager:
              'https://www.npmjs.com/package/agora-rtc-react/v/2.1.0',
          },
        ],
      },
    ],
  },
  {
    id: 'windows',
    label: 'Windows',
    core: [
      {
        id: 'video-sdk-windows',
        label: '视频 SDK',
        info: '适用于 Windows 端音视频通话、互动直播和极速直播的实时互动 SDK',
        versions: [
          {
            id: '4.7.0-video-sdk-windows',
            label: '版本 4.7.0（最新）',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Windows_v4.7.0_FULL.zip',
          },
          {
            id: '4.6.2-video-sdk-windows',
            label: '版本 4.6.2',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Windows_v4.6.2_FULL.zip',
            releaseDate: '2026 年 1 月 16 日',
          },
          {
            id: '4.6.0-video-sdk-windows',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.6.0_FULL.zip',
          },
          {
            id: '4.5.2-video-sdk-windows',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.5.2_FULL.zip',
          },
          {
            id: '4.5.1-video-sdk-windows',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.5.1_FULL.zip',
          },
          {
            id: '4.5.0-video-sdk-windows',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.5.0_FULL.zip',
          },
          {
            id: '4.4.0-video-sdk-windows',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.4.0_FULL.zip',
          },
          {
            id: '4.3.2-video-sdk-windows',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.3.2_FULL.zip',
          },
          {
            id: '4.3.1-video-sdk-windows',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.3.1_FULL.zip',
          },
          {
            id: '4.3.0-video-sdk-windows',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.3.0_FULL.zip',
          },
          {
            id: '4.2.6-video-sdk-windows',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.6_FULL.zip',
          },
          {
            id: '4.2.3-video-sdk-windows',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_rel.v4.2.3_22131_FULL_20231008_1750_279678.zip',
          },
          {
            id: '4.2.2-video-sdk-windows',
            label: '版本 4.2.2 ',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.2_FULL.zip',
          },
          {
            id: '4.2.1-video-sdk-windows',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.1_FULL.zip',
          },
          {
            id: '4.2.0-video-sdk-windows',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.0_FULL.zip',
          },
          {
            id: '4.1.1-video-sdk-windows',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.1.1_FULL.zip',
          },
          {
            id: '4.1.0-video-sdk-windows',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_V4.1.0_FULL.zip',
          },
          {
            id: '4.0.1-video-sdk-windows',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.0.1_FULL.zip',
          },
          {
            id: 'windows-cpp-3.7.2-video-sdk-windows',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_V3.7.2_FULL.zip',
          },
          {
            id: 'windows-cpp-3.7.1-video-sdk-windows',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v3.7.1_FULL.zip',
          },
        ],
      },
      {
        id: 'rtm-sdk-windows',
        label: 'Signaling SDK',
        info: '适用于低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.3.1-rtm-sdk-windows',
            label: '版本 2.3.1（最新）',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_C%2B%2B_SDK_for_Windows_v2.3.1.zip',
            md5: 'eea16c715bb69b49708220f70879c19a',
            packageName: 'libagora_rtm_sdk',
            releaseDate: '2026 年 11 月 17 日',
          },
          {
            id: '2.3.0-rtm-sdk-windows',
            label: '版本 2.3.0',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_C%2B%2B_SDK_for_Windows_v2.3.0.zip',
            md5: 'f7376f0ebc759f5d33c3c66102f2ca28',
            packageName: 'libagora_rtm_sdk',
            releaseDate: '2026 年 7 月 20 日',
          },
          {
            id: '2.2.8-rtm-sdk-windows',
            label: '版本 2.2.8',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_C%2B%2B_SDK_for_Windows_v2.2.8.zip',
            md5: 'b57b2bd538118ae78c17eaf48be9dd7f',
            packageName: 'libagora_rtm_sdk',
            releaseDate: '2026 年 2 月 12 日',
          },
          {
            id: '2.2.6-rtm-sdk-windows',
            label: '版本 2.2.6',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Windows_v2.2.6.zip',
          },
          {
            id: '2.2.4-rtm-sdk-windows',
            label: '版本 2.2.4',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Windows_v2.2.4.zip',
          },
          {
            id: '2.2.2-rtm-sdk-windows',
            label: '版本 2.2.2',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Windows_v2.2.2.zip',
          },
          {
            id: '1.5.1 (x86)-rtm-sdk-windows',
            label: '版本 1.5.1 (x86)（最新）',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Windows_x86_v1.5.1.zip',
          },
          {
            id: '1.5.1 (x64)-rtm-sdk-windows',
            label: '版本 1.5.1 (x64)（最新）',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Windows_x64_v1.5.1.zip',
          },
        ],
      },
      {
        id: 'voice-sdk-windows',
        label: '语音 SDK',
        info: 'SDK for: Voice Calling, Interactive Live Streaming (voice only), and Broadcast Streaming (voice only)',
        versions: [
          {
            id: '4.6.2-voice-sdk-windows',
            label: '版本 4.6.2 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.6.2_FULL.zip',
            releaseDate: '2026 年 1 月 16 日',
          },
          {
            id: '4.6.0-voice-sdk-windows',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.6.0_FULL.zip',
          },
          {
            id: '4.5.2-voice-sdk-windows',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.5.2_FULL.zip',
          },
          {
            id: '4.5.1-voice-sdk-windows',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.5.1_FULL.zip',
          },
          {
            id: '4.5.0-voice-sdk-windows',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.5.0_FULL.zip',
          },
          {
            id: '4.4.0-voice-sdk-windows',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.4.0_FULL.zip',
          },
          {
            id: '4.3.2-voice-sdk-windows',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.3.2_FULL.zip',
          },
          {
            id: '4.3.1-voice-sdk-windows',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.3.1_FULL.zip',
          },
          {
            id: '4.3.0-voice-sdk-windows',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.3.0_FULL.zip',
          },
          {
            id: '4.2.6-voice-sdk-windows',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.6_FULL.zip',
          },
          {
            id: '4.2.3-voice-sdk-windows',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_rel.v4.2.3_22131_FULL_20231008_1750_279678.zip',
          },
          {
            id: '4.2.2-voice-sdk-windows',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.2_FULL.zip',
          },
          {
            id: '4.2.1-voice-sdk-windows',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.1_FULL.zip',
          },
          {
            id: '4.2.0-voice-sdk-windows',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.2.0_FULL.zip',
          },
          {
            id: '4.1.1-voice-sdk-windows',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.1.1_FULL.zip',
          },
          {
            id: '4.1.0-voice-sdk-windows',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_V4.1.0_FULL.zip',
          },
          {
            id: '4.0.1-voice-sdk-windows',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v4.0.1_FULL.zip',
          },
          {
            id: 'windows-cpp-3.7.2-voice-sdk-windows',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_V3.7.2_VOICE.zip',
          },
          {
            id: 'windows-cpp-3.7.1-voice-sdk-windows',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Windows_v3.7.1_VOICE.zip',
          },
        ],
      },
      {
        id: 'chat-sdk-windows',
        label: 'Chat SDK',
        info: 'SDK for: Chat',
        versions: [
          {
            id: '1.3.1-chat-sdk-windows',
            label: '版本 1.3.1 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_sdk.1.3.1.nupkg',
          },
          {
            id: '1.3.0-chat-sdk-windows',
            label: '版本 1.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_sdk.1.3.0.nupkg',
          },
          {
            id: '1.2.0-chat-sdk-windows',
            label: '版本 1.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_sdk.1.2.0.nupkg',
          },
          {
            id: '1.1.0-chat-sdk-windows',
            label: '版本 1.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_sdk.1.1.0.nupkg',
          },
          {
            id: '1.0.9-chat-sdk-windows',
            label: '版本 1.0.9',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_sdk.1.0.9.nupkg',
          },
          {
            id: '1.0.8-chat-sdk-windows',
            label: '版本 1.0.8',
            downloadLink:
              'https://downloadsdk.easemob.com/downloads/SDK/WinSDK/agora_chat_sdk.1.0.8.nupkg',
          },
          {
            id: '1.0.5-chat-sdk-windows',
            label: '版本 1.0.5',
            downloadLink:
              'https://downloadsdk.easemob.com/downloads/SDK/WinSDK/agora_chat_sdk.1.0.5.nupkg',
          },
        ],
      },
      {
        id: 'mediaplayer-kit-windows-x86',
        label: 'Mediaplayer Kit SDK (x86)',
        info: 'SDK for: Mediaplayer Kit',
        versions: [
          {
            id: '1.3.0-mediaplayer-kit-windows-x86',
            label: '版本 1.3.0 (x86)（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Media_Player_for_Windows_x86_rel.v1.3.0_63393_ffmpeg_player_lite_20210727_1117.zip',
          },
        ],
      },
      {
        id: 'mediaplayer-kit-windows-x64',
        label: 'Mediaplayer Kit SDK (x64)',
        info: 'SDK for: Mediaplayer Kit',
        versions: [
          {
            id: '1.3.0-mediaplayer-kit-windows-x64',
            label: '版本 1.3.0 (x64)（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Media_Player_for_Windows_x64_rel.v1.3.0_63392_ffmpeg_player_lite_20210727_1117.zip',
          },
        ],
      },
    ],
  },
  {
    id: 'macos',
    label: 'macOS',
    core: [
      {
        id: 'video-sdk-macos',
        label: '视频 SDK',
        info: '适用于 macOS 端音视频通话、互动直播和极速直播的实时互动 SDK',
        versions: [
          {
            id: '4.7.0-video-sdk-macos',
            label: '版本 4.7.0（最新）',
            releaseDate: '2026 年 9 月 22 日',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Mac_v4.7.0_FULL.zip',
            packageName: 'AgoraRtcKit',
          },
          {
            id: '4.6.2-video-sdk-macos',
            label: '版本 4.6.2',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_Mac_v4.6.2_FULL.zip',
            packageName: 'ShengwangRtcEngine_macOS',
            releaseDate: '2026 年 1 月 16 日',
          },
          {
            id: '4.6.0-video-sdk-macOS',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.6.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.5.2-video-sdk-macOS',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.5.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.5.1-video-sdk-macOS',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.5.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.5.0-video-sdk-macOS',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.5.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.4.0-video-sdk-macOS',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.4.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.3.2-video-sdk-macOS',
            label: '版本 4.3.2 ',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.3.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.3.1-video-sdk-macOS',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.3.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.3.0-video-sdk-macOS',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.3.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.6-video-sdk-macOS',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.6_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.3-video-sdk-macOS',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_rel.v4.2.3_46919_FULL_20231008_1745_279681.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.2-video-sdk-macOS',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.1-video-sdk-macOS',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.0-video-sdk-macOS',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.1.1-video-sdk-macOS',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.1.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.1.0-video-sdk-macOS',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_V4.1.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.0.1-video-sdk-macOS',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.0.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '3.7.2-video-sdk-macOS',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v3.7.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '3.7.1-video-sdk-macOS',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v3.7.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
        ],
      },
      {
        id: 'voice-sdk-macos',
        label: '语音 SDK',
        info: 'SDK for: Voice Calling, Interactive Live Streaming (voice only), and Broadcast Streaming (voice only)',
        versions: [
          {
            id: '4.6.2-voice-sdk-macOS',
            label: '版本 4.6.2 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.6.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
            releaseDate: '2026 年 1 月 16 日',
          },
          {
            id: '4.6.0-voice-sdk-macOS',
            label: '版本 4.6.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.6.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.5.2-voice-sdk-macOS',
            label: '版本 4.5.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.5.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.5.1-voice-sdk-macOS',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.5.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.5.0-voice-sdk-macOS',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.5.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.4.0-voice-sdk-macOS',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.4.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.3.2-voice-sdk-macOS',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.3.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.3.1-voice-sdk-macOS',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.3.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.3.0-voice-sdk-macOS',
            label: '版本 4.3.0 ',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.3.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.6-voice-sdk-macOS',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.6_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.3-voice-sdk-macOS',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_rel.v4.2.3_46919_FULL_20231008_1745_279681.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.2-voice-sdk-macOS',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.2_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.1-voice-sdk-macOS',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.2.0-voice-sdk-macOS',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.2.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.1.1-voice-sdk-macOS',
            label: '版本 4.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.1.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.1.0-voice-sdk-macOS',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_V4.1.0_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRtcEngine_macOS',
          },
          {
            id: '4.0.1-voice-sdk-macOS',
            label: '版本 4.0.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v4.0.1_FULL.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_macOS',
          },
          {
            id: '3.7.2-voice-sdk-macOS',
            label: '版本 3.7.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v3.7.2_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_macOS',
          },
          {
            id: '3.7.1-voice-sdk-macOS',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Mac_v3.7.1_VOICE.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraAudio_macOS',
          },
        ],
      },
      {
        id: 'rtm-sdk-macos',
        label: 'Signaling SDK',
        info: 'SDK for: Signaling',
        versions: [
          {
            id: '2.2.8-rtm-sdk-macos',
            label: '版本 2.2.8 （最新）',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.8.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.2.6-rtm-sdk-macos',
            label: '版本 2.2.6',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.6.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.2.4-rtm-sdk-macos',
            label: '版本 2.2.4',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.4.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.2.2-rtm-sdk-macos',
            label: '版本 2.2.2',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.2.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.2.1-rtm-sdk-macos',
            label: '版本 2.2.1',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_v2.2.1.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.12-rtm-sdk-macos',
            label: '版本 2.1.12',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v2.1.12.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.11-rtm-sdk-macos',
            label: '版本 2.1.11',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v2.1.11.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.10-rtm-sdk-macos',
            label: '版本 2.1.10',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v2.1.10.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.9-rtm-sdk-macos',
            label: '版本 2.1.9',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v219.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '2.1.7-rtm-sdk-macos',
            label: '版本 2.1.7',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_OC_SDK_for_IOS_v217.zip',
            packageManager:
              'https://github.com/CocoaPods/Specs/tree/master/Specs/7/b/0/AgoraRtm_iOS',
          },
          {
            id: '1.5.1-rtm-sdk-macOS',
            label: '版本 1.5.1',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Mac_v1_5_1.zip',
            packageManager:
              'https://swiftpackageindex.com/AgoraIO/AgoraRTM_macOS',
          },
        ],
      },
      {
        id: 'mediaplayer-kit-macos',
        label: 'Mediaplayer Kit SDK',
        info: 'SDK for: Mediaplayer Kit',
        versions: [
          {
            id: '1.3.0-mediaplayer-kit-macOS',
            label: '版本 1.3.0 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Media_Player_for_Mac_rel.v1.3.0_31754_ffmpeg_player_lite_20210716_1813.zip',
          },
        ],
      },
    ],
  },
  {
    id: 'linux',
    label: 'Linux',
    core: [
      {
        id: 'server-gateway-sdk-linux',
        label: 'RTC 服务端 SDK',
        info: '部署在服务端，用于向 RTC 频道发送音视频流或从频道接收音视频流',
        versions: [
          {
            id: '4.4.32-server-gateway-java-linux-x86-64',
            label: '版本 4.4.32 Java x86-64（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-Linux-Java-SDK-v4.4.32-x86_64-675656-ccd9be501d-20250526_180235.zip',
            releaseDate: '2025 年 5 月 28 日',
          },
          {
            id: '4.4.33-server-gateway-cpp-linux-x86-64',
            latestVariant: true,
            label: '版本 4.4.33 C++ x86-64（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Linux_x64_rel.v4.4.33_28664_SERVER_20260921_1453_ubuntu14_04_5_1307703_external.zip',
            releaseDate: '2026 年 11 月 03 日',
          },
          {
            id: '4.4.32-server-gateway-cpp-linux-x86-64',
            label: '版本 4.4.32 C++ x86-64',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-x86_64-linux-gnu-v4.4.32-20250425_144419-675648.tgz',
            releaseDate: '2025 年 4 月 28 日',
          },
          {
            id: '4.4.33-server-gateway-cpp-linux-arm64',
            latestVariant: true,
            label: '版本 4.4.33 C++ arm64（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Linux_aarch64-linux-gnu_v4.4.33_20260921_172649_1307883.zip',
            releaseDate: '2026 年 11 月 03 日',
          },
          {
            id: '4.4.32-server-gateway-cpp-linux-arm64',
            label: '版本 4.4.32 C++ arm64',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-aarch64-linux-gnu-v4.4.32-20250425_150503-675674.tgz',
            releaseDate: '2025 年 4 月 28 日',
          },
          {
            id: 'java-server-gateway-sdk-linux',
            label: '版本 4.4.32 for Java （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-Linux-Java-SDK-v4.4.32-x86_64-675656-ccd9be501d-20250526_180235.zip',
          },
          {
            id: 'cpp-server-gateway-sdk-linux-arm',
            label: '版本 4.4.32 aarch64 for C++',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-aarch64-linux-gnu-v4.4.32-20250425_150503-675674.tgz',
          },
          {
            id: 'cpp-server-gateway-sdk-linux',
            label: '版本 4.4.32 x86_64 for C++',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-x86_64-linux-gnu-v4.4.32-20250425_144419-675648.tgz',
          },
          {
            id: 'go-server-gateway-sdk-linux',
            latestVariant: true,
            label: '版本 2.2.8 for Go （最新）',
            downloadLink:
              'https://github.com/AgoraIO-Extensions/Agora-Golang-Server-SDK/tree/release/2.2.8',
          },
          {
            id: 'python-server-gateway-sdk-linux',
            latestVariant: true,
            label: '版本 2.2.4 for Python （最新）',
            downloadLink:
              'https://github.com/AgoraIO-Extensions/Agora-Python-Server-SDK/tree/release/2.2.4',
            packageManager: 'https://pypi.org/project/agora-python-server-sdk/',
          },
          {
            id: 'java-server-gateway-sdk-linux',
            label: '版本 4.4.30 for Java',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-Linux-Java-SDK-v4.4.30-x86_64-398537-0440223121-20241024_121033.jar',
          },
          {
            id: 'go-server-gateway-sdk-linux',
            label: '版本 2.1.0 for Go',
            downloadLink: '../en/server-gateway/reference/download?platform=go',
          },
          {
            id: 'python-server-gateway-sdk-linux',
            label: '版本 2.1.0 for Python',
            downloadLink:
              '../en/server-gateway/reference/download?platform=python',
          },
          {
            id: 'cpp-server-gateway-sdk-linux',
            label: '版本 4.4.30 for C++',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-x86_64-linux-gnu-v4.4.30-20241024_101940-398537.tgz',
          },
          {
            id: 'cpp-server-gateway-sdk-linux',
            label: '版本 4.2.32 for C++',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-x86_64-linux-gnu-v4.2.32-20240814_113547-328017.tgz',
          },
          {
            id: 'cpp-server-gateway-sdk-linux',
            label: '版本 4.2.30 for C++',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-x86_64-linux-gnu-v4.2.30-20240202_172130-292462.tgz',
          },
          {
            id: 'cpp-server-gateway-sdk-linux',
            label: '版本 3.8.2 for C++',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-RTC-x86_64-linux-gnu-v3.8.202.20-20220627_152601-214165.tgz',
          },
          {
            id: 'java-server-gateway-sdk-linux',
            label: '版本 3.7.2 for Java',
            packageManager:
              'https://mvnrepository.com/artifact/io.agora.rtc/linux-sdk',
          },
        ],
      },
      {
        id: 'rtm-sdk-linux',
        label: 'Signaling SDK',
        info: '适用于 Linux 端低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.3.1-rtm-sdk-linux-cpp',
            label: '版本 2.3.1 C++（最新）',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_C%2B%2B_SDK_for_Linux_v2.3.1.zip',
            md5: '5d981e6268a939bff2e73657e3889bc3',
            packageName: 'libagora_rtm_sdk',
            releaseDate: '2026 年 11 月 17 日',
          },
          {
            id: '2.3.0-rtm-sdk-linux-cpp',
            label: '版本 2.3.0 C++',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_C%2B%2B_SDK_for_Linux_v2.3.0.zip',
            md5: '9a8ee5f8deda76e23eea80f5b3c5a453',
            packageName: 'libagora_rtm_sdk',
            releaseDate: '2026 年 7 月 20 日',
          },
          {
            id: '2.2.8-rtm-sdk-linux-cpp',
            label: '版本 2.2.8 C++',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_C%2B%2B_SDK_for_Linux_v2.2.8.zip',
            md5: 'f88b55a96cd975494d9592ba3ffe08d8',
            packageName: 'libagora_rtm_sdk',
            releaseDate: '2026 年 2 月 12 日',
          },
          {
            id: '2.2.6-rtm-sdk-linux-cpp',
            label: '版本 2.2.6 for C++',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v2.2.6.zip',
          },
          {
            id: '2.2.4-rtm-sdk-linux-cpp',
            label: '版本 2.2.4 for C++',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v2.2.4.zip',
          },
          {
            id: '2.2.2-rtm-sdk-linux-cpp',
            label: '版本 2.2.2 for C++',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v2.2.2.zip',
          },
          {
            id: '2.2.1-rtm-sdk-linux-cpp',
            label: '版本 2.2.1 for C++',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v2.2.1.zip',
          },
          {
            id: '2.1.12-rtm-sdk-linux-cpp',
            label: '版本 2.1.12 for C++',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v2.1.12.zip',
          },
          {
            id: '2.1.11-rtm-sdk-linux-cpp',
            label: '版本 2.1.11 for C++ ',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v2.1.11.zip',
          },
          {
            id: '2.1.10-rtm-sdk-linux-cpp',
            label: '版本 2.1.10 for C++ ',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v2.1.10.zip',
          },
          {
            id: '2.1.9-rtm-sdk-linux-cpp',
            label: '版本 2.1.9 for C++',
            downloadLink:
              'https://download.agora.io/rtm2/release/Agora_RTM_C%2B%2B_SDK_for_Linux_v219.zip',
          },
          {
            id: '1.5.1-rtm-sdk-linux-cpp',
            label: '版本 1.5.1 for C++',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Linux_v1_5_1.zip',
          },
          {
            id: '1.5.1-rtm-sdk-linux-java',
            label: '版本 1.5.1 for Java',
            downloadLink:
              'https://download.agora.io/rtmsdk/release/Agora_RTM_SDK_for_Linux_Java_v1_5_1.zip',
          },
        ],
      },
      {
        id: 'on-premise-recording-linux',
        label: '本地服务端录制 SDK',
        info: '部署在本地服务端，用于录制 RTC 频道中的音视频流',
        versions: [
          {
            id: '4.4.151-on-premise-recording-cpp-linux-x86-64',
            label: '版本 4.4.151 C++ x86_64（最新）',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-x86_64-linux-gnu-v4.4.151-20250919_101833-891308.tgz',
            releaseDate: '2025 年 9 月 19 日',
          },
          {
            id: '4.4.151-on-premise-recording-cpp-linux-arm64',
            latestVariant: true,
            label: '版本 4.4.151 C++ arm64（最新）',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-aarch64-linux-gnu-v4.4.151-20250919_102817-891319.tgz',
            releaseDate: '2025 年 9 月 19 日',
          },
          {
            id: '4.4.151-on-premise-recording-java-linux-x86-64',
            latestVariant: true,
            label: '版本 4.4.151 Java x86_64（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-Linux-Recording-Java-SDK-v4.4.151.1-x86_64-891308-28c706d74a-20250919_142050.zip',
            releaseDate: '2025 年 9 月 19 日',
          },
          {
            id: '4.4.151-on-premise-recording-java-linux-arm64',
            latestVariant: true,
            label: '版本 4.4.151 Java arm64（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-Linux-Recording-Java-SDK-v4.4.151-aarch64-891319-952e64402b-20250919_140753.zip',
            releaseDate: '2025 年 9 月 19 日',
          },
          {
            id: 'c++-x86_64',
            label: 'x86_64 Version 4.4.151 for C++ （最新）',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-x86_64-linux-gnu-v4.4.151-20250919_101833-891308.tgz',
          },
          {
            id: 'c++-arm-x64',
            label: 'arm64 Version 4.4.151 for C++ （最新）',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTC-aarch64-linux-gnu-v4.4.151-20250919_102817-891319.tgz',
          },
          {
            id: 'java-x86_64',
            label: 'x86_64 Version 4.4.151 for Java （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-Linux-Recording-Java-SDK-v4.4.151.1-x86_64-891308-28c706d74a-20250919_142050.zip',
          },
          {
            id: 'java-arm-x64',
            label: 'arm64 Version 4.4.151 for Java （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora-Linux-Recording-Java-SDK-v4.4.151-aarch64-891319-952e64402b-20250919_140753.zip',
          },
        ],
      },
      {
        id: 'iot-sdk-linux',
        label: 'IoT SDK',
        info: 'SDK for: Embedded Devices',
        versions: [
          {
            id: 'Agora-RTSALite-RmAcAjCP-x86_64-linux-gnu-v1.8.0.tgz',
            label: '版本 1.8.0 （最新）',
            downloadLink:
              'https://download.agora.io/rtsasdk/release/Agora-RTSALite-AutAcAj-x86_64-linux-gnu-v1.8.0.tgz',
          },
        ],
      },
    ],
  },
  {
    id: 'harmonyos',
    label: 'HarmonyOS',
    core: [
      {
        id: 'interactive-whiteboard-harmonyos',
        label: '互动白板 SDK',
        info: 'Whiteboard HarmonyOS SDK',
        versions: [
          {
            id: '0.2.11-interactive-whiteboard-harmonyos',
            label: '版本 0.2.11（最新）',
            downloadLink:
              'https://github.com/netless-io/whiteboard-harmony/archive/refs/tags/0.2.11.zip',
            packageManager:
              'https://ohpm.openharmony.cn/#/cn/detail/@shengwang%2Fwhiteboard',
            packageName: '@shengwang/whiteboard',
            releaseDate: '2026 年 10 月 21 日',
          },
        ],
      },
      {
        id: 'voice-sdk-harmonyos',
        label: '语音 SDK',
        info: '适用于 HarmonyOS NEXT 端纯音频互动场景的实时互动 SDK',
        versions: [
          {
            id: '4.6.3-voice-sdk-harmonyos',
            label: '版本 4.6.3（最新）',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_HarmonyOS_v4.6.3_VOICE.zip',
            md5: 'a1d6a77792811e23954645a6bc4590a5',
            packageName: '@shengwang/rtc-voice',
            releaseDate: '2026 年 9 月 20 日',
          },
        ],
      },
      {
        id: 'video-sdk-harmonyos',
        label: '视频 SDK',
        info: '适用于 HarmonyOS NEXT 端音视频互动场景的实时互动 SDK',
        versions: [
          {
            id: '4.6.3-video-sdk-harmonyos',
            label: '版本 4.6.3（最新）',
            downloadLink:
              'https://download.shengwang.cn/sdk/release/Shengwang_Native_SDK_for_HarmonyOS_v4.6.3_FULL.zip',
            md5: '52b13901ba39f907d1c52bd642a57ab8',
            packageName: '@shengwang/rtc-full',
            releaseDate: '2026 年 9 月 20 日',
          },
        ],
      },
      {
        id: 'rtm-sdk-harmonyos',
        label: 'Signaling SDK',
        info: '适用于低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.3.1-rtm-sdk-harmonyos',
            label: '版本 2.3.1（最新）',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_ArkTS_SDK_for_HarmonyOS_v2.3.1.zip',
            md5: 'c3bffca9dfb2d8f3b77ed431d7ce687b',
            packageName: 'AgoraRtmSDK.har',
            releaseDate: '2026 年 11 月 17 日',
          },
          {
            id: '2.3.0-rtm-sdk-harmonyos',
            label: '版本 2.3.0',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_ArkTS_SDK_for_HarmonyOS_v2.3.0.zip',
            md5: '472fcb84b5671a60a50d508c32b5c1f7',
            packageName: 'AgoraRtmSDK.har',
            releaseDate: '2026 年 7 月 20 日',
          },
          {
            id: '2.2.8-rtm-sdk-harmonyos',
            label: '版本 2.2.8',
            downloadLink:
              'https://download.shengwang.cn/rtm2/release/RTM_ArkTS_SDK_for_HarmonyOS_v2.2.8.zip',
            md5: '9cdca555d23b7798edf92d4edb09014f',
            packageName: 'libagora_rtm_sdk',
            releaseDate: '2026 年 2 月 12 日',
          },
        ],
      },
    ],
  },
  {
    id: 'mini-program',
    label: '微信/QQ 小程序',
    core: [
      {
        id: 'video-sdk-mini-program',
        label: '视频 SDK',
        info: '适用于微信/QQ 小程序实时互动场景的 SDK',
        versions: [
          {
            id: '2.6.5-video-sdk-mini-program',
            label: '版本 2.6.5（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Miniapp_SDK_for_WeChat_v2.6.5.zip',
            releaseDate: '2024 年 8 月 21 日',
          },
        ],
      },
      {
        id: 'rtm-sdk-mini-program',
        label: '实时消息 SDK',
        info: '适用于微信小程序消息收发、状态同步、属性管理和分布式锁的 Beta SDK',
        versions: [
          {
            id: '2.3.0-beta.0-rtm-sdk-mini-program',
            label: '版本 2.3.0-beta.0（最新）',
            packageName: 'shengwang-rtm-miniapp',
            packageManager:
              'https://www.npmjs.com/package/shengwang-rtm-miniapp',
            releaseDate: '2026 年 7 月 16 日',
          },
        ],
      },
    ],
  },
  {
    id: 'electron',
    label: 'Electron',
    core: [
      {
        id: 'video-sdk-electron',
        label: '视频 SDK',
        info: '适用于 Electron 应用的实时互动 SDK',
        versions: [
          {
            id: '4.6.2-video-sdk-electron',
            label: '版本 4.6.2（最新）',
            packageManager:
              'https://www.npmjs.com/package/shengwang-electron-sdk/v/4.6.2',
            releaseDate: '2026 年 3 月 5 日',
          },
          {
            id: '4.5.40-rc.2-video-sdk-electron-uniontech',
            label: '版本 4.5.40-rc.2 统信 OS',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.5.40-rc.2',
            releaseDate: '2025 年 9 月 30 日',
          },
          {
            id: '4.5.2-video-sdk-electron',
            label: '版本 4.5.2',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.5.2',
          },
          {
            id: '4.5.0-video-sdk-electron',
            label: '版本 4.5.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.5.0',
          },
          {
            id: '4.4.0-video-sdk-electron',
            label: '版本 4.4.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.4.0',
          },
          {
            id: '4.3.2-video-sdk-electron',
            label: '版本 4.3.2',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.3.2',
          },
          {
            id: '4.3.1-video-sdk-electron',
            label: '版本 4.3.1',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.3.1',
          },
          {
            id: '4.3.0-video-sdk-electron',
            label: '版本 4.3.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.3.0',
          },
          {
            id: '4.2.6-video-sdk-electron',
            label: '版本 4.2.6',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.6',
          },
          {
            id: '4.2.4-video-sdk-electron',
            label: '版本 4.2.4',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.4',
          },
          {
            id: '4.2.3-video-sdk-electron',
            label: '版本 4.2.3',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.3',
          },
          {
            id: '4.2.2-video-sdk-electron',
            label: '版本 4.2.2',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.2',
          },
          {
            id: '4.2.1-video-sdk-electron',
            label: '版本 4.2.1',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.1',
          },
          {
            id: '4.2.0-video-sdk-electron',
            label: '版本 4.2.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.0',
          },
          {
            id: '4.1.0-video-sdk-electron',
            label: '版本 4.1.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.1.0',
          },
          {
            id: '4.0.0-video-sdk-electron',
            label: '版本 4.0.0',
            packageManager: 'https://www.npmjs.com/package/agora-electron-sdk',
          },
          {
            id: '3.7.0-video-sdk-electron',
            label: '版本 3.7.0',
            packageManager: 'https://www.npmjs.com/package/agora-electron-sdk',
          },
        ],
      },
      {
        id: 'voice-sdk-electron',
        label: '语音 SDK',
        info: 'SDK for: Voice Calling, Interactive Live Streaming (voice only), and Broadcast Streaming (voice only)',
        versions: [
          {
            id: '4.6.2-voice-sdk-electron',
            label: '版本 4.6.2 （最新）',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.6.2',
            releaseDate: '2026 年 3 月 5 日',
          },
          {
            id: '4.5.2-voice-sdk-electron',
            label: '版本 4.5.2',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.5.2',
          },
          {
            id: '4.5.0-voice-sdk-electron',
            label: '版本 4.5.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.5.0',
          },
          {
            id: '4.4.0-voice-sdk-electron',
            label: '版本 4.4.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.4.0',
          },
          {
            id: '4.3.2-voice-sdk-electron',
            label: '版本 4.3.2',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.3.2',
          },
          {
            id: '4.3.1-voice-sdk-electron',
            label: '版本 4.3.1',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.3.1',
          },
          {
            id: '4.3.0-voice-sdk-electron',
            label: '版本 4.3.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.3.0',
          },
          {
            id: '4.2.6-voice-sdk-electron',
            label: '版本 4.2.6',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.6',
          },
          {
            id: '4.2.4-voice-sdk-electron',
            label: '版本 4.2.4',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.4',
          },
          {
            id: '4.2.3-voice-sdk-electron',
            label: '版本 4.2.3',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.3',
          },
          {
            id: '4.2.2-voice-sdk-electron',
            label: '版本 4.2.2',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.2',
          },
          {
            id: '4.2.1-voice-sdk-electron',
            label: '版本 4.2.1',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.1',
          },
          {
            id: '4.2.0-voice-sdk-electron',
            label: '版本 4.2.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.2.0',
          },
          {
            id: '4.1.0-voice-sdk-electron',
            label: '版本 4.1.0',
            packageManager:
              'https://www.npmjs.com/package/agora-electron-sdk/v/4.1.0',
          },
          {
            id: '4.0.0-voice-sdk-electron',
            label: '版本 4.0.0',
            packageManager: 'https://www.npmjs.com/package/agora-electron-sdk',
          },
        ],
      },
    ],
    addOns: [
      {
        id: 'flexible-classroom-sdk-electron',
        label: '灵动课堂 SDK',
        info: '适用于灵动课堂桌面端默认 UI 的 Electron SDK',
        versions: [
          {
            id: '2.9.40-flexible-classroom-sdk-electron',
            label: '版本 2.9.40（最新）',
            downloadLink:
              'https://download.agora.io/edu-apaas/release/edu_sdk@2.9.40.bundle.js',
          },
        ],
      },
      {
        id: 'meeting-sdk-electron',
        label: '灵动会议 SDK',
        info: '适用于灵动会议桌面端的 Electron SDK',
        versions: [
          {
            id: '3.1.0-meeting-sdk-electron',
            label: '版本 3.1.0（最新）',
            packageManager:
              'https://www.npmjs.com/package/fcr-ui-scene/v/3.1.0',
          },
        ],
      },
    ],
  },
  {
    id: 'flutter',
    label: 'Flutter',
    core: [
      {
        id: 'video-sdk-flutter',
        label: '视频 SDK',
        info: '适用于 Flutter 应用的实时互动 SDK',
        versions: [
          {
            id: '6.6.4-video-sdk-flutter',
            label: '版本 6.6.4（最新）',
            packageManager:
              'https://pub.dev/packages/shengwang_rtc_engine/versions/6.6.4',
            releaseDate: '2026 年 8 月 31 日',
            nativeVersion: '4.6.4',
          },
          {
            id: '6.6.2-video-sdk-flutter',
            label: '版本 6.6.2',
            packageManager:
              'https://pub.dev/packages/shengwang_rtc_engine/versions/6.6.2',
            releaseDate: '2026 年 3 月 18 日',
          },
          {
            id: '6.5.2-video-sdk-flutter',
            label: '版本 6.5.2',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.5.2',
          },
          {
            id: '6.5.1-video-sdk-flutter',
            label: '版本 6.5.1',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.5.1',
          },
          {
            id: '6.5.0-video-sdk-flutter',
            label: '版本 6.5.0',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.5.0',
          },
          {
            id: '6.3.2-video-sdk-flutter',
            label: '版本 6.3.2',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.3.2',
          },
          {
            id: '6.3.1-video-sdk-flutter',
            label: '版本 6.3.1',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.3.1',
          },
          {
            id: '6.3.0-video-sdk-flutter',
            label: '版本 6.3.0',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.3.0',
          },
          {
            id: '6.2.6-video-sdk-flutter',
            label: '版本 6.2.6',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.6',
          },
          {
            id: '6.2.4-video-sdk-flutter',
            label: '版本 6.2.4',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.4',
          },
          {
            id: '6.2.3-video-sdk-flutter',
            label: '版本 6.2.3',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.3',
          },
          {
            id: '6.2.2-video-sdk-flutter',
            label: '版本 6.2.2',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.2',
          },
          {
            id: '6.2.1-video-sdk-flutter',
            label: '版本 6.2.1',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.1',
          },
          {
            id: '6.2.0-video-sdk-flutter',
            label: '版本 6.2.0',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.0',
          },
          {
            id: '6.1.0-video-sdk-flutter',
            label: '版本 6.1.0',
            packageManager: 'https://pub.dev/packages/agora_rtc_engine',
          },
          {
            id: '6.0.0-video-sdk-flutter',
            label: '版本 6.0.0',
            packageManager: 'https://pub.dev/packages/agora_rtc_engine',
          },
          {
            id: '5.3.1-video-sdk-flutter',
            label: '版本 5.3.1',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/5.3.1',
          },
        ],
      },
      {
        id: 'rtm-sdk-flutter',
        label: 'Signaling SDK',
        info: '适用于低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.2.6-rtm-sdk-flutter',
            label: '版本 2.2.6（最新）',
            packageName: 'agora_rtm',
            packageManager: 'https://pub.dev/packages/agora_rtm/versions/2.2.6',
            releaseDate: '2025 年 11 月 18 日',
          },
          {
            id: '2.2.5-signaling-sdk-flutter',
            label: '版本 2.2.5',
            packageManager: 'https://pub.dev/packages/agora_rtm/versions/2.2.5',
          },
          {
            id: '2.2.1-signaling-sdk-flutter',
            label: '版本 2.2.1',
            packageManager: 'https://pub.dev/packages/agora_rtm/versions/2.2.1',
          },
        ],
      },
      {
        id: 'voice-sdk-flutter',
        label: '语音 SDK',
        info: 'SDK for Voice Calling',
        versions: [
          {
            id: '6.6.2-voice-sdk-flutter',
            label: '版本 6.6.2 （最新）',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.6.2',
            releaseDate: '2026 年 3 月 18 日',
          },
          {
            id: '6.5.2-voice-sdk-flutter',
            label: '版本 6.5.2',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.5.2',
          },
          {
            id: '6.5.1-voice-sdk-flutter',
            label: '版本 6.5.1',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.5.1',
          },
          {
            id: '6.5.0-voice-sdk-flutter',
            label: '版本 6.5.0',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.5.0',
          },
          {
            id: '6.3.2-voice-sdk-flutter',
            label: '版本 6.3.2',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.3.2',
          },
          {
            id: '6.3.1-voice-sdk-flutter',
            label: '版本 6.3.1',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.3.1',
          },
          {
            id: '6.3.0-voice-sdk-flutter',
            label: '版本 6.3.0',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.3.0',
          },
          {
            id: '6.2.6-voice-sdk-flutter',
            label: '版本 6.2.6',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.6',
          },
          {
            id: '6.2.4-voice-sdk-flutter',
            label: '版本 6.2.4',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.4',
          },
          {
            id: '6.2.3-voice-sdk-flutter',
            label: '版本 6.2.3',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.3',
          },
          {
            id: '6.2.2-voice-sdk-flutter',
            label: '版本 6.2.2',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.2',
          },
          {
            id: '6.2.1-voice-sdk-flutter',
            label: '版本 6.2.1',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.1',
          },
          {
            id: '6.2.0-voice-sdk-flutter',
            label: '版本 6.2.0',
            packageManager:
              'https://pub.dev/packages/agora_rtc_engine/versions/6.2.0',
          },
          {
            id: '6.1.0-voice-sdk-flutter',
            label: '版本 6.1.0',
            packageManager: 'https://pub.dev/packages/agora_rtc_engine',
          },
          {
            id: '6.0.0-voice-sdk-flutter',
            label: '版本 6.0.0',
            packageManager: 'https://pub.dev/packages/agora_rtc_engine',
          },
        ],
      },
      {
        id: 'chat-sdk-flutter',
        label: 'Chat SDK',
        info: 'SDK for: Chat',
        versions: [
          {
            id: '1.3.3-chat-sdk-flutter',
            label: '版本 1.3.3 （最新）',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.3.2-chat-sdk-flutter',
            label: '版本 1.3.2',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.3.1-chat-sdk-flutter',
            label: '版本 1.3.1',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.3.0-chat-sdk-flutter',
            label: '版本 1.3.0',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.2.0-chat-sdk-flutter',
            label: '版本 1.2.0',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.1.1-chat-sdk-flutter',
            label: '版本 1.1.1',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.1.0-chat-sdk-flutter',
            label: '版本 1.1.0',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.0.9-chat-sdk-flutter',
            label: '版本 1.0.9',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.0.8-chat-sdk-flutter',
            label: '版本 1.0.8',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
          {
            id: '1.0.7-chat-sdk-flutter',
            label: '版本 1.0.7',
            packageManager: 'https://pub.dev/packages/agora_chat_sdk',
          },
        ],
      },
    ],
  },
  {
    id: 'react-native',
    label: 'React Native',
    core: [
      {
        id: 'video-sdk-react-native',
        label: '视频 SDK',
        info: '适用于 React Native 应用的实时互动 SDK',
        versions: [
          {
            id: '4.6.4-video-sdk-react-native',
            label: '版本 4.6.4（最新）',
            packageManager:
              'https://www.npmjs.com/package/react-native-shengwang/v/4.6.4',
            releaseDate: '2026 年 8 月 31 日',
          },
          {
            id: '4.6.2-video-sdk-react-native',
            label: '版本 4.6.2',
            packageManager:
              'https://www.npmjs.com/package/react-native-shengwang/v/4.6.2',
            releaseDate: '2026 年 3 月 5 日',
          },
          {
            id: '4.5.2-video-sdk-react-native',
            label: '版本 4.5.2',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.5.2',
          },
          {
            id: '4.5.0-video-sdk-react-native',
            label: '版本 4.5.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.5.0',
          },
          {
            id: '4.4.0-video-sdk-react-native',
            label: '版本 4.4.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.4.0',
          },
          {
            id: '4.3.2-video-sdk-react-native',
            label: '版本 4.3.2',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.3.2',
          },
          {
            id: '4.3.1-video-sdk-react-native',
            label: '版本 4.3.1',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.3.1',
          },
          {
            id: '4.3.0-build-1-video-sdk-react-native',
            label: '版本 4.3.0-build.1',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.3.0-build.1',
          },
          {
            id: '4.3.0-video-sdk-react-native',
            label: '版本 4.3.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.3.0',
          },
          {
            id: '4.2.6-video-sdk-react-native',
            label: '版本 4.2.6',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.2.6',
          },
          {
            id: '4.2.5-video-sdk-react-native',
            label: '版本 4.2.5',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.2.5',
          },
          {
            id: '4.2.4-video-sdk-react-native',
            label: '版本 4.2.4',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.2.4',
          },
          {
            id: '4.2.3-video-sdk-react-native',
            label: '版本 4.2.3',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.2.3',
          },
          {
            id: '4.2.1-video-sdk-react-native',
            label: '版本 4.2.1',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.2.1',
          },
          {
            id: '4.2.0-video-sdk-react-native',
            label: '版本 4.2.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/4.2.0',
          },
          {
            id: '4.1.0-video-sdk-react-native',
            label: '版本 4.1.0',
            packageManager: 'https://www.npmjs.com/package/react-native-agora',
          },
          {
            id: '4.0.0-video-sdk-react-native',
            label: '版本 4.0.0',
            packageManager: 'https://www.npmjs.com/package/react-native-agora',
          },
          {
            id: '3.7.0-video-sdk-react-native',
            label: '版本 3.7.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora/v/3.7.0',
          },
        ],
      },
      {
        id: 'rtm-sdk-react-native',
        label: 'Signaling SDK',
        info: 'SDK for: Signaling',
        versions: [
          {
            id: '2.2.4-signaling-sdk-react-native',
            label: '版本 2.2.4 （最新）',
            packageManager:
              'https://www.npmjs.com/package/agora-react-native-rtm',
          },
        ],
      },
      {
        id: 'chat-sdk-react-native',
        label: 'Chat SDK',
        info: 'SDK for: Chat',
        versions: [
          {
            id: '1.3.6-chat-sdk-react-native',
            label: '版本 1.3.6 （最新）',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.3.6',
          },
          {
            id: '1.3.5-chat-sdk-react-native',
            label: '版本 1.3.5',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.3.5',
          },
          {
            id: '1.3.4-chat-sdk-react-native',
            label: '版本 1.3.4',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.3.4',
          },
          {
            id: '1.3.2-chat-sdk-react-native',
            label: '版本 1.3.2',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.3.2',
          },
          {
            id: '1.3.1-chat-sdk-react-native',
            label: '版本 1.3.1',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.3.1',
          },
          {
            id: '1.3.0-chat-sdk-react-native',
            label: '版本 1.3.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.3.0',
          },
          {
            id: '1.2.1-chat-sdk-react-native',
            label: '版本 1.2.1',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.2.1',
          },
          {
            id: '1.2.0-chat-sdk-react-native',
            label: '版本 1.2.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.2.0',
          },
          {
            id: '1.1.3-chat-sdk-react-native',
            label: '版本 1.1.3',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.1.3',
          },
          {
            id: '1.1.2-chat-sdk-react-native',
            label: '版本 1.1.2',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.1.2',
          },
          {
            id: '1.1.1-chat-sdk-react-native',
            label: '版本 1.1.1',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.1.1',
          },
          {
            id: '1.1.0-chat-sdk-react-native',
            label: '版本 1.1.0',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.1.0',
          },
          {
            id: '1.0.11-chat-sdk-react-native',
            label: '版本 1.0.11 ',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.0.11',
          },
          {
            id: '1.0.10-chat-sdk-react-native',
            label: '版本 1.0.10',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.0.10',
          },
          {
            id: '1.0.8-chat-sdk-react-native',
            label: '版本 1.0.8',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat',
          },
          {
            id: '1.0.7-chat-sdk-react-native',
            label: '版本 1.0.7',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.0.7',
          },
          {
            id: '1.0.6-chat-sdk-react-native',
            label: '版本 1.0.6',
            packageManager:
              'https://www.npmjs.com/package/react-native-agora-chat/v/1.0.6',
          },
        ],
      },
    ],
  },
  {
    id: 'unity',
    label: 'Unity',
    core: [
      {
        id: 'voice-sdk-unity',
        label: '语音 SDK',
        info: '适用于 Unity 应用纯音频互动场景的实时互动 SDK',
        versions: [
          {
            id: '4.6.2-build.1-voice-sdk-unity',
            label: '版本 4.6.2-build.1（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_VOICE_20260212_634_4.6.2-build.1.zip',
            releaseDate: '2026 年 3 月 5 日',
          },
          {
            id: '4.3.2.14-voice-sdk-unity',
            label: '版本 4.3.2.14',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.3.2.14_VOICE_20250304_399.zip',
          },
          {
            id: '4.6.2-voice-sdk-unity',
            label: '版本 4.6.2 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_VOICE_20260212_634_4.6.2-build.1.zip',
          },
          {
            id: '4.5.1-voice-sdk-unity',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_4.5.1_VOICE_20250617_471_build.5.zip',
          },
          {
            id: '4.5.0-voice-sdk-unity',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.5.0_VOICE.zip',
          },
          {
            id: '4.4.0-voice-sdk-unity',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.4.0_VOICE.zip',
          },
          {
            id: '4.3.2-voice-sdk-unity',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.3.2_VOICE.zip',
          },
          {
            id: '4.3.1-voice-sdk-unity',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.3.1_VOICE.zip',
          },
          {
            id: '4.3.0-voice-sdk-unity',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.3.0_VOICE.zip',
          },
          {
            id: '4.2.6-voice-sdk-unity',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_4.2.6_VOICE.zip',
          },
          {
            id: '4.2.4-voice-sdk-unity',
            label: '版本 4.2.4',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.4_VOICE.zip',
          },
          {
            id: '4.2.3-voice-sdk-unity',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.3_VOICE.zip',
          },
          {
            id: '4.2.2-voice-sdk-unity',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.2_VOICE.zip',
          },
          {
            id: '4.2.1-voice-sdk-unity',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.1_VOICE.zip',
          },
          {
            id: '4.2.0-voice-sdk-unity',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.0_VOICE.zip',
          },
          {
            id: '4.1.0-voice-sdk-unity',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.1.0_VOICE.zip',
          },
          {
            id: '4.0.0-voice-sdk-unity',
            label: '版本 4.0.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.0.0_VOICE.zip',
          },
          {
            id: '3.7.1-voice-sdk-unity',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_3.7.1_VOICE.zip',
          },
        ],
      },
      {
        id: 'video-sdk-unity',
        label: '视频 SDK',
        info: '适用于 Unity 应用音视频互动场景的实时互动 SDK',
        versions: [
          {
            id: '4.6.2-build.1-video-sdk-unity',
            label: '版本 4.6.2-build.1（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_FULL_20260212_633_4.6.2-build.1.zip',
            releaseDate: '2026 年 3 月 5 日',
          },
          {
            id: '4.6.2-video-sdk-unity',
            label: '版本 4.6.2 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_FULL_20260212_633_4.6.2-build.1.zip',
          },
          {
            id: '4.5.1-video-sdk-unity',
            label: '版本 4.5.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_4.5.1_FULL_20250617_468_build.5.zip',
          },
          {
            id: '4.5.0-video-sdk-unity',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.5.0_FULL.zip',
          },
          {
            id: '4.4.0-video-sdk-unity',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.4.0_FULL.zip',
          },
          {
            id: '4.3.2-video-sdk-unity',
            label: '版本 4.3.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.3.2_FULL.zip',
          },
          {
            id: '4.3.1-video-sdk-unity',
            label: '版本 4.3.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.3.1_FULL.zip',
          },
          {
            id: '4.3.0-video-sdk-unity',
            label: '版本 4.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.3.0_FULL.zip',
          },
          {
            id: '4.2.6-video-sdk-unity',
            label: '版本 4.2.6',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_4.2.6_FULL.zip',
          },
          {
            id: '4.2.4-video-sdk-unity',
            label: '版本 4.2.4',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.4_FULL.zip',
          },
          {
            id: '4.2.3-video-sdk-unity',
            label: '版本 4.2.3',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.3_FULL.zip',
          },
          {
            id: '4.2.2-video-sdk-unity',
            label: '版本 4.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.2_FULL.zip',
          },
          {
            id: '4.2.1-video-sdk-unity',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.1_FULL.zip',
          },
          {
            id: '4.2.0-video-sdk-unity',
            label: '版本 4.2.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.2.0_FULL.zip',
          },
          {
            id: '4.1.0-video-sdk-unity',
            label: '版本 4.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.1.0_FULL.zip',
          },
          {
            id: '4.0.0-video-sdk-unity',
            label: '版本 4.0.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_v4.0.0_FULL.zip',
          },
          {
            id: '3.7.1-video-sdk-unity',
            label: '版本 3.7.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTC_SDK_3.7.1_FULL.zip',
          },
        ],
      },
      {
        id: 'rtm-sdk-unity',
        label: 'Signaling SDK',
        info: '适用于低延时消息、信令、状态同步和频道管理的 SDK',
        versions: [
          {
            id: '2.3.1-rtm-sdk-unity',
            label: '版本 2.3.1（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTM_SDK_20261204_694_2.3.1.zip',
            md5: 'fa40f2c7473ca02d8c9b8e55878a74a3',
            packageName: 'io.agora.rtm',
            releaseDate: '2026 年 12 月 28 日',
          },
          {
            id: '2.1.9-rtm-sdk-unity',
            label: '版本 2.1.9',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTM_SDK_v2.1.9.zip',
            md5: '9aa4b2a542f3197ac9f905e20c5b7889',
            packageName: 'io.agora.rtm',
            releaseDate: '2024 年 1 月 25 日',
          },
          {
            id: '1.4.10-rtm-sdk-unity',
            label: '版本 1.4.10',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_Unity_RTM_SDK_1.4.10_20220726_163.zip',
          },
        ],
      },
      {
        id: 'chat-sdk-unity',
        label: 'Chat SDK',
        info: 'SDK for: Chat',
        versions: [
          {
            id: '1.3.1-chat-sdk-unity',
            label: '版本 1.3.1 （最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.3.1.unitypackage',
          },
          {
            id: '1.3.0-chat-sdk-unity',
            label: '版本 1.3.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.3.0.unitypackage',
          },
          {
            id: '1.2.2-chat-sdk-unity',
            label: '版本 1.2.2',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.2.2.unitypackage',
          },
          {
            id: '1.2.1-chat-sdk-unity',
            label: '版本 1.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.2.1.unitypackage',
          },
          {
            id: '1.2.0-chat-sdk-unity',
            label: '版本 1.2.0 ',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.2.0.unitypackage',
          },
          {
            id: '1.1.4-chat-sdk-unity',
            label: '版本 1.1.4',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.1.4.unitypackage',
          },
          {
            id: '1.1.3-chat-sdk-unity',
            label: '版本 1.1.3',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.1.3.unitypackage',
          },
          {
            id: '1.1.2-chat-sdk-unity',
            label: '版本 1.1.2',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.1.2.unitypackage',
          },
          {
            id: '1.1.1-chat-sdk-unity',
            label: '版本 1.1.1',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.1.1.unitypackage',
          },
          {
            id: '1.1.0-chat-sdk-unity',
            label: '版本 1.1.0',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.1.0.unitypackage',
          },
          {
            id: '1.0.9-chat-sdk-unity',
            label: '版本 1.0.9',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.0.9.unitypackage',
          },
          {
            id: '1.0.8-chat-sdk-unity',
            label: '版本 1.0.8',
            downloadLink:
              'https://download.agora.io/sdk/release/agora_chat_unity_sdk1.0.8.unitypackage',
          },
          {
            id: '1.0.5-chat-sdk-unity',
            label: '版本 1.0.5',
            downloadLink:
              'https://downloadsdk.easemob.com/downloads/SDK/Unity/Agora_Unity_Chat_SDK_1.0.5.unitypackage',
          },
        ],
      },
    ],
  },
  {
    id: 'unreal-engine',
    label: 'Unreal Engine',
    core: [
      {
        id: 'voice-sdk-unreal-engine',
        label: '语音 SDK',
        info: '适用于 Unreal Engine 应用纯音频互动场景的实时互动 SDK',
        versions: [
          {
            id: '4.5.1-voice-sdk-unreal-engine',
            label: '版本 4.5.1（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_VOICE_SDK_4.5.1_Unreal.zip',
            releaseDate: '2025 年 3 月 13 日',
          },
          {
            id: '4.5.0-voice-sdk-unreal-engine',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_VOICE_SDK_4.5.0_Unreal.zip',
          },
          {
            id: '4.4.0-voice-sdk-unreal-engine',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_VOICE_SDK_4.4.0_Unreal.zip',
          },
          {
            id: '4.2.1-voice-sdk-unreal-engine',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_VOICE_SDK_4.2.1_Unreal.zip',
          },
        ],
      },
      {
        id: 'video-sdk-unreal-engine',
        label: '视频 SDK',
        info: '适用于 Unreal Engine 应用音视频互动场景的实时互动 SDK',
        versions: [
          {
            id: '4.5.1-video-sdk-unreal-engine',
            label: '版本 4.5.1（最新）',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_FULL_SDK_4.5.1_Unreal.zip',
            releaseDate: '2025 年 3 月 13 日',
          },
          {
            id: '4.5.0-video-sdk-unreal-engine',
            label: '版本 4.5.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_FULL_SDK_4.5.0_Unreal.zip',
          },
          {
            id: '4.4.0-video-sdk-unreal-engine',
            label: '版本 4.4.0',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_FULL_SDK_4.4.0_Unreal.zip',
          },
          {
            id: '4.2.1-video-sdk-unreal-engine',
            label: '版本 4.2.1',
            downloadLink:
              'https://download.agora.io/sdk/release/Agora_RTC_Full_SDK_4.2.1_Unreal.zip',
          },
        ],
      },
    ],
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    core: [
      {
        id: 'agents-sdk-typescript',
        label: 'Agora Agents SDK',
        info: 'SDK for: Conversational AI — build and run server-side voice agents',
        versions: [
          {
            id: '2.3.1-agents-sdk-typescript',
            label: 'Version 2.3.1 (Latest)',
            packageManager:
              'https://www.npmjs.com/package/agora-agents/v/2.3.1',
          },
        ],
      },
    ],
  },
  {
    id: 'python',
    label: 'Python',
    core: [
      {
        id: 'agents-sdk-python',
        label: 'Agora Agents SDK',
        info: 'SDK for: Conversational AI — build and run server-side voice agents',
        versions: [
          {
            id: '2.3.0-agents-sdk-python',
            label: 'Version 2.3.0 (Latest)',
            packageManager: 'https://pypi.org/project/agora-agents/',
          },
        ],
      },
    ],
  },
  {
    id: 'go',
    label: 'Go',
    core: [
      {
        id: 'agents-sdk-go',
        label: 'Agora Agents SDK',
        info: 'SDK for: Conversational AI — build and run server-side voice agents',
        versions: [
          {
            id: '2.3.1-agents-sdk-go',
            label: 'Version 2.3.1 (Latest)',
            packageManager:
              'https://pkg.go.dev/github.com/AgoraIO/agora-agents-go/v2@v2.3.1',
          },
        ],
      },
    ],
  },
  zhCNRtsaSdkDownloadPlatform,
] as const;

// Retain source records while hiding classroom and IoT aPaaS downloads.
const hiddenSdkIds = /^(?:flexible-classroom|cloud-scene|proctor|iot)-sdk-/;

export const zhCNSdkDownloadPlatforms: readonly SdkDownloadPlatform[] =
  zhCNSdkDownloadSourcePlatforms.map((platform) => ({
    ...platform,
    core: platform.core.filter((product) => !hiddenSdkIds.test(product.id)),
    ...(platform.addOns
      ? {
          addOns: platform.addOns.filter(
            (product) => !hiddenSdkIds.test(product.id),
          ),
        }
      : {}),
  }));
