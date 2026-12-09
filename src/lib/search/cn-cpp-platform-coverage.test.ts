// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { selectPlatformMarkdown } from '../../test/platform-markdown';
import {
  exportPublishedCnRecords,
  extractPublishedCnSections,
} from './cn-records.server';

const api = '/zh-CN/api-reference/rtc/cpp-all-platforms';
const guide = '/zh-CN/realtime-media/rtc/build';
async function nativeSections(leaf: string) {
  const url = `${api}/${leaf}`;
  return extractPublishedCnSections(
    { url, canonicalPath: url, markdownPath: `${url}.md` },
    { url, title: leaf },
    (
      await readFile(
        `content/docs/zh-CN/api-reference/rtc/cpp-all-platforms/(current)/${leaf}.mdx`,
        'utf8',
      )
    ).replace(/^---\n[\s\S]*?\n---\n/, ''),
  );
}

describe('CN C++ platform applicability', () => {
  it('indexes native RTC joinChannel overloads as Windows APIs', async () => {
    const sections = await nativeSections('channel');
    const overloads = sections.filter((s) =>
      /^joinChannel \[/.test(s.sectionTitle),
    );
    expect(overloads).toHaveLength(2);
    for (const section of overloads)
      expect(section.platform).toEqual(['cpp-all-platforms', 'windows']);
  });

  it('keeps mobile-only camera methods and their children out of Windows', async () => {
    const sections = await nativeSections('video/camera-capture');
    const mobile = sections.filter((s) =>
      s.headingPath.includes('setCameraStabilizationMode'),
    );
    expect(mobile.length).toBeGreaterThan(1);
    for (const section of mobile)
      expect(section.platform).toEqual(['cpp-all-platforms']);
    expect(
      sections.find((s) => s.sectionTitle === 'startCameraCapture')?.platform,
    ).toContain('windows');
  });

  it('keeps the desktop screen-capture overload separate from mobile', async () => {
    const sections = await nativeSections('video/screencapture');
    for (const section of sections.filter((s) =>
      s.headingPath.includes('startScreenCapture [1/2]'),
    ))
      expect(section.platform).not.toContain('windows');
    expect(
      sections.find((s) => s.sectionTitle === 'startScreenCapture [2/2]')
        ?.platform,
    ).toContain('windows');
  });

  it('keeps a mobile-only structure and its fields out of Windows', async () => {
    const sections = await nativeSections('class-deviceinfo');
    expect(sections.length).toBeGreaterThan(0);
    expect(sections.every((s) => !s.platform?.includes('windows'))).toBe(true);
  });

  it('applies an enum-class restriction to renderer-recovered values', async () => {
    const url = `${api}/enum-camerafocallengthtype`;
    const markdown = (
      await readFile(
        'content/docs/zh-CN/api-reference/rtc/cpp-all-platforms/(current)/enum-camerafocallengthtype.mdx',
        'utf8',
      )
    ).replace(/^---\n[\s\S]*?\n---\n/, '');
    const name = 'CAMERA_FOCAL_LENGTH_WIDE_ANGLE';
    const sourceAnchors = extractPublishedCnSections(
      { url, canonicalPath: url, markdownPath: 'api.md' },
      { url, title: 'CAMERA_FOCAL_LENGTH_TYPE' },
      markdown,
    )
      .filter((s) => s.url.includes('#'))
      .map((s) => `<h2 id="${s.url.split('#')[1]}">${s.sectionTitle}</h2>`)
      .join('');
    const records = await exportPublishedCnRecords({
      pages: [{ url, title: 'CAMERA_FOCAL_LENGTH_TYPE' }],
      routes: [{ url, canonicalPath: url, markdownPath: 'api.md' }],
      readMarkdown: async () => markdown,
      readRenderedHtml: async () =>
        `<article data-static-docs-body>${sourceAnchors}<table><tr data-parameter-item><th scope="row"><a id="wide-angle"></a><code>${name}</code></th><td data-parameter-description>Wide angle</td></tr></table></article>`,
    });
    const field = records.find((s) => s.sectionTitle === name);
    expect(field).toBeDefined();
    expect(field?.platform).toEqual(['cpp-all-platforms']);
    expect(records.every((s) => !s.platform?.includes('windows'))).toBe(true);
  });

  it('recognizes authored restrictions that name their own member', async () => {
    const sections = await nativeSections('device-management/video-device');
    for (const name of [
      'isCameraExposurePositionSupported',
      'isCameraAutoExposureFaceModeSupported',
      'isCameraAutoFocusFaceModeSupported',
      'isCameraFaceDetectSupported',
      'setCameraExposurePosition',
      'setCameraTorchOn',
    ]) {
      const member = sections.filter((s) => s.headingPath.includes(name));
      expect(member.length, name).toBeGreaterThan(1);
      expect(
        member.every((s) => !s.platform?.includes('windows')),
        name,
      ).toBe(true);
    }
  });

  it.each(['鸿蒙', 'HarmonyOS'])(
    'keeps HarmonyOS-only enum values out of Windows (%s)',
    async (platformName) => {
      const url = `${api}/enum-localvideostreamreason`;
      const markdown = (
        await readFile(
          'content/docs/zh-CN/api-reference/rtc/cpp-all-platforms/(current)/enum-localvideostreamreason.mdx',
          'utf8',
        )
      )
        .replace(/^---\n[\s\S]*?\n---\n/, '')
        .replaceAll('鸿蒙', platformName);
      const sourceAnchors = extractPublishedCnSections(
        { url, canonicalPath: url, markdownPath: 'api.md' },
        { url, title: 'LOCAL_VIDEO_STREAM_REASON' },
        markdown,
      )
        .filter((s) => s.url.includes('#'))
        .map((s) => `<h2 id="${s.url.split('#')[1]}">${s.sectionTitle}</h2>`)
        .join('');
      const values = [
        ...markdown.matchAll(
          /<a id="([^"]+)"><\/a>\s*<Parameter name="([^"]+)">([\s\S]*?)<\/Parameter>/g,
        ),
      ];
      const rows = values
        .map(
          ([, id, name, description]) =>
            `<tr data-parameter-item><th scope="row"><a id="${id}"></a><code>${name}</code></th><td data-parameter-description>${description}</td></tr>`,
        )
        .join('');
      const records = await exportPublishedCnRecords({
        pages: [{ url, title: 'LOCAL_VIDEO_STREAM_REASON' }],
        routes: [{ url, canonicalPath: url, markdownPath: 'api.md' }],
        readMarkdown: async () => markdown,
        readRenderedHtml: async () =>
          `<article data-static-docs-body>${sourceAnchors}<table>${rows}</table></article>`,
      });
      for (const name of [
        'LOCAL_VIDEO_STREAM_REASON_SCREEN_CAPTURE_STOPPED_BY_USER',
        'LOCAL_VIDEO_STREAM_REASON_SCREEN_CAPTURE_INTERRUPTED_BY_OTHER',
        'LOCAL_VIDEO_STREAM_REASON_SCREEN_CAPTURE_STOPPED_BY_CALL',
      ]) {
        const value = records.find((s) => s.sectionTitle === name);
        expect(value, name).toBeDefined();
        expect(value?.platform, name).toEqual(['cpp-all-platforms']);
      }
      expect(
        records.find((s) => s.sectionTitle === 'LOCAL_VIDEO_STREAM_REASON_OK')
          ?.platform,
      ).toContain('windows');
      expect(
        records.find(
          (s) =>
            s.sectionTitle ===
            'LOCAL_VIDEO_STREAM_REASON_SCREEN_CAPTURE_EXCLUDE_WINDOW_FAILED',
        )?.platform,
      ).toContain('windows');
    },
  );

  it('does not apply a referenced member restriction to a different method', () => {
    const url = `${api}/device-management/video-device`;
    const sections = extractPublishedCnSections(
      { url, canonicalPath: url, markdownPath: 'api.md' },
      { url, title: 'Device management' },
      '# Device management\n\n## configureDesktopCamera\n\nThe related isCameraExposurePositionSupported 方法仅适用于 Android 和 iOS 平台。',
    );
    expect(sections[0].platform).toContain('windows');
  });

  it('keeps native and C# sections distinct in one Windows guide', async () => {
    const url = '/zh-CN/realtime-media/rtc/get-started/quick-start';
    const records = await exportPublishedCnRecords({
      pages: [{ url, title: 'Quick start' }],
      routes: [
        {
          url: `${url}/windows`,
          canonicalPath: url,
          markdownPath: 'guide.md',
          platform: 'windows',
          defaultPlatform: 'windows',
        },
      ],
      readMarkdown: async () =>
        '# Quick start\n\n## Native [#native]\n\n```cpp\nengine->joinChannel(token, channel, uid, options);\n```\n\n## CSharp [#csharp]\n\n```csharp\nengine_.JoinChannel(token, channel, 0, options);\n```',
      readRenderedHtml: async () =>
        '<article data-static-docs-body><button id="cpp-tab">C++</button><button id="cs-tab">C#</button><div data-mdx-tab-value="windows" aria-labelledby="cpp-tab"><h2 id="native">Native</h2><p>Native joinChannel</p></div><div data-mdx-tab-value="csharp" aria-labelledby="cs-tab"><h2 id="csharp">CSharp</h2><p>CSharp JoinChannel</p></div></article>',
    });
    expect(records.find((s) => s.sectionTitle === 'Native')?.platform).toEqual([
      'windows',
      'cpp-all-platforms',
    ]);
    expect(records.find((s) => s.sectionTitle === 'CSharp')?.platform).toEqual([
      'windows',
      'csharp',
    ]);
  });

  it.each(['audio/raw-audio-data', 'advanced-channel/media-relay'])(
    'indexes the real Windows C++ guide %s for both C++ filters',
    async (leaf) => {
      const url = `${guide}/${leaf}`;
      const markdown = selectPlatformMarkdown(
        await readFile(
          `content/docs/zh-CN/realtime-media/rtc/build/${leaf}.mdx`,
          'utf8',
        ),
        'windows',
      );
      const sections = extractPublishedCnSections(
        {
          url: `${url}/windows`,
          canonicalPath: url,
          markdownPath: 'guide.md',
          platform: 'windows',
          defaultPlatform: 'android',
        },
        { url, title: leaf },
        markdown,
      );
      expect(sections.length).toBeGreaterThan(0);
      expect(
        sections.every((s) => s.platform?.includes('cpp-all-platforms')),
      ).toBe(true);
      expect(sections.every((s) => s.url.startsWith(`${url}/windows`))).toBe(
        true,
      );
    },
  );

  it.each(['android', 'macos', 'unity'] as const)(
    'does not label %s guide examples as native C++',
    async (platform) => {
      const url = `${guide}/audio/raw-audio-data`;
      const markdown = selectPlatformMarkdown(
        await readFile(
          'content/docs/zh-CN/realtime-media/rtc/build/audio/raw-audio-data.mdx',
          'utf8',
        ),
        platform,
      );
      const sections = extractPublishedCnSections(
        {
          url: `${url}/${platform}`,
          canonicalPath: url,
          markdownPath: 'guide.md',
          platform,
          defaultPlatform: 'android',
        },
        { url, title: 'raw audio' },
        markdown,
      );
      expect(
        sections.every((s) => !s.platform?.includes('cpp-all-platforms')),
      ).toBe(true);
    },
  );

  it.each(['', '\n```cpp\n// Server-side Token builder example.\n```'])(
    'does not label a Windows C# guide as C++ with supplemental code %s',
    (supplement) => {
      const url = `${guide}/audio/csharp-example`;
      const sections = extractPublishedCnSections(
        {
          url: `${url}/windows`,
          canonicalPath: url,
          markdownPath: 'guide.md',
          platform: 'windows',
          defaultPlatform: 'windows',
        },
        { url, title: 'C# example' },
        `# C#\n\n## Example\n\n\`\`\`csharp\nengine.RegisterAudioFrameObserver(observer);\n\`\`\`${supplement}`,
      );
      expect(sections.every((s) => s.platform?.join(',') === 'windows')).toBe(
        true,
      );
    },
  );
});
