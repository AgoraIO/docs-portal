import { compile } from '@mdx-js/mdx';
import { describe, expect, it } from 'vitest';
import { createDocsMdxOptions } from '../mdx/docs-preset';
import type { CompiledApiPage } from './types';

const path =
  '/repo/content/docs/zh-CN/api-reference/rtc/android/(current)/network.mdx';
async function extract(source: string, filename = path) {
  const options = await createDocsMdxOptions('cn')('bundler');
  const result = await compile(
    { value: source, path: filename },
    { ...options, rehypePlugins: [] },
  );
  const exports = (result.data as Record<string, unknown>)['mdx-export'] as
    | { name: string; value: unknown }[]
    | undefined;
  return exports?.find((entry) => entry.name === 'rtcApiMembers')?.value as
    | CompiledApiPage
    | undefined;
}
const method = (id: string, name: string, body = 'A description.') =>
  `<a id="${id}"></a>\n\n## ${name}\n\n${body}\n\n<a id="${id}__prototype"></a>\n\n\`\`\`java\npublic int ${name}();\n\`\`\``;

describe('RTC member metadata from the real remark pipeline', () => {
  it('uses rendered heading IDs and keeps child headings in their owning member', async () => {
    const data = await extract(
      `${method('api_irtcengine_score', 'score')}\n\n### 返回值\n\nA result.\n\n## General notes\n\nNo current API.`,
    );
    expect(data?.members).toHaveLength(1);
    expect(data?.members[0]).toMatchObject({
      anchor: 'api_irtcengine_score',
      headingId: 'score',
      name: 'score',
      kind: 'method',
      signature: 'public int score();',
    });
    expect(data?.headings).toEqual([
      { id: 'score', depth: 2, member: 'api_irtcengine_score' },
      { id: '返回值', depth: 3, member: 'api_irtcengine_score' },
      { id: 'general-notes', depth: 2, member: null },
    ]);
  });
  it('keeps overloads separate and does not turn generic aliases into another member', async () => {
    const data = await extract(
      `<a id="api_irtcengine_joinchannel"></a>\n\n${method('api_irtcengine_joinchannel1', 'joinChannel [1/2]')}\n\n${method('api_irtcengine_joinchannel2', 'joinChannel [2/2]')}`,
    );
    expect(data?.members.map((m) => m.anchor)).toEqual([
      'api_irtcengine_joinchannel1',
      'api_irtcengine_joinchannel2',
    ]);
    expect(data?.members[0].aliases).toContain('api_irtcengine_joinchannel');
  });
  it('reports page-wide duplicate aliases without removing a uniquely anchored member', async () => {
    const data = await extract(
      `<a id="score"></a>\n\n${method('api_irtcengine_score', 'score')}`,
    );
    expect(data?.duplicateIds).toContain('score');
    expect(data?.members).toHaveLength(1);
    expect(data?.members[0].aliases).not.toContain('score');
  });
  it('does not bind a duplicate explicit member root or unmarked heading to an API', async () => {
    const data = await extract(
      `${method('api_irtcengine_score', 'score')}\n\n${method('api_irtcengine_score', 'score')}\n\n## Unmarked\n\n\`\`\`java\nint guess();\n\`\`\``,
    );
    expect(data?.members).toHaveLength(0);
    expect(data?.duplicateIds).toContain('api_irtcengine_score');
  });
  it('fingerprints the member evidence independently from unrelated sections', async () => {
    const first = await extract(
      `${method('api_irtcengine_score', 'score')}\n\n## Notes\n\nOne.`,
    );
    const unrelated = await extract(
      `${method('api_irtcengine_score', 'score')}\n\n## Notes\n\nTwo.`,
    );
    const changedMode = await extract(
      method('api_irtcengine_score', 'score', 'Now asynchronous.'),
    );
    expect(first?.fingerprint).not.toBe(unrelated?.fingerprint);
    expect(first?.members[0].fingerprint).toBe(
      unrelated?.members[0].fingerprint,
    );
    expect(first?.members[0].fingerprint).not.toBe(
      changedMode?.members[0].fingerprint,
    );
  });
  it.each([
    '/repo/content/docs/en/api-reference/rtc/android/network.mdx',
    '/repo/content/docs/zh-CN/api-reference/rtc/android/4.6.0/network.mdx',
    '/repo/content/docs/zh-CN/api-reference/rtc/react-native/(current)/network.mdx',
  ])(
    'does not expose metadata outside the current supported source corpus: %s',
    async (filename) => {
      expect(
        await extract(method('api_irtcengine_score', 'score'), filename),
      ).toBeUndefined();
    },
  );
});

describe('standalone Oxygen members', () => {
  it('uses the real prototype anchor and owns parameter headings without inventing a root ID', async () => {
    const options = await createDocsMdxOptions('cn')('bundler');
    const file = await compile(
      {
        path: '/repo/content/docs/zh-CN/api-reference/rtc/android/(current)/api-engine-score.mdx',
        value:
          '<a id="api_engine_score__prototype"></a>\n\n```java\nint score();\n```\n\n## 参数\n\nParameters.\n\n## 返回值\n\nValue.',
        data: {
          frontmatter: {
            title: 'score',
            _migration: {
              generator: 'oxygen',
              sourceUrl:
                'https://doc.shengwang.cn/api-ref/rtc/android/API/api_engine_score',
            },
          },
        },
      },
      { ...options, rehypePlugins: [] },
    );
    const exports = (file.data as Record<string, unknown>)['mdx-export'] as {
      name: string;
      value: CompiledApiPage;
    }[];
    const data = exports.find((entry) => entry.name === 'rtcApiMembers')?.value;
    if (!data) throw new Error('Missing compiled metadata');
    expect(data.singleMember).toBe('api_engine_score__prototype');
    expect(data.members[0]).toMatchObject({
      conceptId: 'api_engine_score',
      anchor: 'api_engine_score__prototype',
      headingIndex: -1,
      name: 'score',
    });
    expect(data.members[0].aliases).not.toContain('api_engine_score');
    expect(
      data.headings.every((heading) => heading.member === data.singleMember),
    ).toBe(true);
  });
});
