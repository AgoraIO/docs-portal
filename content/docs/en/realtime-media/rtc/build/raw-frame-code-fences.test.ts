import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';

const parser = unified().use(remarkParse).use(remarkMdx);
const files = [
  'content/docs/zh-CN/realtime-media/rtc/build/audio/raw-audio-data.mdx',
  'content/docs/en/realtime-media/rtc/build/customize-audio-processing/stream-raw-audio.mdx',
  'content/docs/en/realtime-media/rtc/build/capture-and-render-video/raw-video-processing.mdx',
  'content/docs/zh-CN/realtime-media/rtc/build/audio/custom-audio-source.mdx',
  'content/docs/en/realtime-media/rtc/build/customize-audio-processing/custom-audio.mdx',
];

describe('RTC raw-frame examples stay inside their Markdown code fences', () => {
  for (const file of files) {
    it(`parses ${file}`, () => {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8');
      expect(() => parser.parse(source)).not.toThrow();
    });
  }
});
