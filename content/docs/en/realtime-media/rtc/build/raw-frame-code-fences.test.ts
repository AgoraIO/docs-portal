import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Code } from 'mdast';
import type { MdxJsxFlowElement } from 'mdast-util-mdx-jsx';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import type { Node, Parent } from 'unist';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';

const parser = unified().use(remarkParse).use(remarkMdx);
type SnippetContract = {
  anchor: string;
  required: string[];
};
type PlatformContract = {
  platform: string;
  language: string;
  snippets: SnippetContract[];
};
type DocumentContract = {
  file: string;
  platforms: PlatformContract[];
};

const java: PlatformContract = {
  platform: 'android',
  language: 'java',
  snippets: [{
    anchor: 'engine.registerAudioFrameObserver(',
    required: [
      'engine.setPlaybackAudioFrameBeforeMixingParameters(',
      'getObservedAudioFramePosition()',
      'Constants.POSITION_BEFORE_MIXING',
      'onPlaybackAudioFrameBeforeMixing(',
      'ByteBuffer buffer',
    ],
  }],
};
const kotlin: PlatformContract = {
  platform: 'android',
  language: 'kotlin',
  snippets: [{
    anchor: 'engine.registerAudioFrameObserver(',
    required: [
      'engine.setPlaybackAudioFrameBeforeMixingParameters(',
      'getObservedAudioFramePosition()',
      'Constants.POSITION_BEFORE_MIXING',
      'onPlaybackAudioFrameBeforeMixing(',
      'buffer: ByteBuffer',
    ],
  }],
};
const swiftAudio = (platform: string): PlatformContract => ({
  platform,
  language: 'swift',
  snippets: [{
    anchor: 'func setupRawAudio(',
    required: [
      'setPlaybackAudioFrameBeforeMixingParametersWithSampleRate(',
      'channel: 1, samplesPerCall: 4410',
      'extension RawAudioDataMain: AgoraAudioFrameDelegate',
      'func onPlaybackAudioFrame(beforeMixing',
    ],
  }],
});
const swiftVideo = (platform: string): PlatformContract => ({
  platform,
  language: 'swift',
  snippets: [{
    anchor: 'func setupRawVideo(',
    required: [
      'guard agoraKit.setVideoFrameDelegate(self)',
      'func getVideoFrameProcessMode()',
      'return .readWrite',
      'func onCapture(',
      'sourceType: AgoraVideoSourceType',
      'func onRenderVideoFrame(',
    ],
  }],
});
const cpp: PlatformContract = {
  platform: 'windows',
  language: 'cpp',
  snippets: [{
    anchor: 'bool CAgoraCaptureAduioDlg::EnableCustomAudioRendering()',
    required: [
      'AutoPtr<agora::media::IMediaEngine>',
      'if (!mediaEngine.queryInterface(',
      'mediaEngine->setExternalAudioSink(',
      'true, m_renderAudioInfo.sampleRate, m_renderAudioInfo.channels',
      'return result == 0',
    ],
  }, {
    anchor: 'void CAgoraCaptureAduioDlg::PullAudioFrameThread(',
    required: [
      'if (!mediaEngine.queryInterface(',
      'mediaEngine->pullAudioFrame(',
      'audioFrame.samplesPerChannel * audioFrame.channels * audioFrame.bytesPerSample',
      'delete[] static_cast<BYTE*>(audioFrame.buffer)',
    ],
  }],
};
const documents: DocumentContract[] = [
  {
    file: 'content/docs/zh-CN/realtime-media/rtc/build/audio/raw-audio-data.mdx',
    platforms: [java, swiftAudio('ios'), swiftAudio('macos')],
  },
  {
    file: 'content/docs/en/realtime-media/rtc/build/customize-audio-processing/stream-raw-audio.mdx',
    platforms: [java, kotlin, swiftAudio('ios'), swiftAudio('macos')],
  },
  {
    file: 'content/docs/en/realtime-media/rtc/build/capture-and-render-video/raw-video-processing.mdx',
    platforms: [swiftVideo('ios'), swiftVideo('macos')],
  },
  {
    file: 'content/docs/zh-CN/realtime-media/rtc/build/video/raw-video-data.mdx',
    platforms: [swiftVideo('ios'), swiftVideo('macos')],
  },
  {
    file: 'content/docs/zh-CN/realtime-media/rtc/build/audio/custom-audio-source.mdx',
    platforms: [cpp],
  },
  {
    file: 'content/docs/en/realtime-media/rtc/build/customize-audio-processing/custom-audio.mdx',
    platforms: [cpp],
  },
];

function collectCodeBlocks(source: string) {
  const blocks: { platform?: string; node: Code }[] = [];
  function walk(node: Node, platform?: string) {
    if (node.type === 'mdxJsxFlowElement') {
      const element = node as MdxJsxFlowElement;
      if (element.name === 'PlatformStructured') {
        const attribute = element.attributes.find(
          (item) => item.type === 'mdxJsxAttribute' && item.name === 'platform',
        );
        if (attribute?.type === 'mdxJsxAttribute' && typeof attribute.value === 'string') {
          platform = attribute.value;
        }
      }
    }
    if (node.type === 'code') blocks.push({ platform, node: node as Code });
    for (const child of (node as Parent).children ?? []) walk(child, platform);
  }
  walk(parser.parse(source));
  return blocks;
}

function assertContract(source: string, contract: PlatformContract) {
  const blocks = collectCodeBlocks(source).filter(
    ({ platform, node }) => platform === contract.platform && node.lang === contract.language,
  );
  for (const snippet of contract.snippets) {
    const block = blocks.find(({ node }) => node.value.includes(snippet.anchor));
    if (!block) throw new Error(`Missing ${contract.platform}/${contract.language} code: ${snippet.anchor}`);
    for (const required of snippet.required) {
      if (!block.node.value.includes(required)) {
        throw new Error(`Outside expected ${contract.platform}/${contract.language} code block: ${required}`);
      }
    }
  }
}

describe('RTC raw-frame examples remain in their platform and language code nodes', () => {
  for (const { file, platforms } of documents) {
    const source = readFileSync(resolve(process.cwd(), file), 'utf8');
    it(`parses ${file}`, () => {
      expect(() => parser.parse(source)).not.toThrow();
    });
    for (const contract of platforms) {
      it(`keeps ${file} ${contract.platform}/${contract.language} SDK snippets fenced`, () => {
        assertContract(source, contract);
      });
    }
  }

  const audioSource = readFileSync(resolve(process.cwd(), documents[0].file), 'utf8');
  it('rejects a required configuration line moved into parseable prose', () => {
    const line = audioSource.split('\n').find(
      (value) => value.startsWith('engine.setPlaybackAudioFrameBeforeMixingParameters('),
    );
    if (!line) throw new Error('Expected the Android before-mixing configuration');
    const changed = `${audioSource.replace(line, '')}\n\n${line}\n`;
    expect(() => parser.parse(changed)).not.toThrow();
    expect(() => assertContract(changed, java)).toThrow('Outside expected android/java code block');
  });

  it('rejects SDK code assigned the wrong fence language', () => {
    const changed = audioSource.replace('```java', '```text');
    expect(() => parser.parse(changed)).not.toThrow();
    expect(() => assertContract(changed, java)).toThrow('Missing android/java code');
  });
});
