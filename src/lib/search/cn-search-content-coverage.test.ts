import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { describe, expect, it } from 'vitest';
import { selectPlatformMarkdown } from '../../test/platform-markdown';

const read = (path: string) =>
  readFileSync(`content/docs/zh-CN/${path}.mdx`, 'utf8');
const metadata = (source: string) =>
  load(source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '') as {
    searchProducts?: string[];
  };

describe('published search coverage from maintained content', () => {
  it.each([
    'quickstart',
    'user-guides/manage-member',
    'user-guides/manage-authentication',
    'user-guides/token-info',
    'user-guides/usage',
    'user-guides/user-identity-verification',
  ])(
    'declares console applicability for the actual console guide %s',
    (leaf) => {
      expect(metadata(read(`introduction/${leaf}`)).searchProducts).toContain(
        'console',
      );
    },
  );
  it.each(['about', 'security/privacy', 'security/whitepaper', 'glossary'])(
    'does not classify unrelated introduction content as console: %s',
    (leaf) => {
      expect(
        metadata(read(`introduction/${leaf}`)).searchProducts ?? [],
      ).not.toContain('console');
    },
  );
  it('publishes an actual RN quick-start body with the authoritative complete code sample', () => {
    const source = read('realtime-media/rtm/get-started/quick-start');
    const rn = selectPlatformMarkdown(source, 'react-native');
    expect(rn).toContain('agora-react-native-rtm');
    expect(rn).toContain('createAgoraRtmClient');
    expect(rn).toContain('运行和测试');
    expect(rn).toContain('App.tsx');
    let sample: string | undefined;
    visit(unified().use(remarkParse).parse(rn), 'code', (node) => {
      if (node.lang === 'tsx' && node.value.startsWith('import React'))
        sample = node.value;
    });
    expect(sample).toBeDefined();
    if (sample === undefined)
      throw new Error('Authoritative RN sample missing');
    // Source receipt: Doc-Source-Private b562d1a, implementation/react-native.mdx.
    expect(
      createHash('sha256')
        .update(
          sample
            .split('\n')
            .map((line) => line.trimEnd())
            .join('\n')
            .trimEnd(),
        )
        .digest('hex'),
    ).toBe('1440062306bfd7bfbff83a23307a71285034d6d59044a8a8d791dde6f7fdc569');
    expect(selectPlatformMarkdown(source, 'android')).not.toContain(
      'agora-react-native-rtm',
    );
  });
});
