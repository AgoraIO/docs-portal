import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ApiCenterMigrationRun } from '../../scripts/lib/api-center/migration-framework.mjs';
import { stripRetiredCnClientRtmpMarkdown } from './retired-cn-client-rtmp.mjs';
import { getLLMText, source } from './source.server';

const noticePath = 'realtime-media/rtc/reference/client-rtmp-sunset';

describe('Chinese client RTMP sunset notice', () => {
  it('preserves the independent notice when an older API sunset document is reimported', () => {
    const run = new ApiCenterMigrationRun({
      repoRoot: process.cwd(),
      manifest: {},
      previous: { files: [] },
    });
    const path =
      'content/docs/zh-CN/api-reference/rtc/android/(current)/rtc-api-sunset.mdx';
    const result = run.planMdx({
      page: {
        requestedUrl:
          'https://doc.shengwang.cn/api-ref/rtc/android/API/rtc_api_sunset',
        sourceResolution: {
          targetPath: path,
          type: 'generated-html',
          generator: 'oxygen',
          sourcePath: 'html-docs/rtc/Android/API/rtc_api_sunset.html',
        },
      },
      title: 'API 下架说明',
      description: undefined,
      extraFrontmatter: undefined,
      body: '## 已废弃 API\n\n| API | 版本 |\n| --- | --- |\n| existingApi | v4.0.0 |',
    });
    if (!result) throw new Error('The API sunset document must remain public');
    const text = result.contents.toString();
    expect(text).toContain(`/zh-CN/${noticePath}`);
    expect(text).toContain('RESTful API');
    expect(text).toContain('| existingApi | v4.0.0 |');
    expect(text.indexOf(':::info')).toBeLessThan(text.indexOf('## 已废弃 API'));
    expect(stripRetiredCnClientRtmpMarkdown(text, path).body).toBe(text);
  });
  it('publishes the affected APIs and real service guides without assigning an SDK version', async () => {
    const page = source.getPage(noticePath.split('/'), 'zh-CN');
    expect(page).toBeDefined();
    if (!page) throw new Error('Missing sunset notice');
    const markdown = await getLLMText(page);
    expect(markdown).toContain('startRtmpStreamWithoutTranscoding');
    expect(markdown).toContain('startLiveStreaming');
    expect(markdown).toContain('RESTful API');
    expect(markdown).toContain(
      '/zh-CN/realtime-media/media-push/build/enable-media-push/call-api',
    );
    for (const name of [
      'startRtmpStreamWithoutTranscodingEx',
      'startRtmpStreamWithTranscodingEx',
      'stopRtmpStreamEx',
      'updateRtmpTranscodingEx',
      'LiveStreamAdvancedFeature',
      'LiveStreamingTranscodingImage',
    ])
      expect(markdown).toContain(name);
    const raw = readFileSync(`content/docs/zh-CN/${noticePath}.mdx`, 'utf8');
    expect(raw).not.toMatch(/\bv\d+\.\d+|\b4\.7\.\d+|\b4\.25\.\d+|TBD/);
    expect(raw).not.toMatch(/SDK 已删除|SDK 中删除/);
  });

  it('keeps the release notice outside every platform and published version entry', () => {
    const text = readFileSync(
      'content/docs/zh-CN/realtime-media/rtc/reference/release-notes.mdx',
      'utf8',
    );
    const beforePlatforms = text.slice(0, text.indexOf('<PlatformStructured'));
    expect(beforePlatforms).toContain(`/zh-CN/${noticePath}`);
    expect(beforePlatforms).toContain('RESTful API');
    expect(beforePlatforms).not.toMatch(/<Accordion|v4\.7\.1|v4\.25\.0/);
  });

  it.each(['android', 'ios', 'macos', 'cpp-all-platforms', 'harmonyos'])(
    'links the independent notice from the %s API sunset page',
    (platform) => {
      const text = readFileSync(
        `content/docs/zh-CN/api-reference/rtc/${platform}/(current)/rtc-api-sunset.mdx`,
        'utf8',
      );
      const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');
      expect(body).toMatch(/^\s*:::info\[客户端旁路推流 API 文档下线\]/);
      expect(body).toContain(`/zh-CN/${noticePath}`);
    },
  );

  it('upgrades a stale imported notice without duplicating it or changing other SDK warnings', () => {
    const path =
      'content/docs/zh-CN/api-reference/rtc/android/(current)/rtc-api-sunset.mdx';
    const old = `---\ntitle: API 下架说明\n---\n\n:::caution[SDK 兼容性说明]\nPreserve this SDK warning.\n:::\n\n:::caution[客户端 RTMP 推流 API 下架通知]\n旧通知：[详情](/zh-CN/${noticePath})。\n:::\n\n## 已废弃 API\n\nExisting version history.\n`;
    const result = stripRetiredCnClientRtmpMarkdown(old, path).body;
    expect(result.match(new RegExp(noticePath, 'g'))).toHaveLength(1);
    expect(result).not.toContain('旧通知');
    expect(result).toContain(':::info');
    expect(result).toContain(':::caution[SDK 兼容性说明]');
    expect(result).toContain('Existing version history.');
    expect(result.startsWith('---\ntitle: API 下架说明\n---')).toBe(true);
    expect(stripRetiredCnClientRtmpMarkdown(result, path).body).toBe(result);
  });

  it.each([
    ['realtime-media', 'media-push'],
    [
      'realtime-media',
      'media-push',
      'build',
      'enable-media-push',
      'enable-service',
    ],
    ['realtime-media', 'media-push', 'build', 'enable-media-push', 'call-api'],
    [
      'realtime-media',
      'media-push',
      'build',
      'enable-media-push',
      'http-basic-auth',
    ],
    ['api-reference', 'api-ref', 'media-push', 'create'],
  ])('resolves the migration destination %s', (...slugs) => {
    expect(source.getPage(slugs, 'zh-CN')).toBeDefined();
  });

  it('keeps the English publication outside the new notice scope', () => {
    expect(existsSync(`content/docs/en/${noticePath}.mdx`)).toBe(false);
    expect(source.getPage(noticePath.split('/'), 'en')).toBeUndefined();
    const english = readFileSync(
      'content/docs/en/realtime-media/rtc/reference/release-notes.mdx',
      'utf8',
    );
    expect(
      english.slice(0, english.indexOf('<PlatformStructured')),
    ).not.toContain('client-rtmp-sunset');
  });
});
