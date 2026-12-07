import type { CheerioAPI } from 'cheerio';
import { isSamePathOrDescendant } from '../docs-routing';
import { getCnSearchRoutePlatform } from './cn-route-platform.mjs';
import {
  type CnSearchPlatform,
  cnClientCppPlatform,
  cnRtcCppPlatform,
} from './cn-search-platforms';
import type { SearchSection } from './kb-record';

// These scopes follow the CN SDK publication directories and the API catalog's
// client/server ownership. The nested Web SDK is a separate version publication
// in rtc/react-sdk/meta.json and takes precedence over the React parent.
const sdkPlatforms: { scope: string; platforms: CnSearchPlatform[] }[] = [
  {
    scope: '/zh-CN/api-reference/rtc/react-sdk/web-sdk',
    platforms: ['web'],
  },
  {
    scope: '/zh-CN/api-reference/rtc/react-sdk',
    platforms: ['react'],
  },
  {
    scope: '/zh-CN/api-reference/rtc/csharp-windows',
    platforms: ['csharp', 'windows'],
  },
  {
    scope: '/zh-CN/api-reference/rtm/android',
    platforms: ['android'],
  },
  {
    scope: '/zh-CN/api-reference/rtm/cpp',
    platforms: [cnClientCppPlatform],
  },
];

export function getCnSearchSdkPlatforms(path: string) {
  return sdkPlatforms.find(({ scope }) => isSamePathOrDescendant(path, scope))
    ?.platforms;
}

export function getCnSearchGuidePlatforms(
  path: string,
  platform: string,
  markdown: string,
) {
  // RTC publishes native C++ guides in its Windows panel. The authored SDK
  // link or C++ example establishes applicability; other Windows SDKs stay separate.
  const csharpReference =
    /\/api-reference\/rtc\/(?:csharp-windows|unity)\//.test(markdown);
  const nativeSdkReference = /\/api-reference\/rtc\/cpp-all-platforms\//.test(
    markdown,
  );
  const nativeExample = /^\s*`{3,}(?:cpp|cxx|c\+\+)(?:\s|$)/m.test(markdown);
  const csharpExample = /^\s*`{3,}(?:csharp|cs|c#)(?:\s|$)/m.test(markdown);
  const nativeWindowsGuide =
    platform === 'windows' &&
    isSamePathOrDescendant(path, '/zh-CN/realtime-media/rtc') &&
    !csharpReference &&
    (nativeSdkReference || (nativeExample && !csharpExample));
  return nativeWindowsGuide
    ? ['windows', cnRtcCppPlatform]
    : [getCnSearchRoutePlatform(path, platform)];
}

/** Mixed Windows guides keep their authored native/C# tab ownership per section. */
export function applyCnSearchGuidePlatforms(
  sections: SearchSection[],
  html?: CheerioAPI,
) {
  const first = sections[0];
  if (
    !html ||
    !first?.platform?.includes('windows') ||
    !isSamePathOrDescendant(
      first.canonicalUrl ?? '',
      '/zh-CN/realtime-media/rtc',
    )
  )
    return sections;
  const byId = new Map(
    html('[id]')
      .toArray()
      .map((element) => [html(element).attr('id'), element]),
  );
  return sections.map((section) => {
    const target = byId.get(section.url.split('#')[1]);
    if (!target) return section;
    const panel = html(target).closest('[data-mdx-tab-value]');
    const value = panel.attr('data-mdx-tab-value');
    const trigger = byId.get(panel.attr('aria-labelledby'));
    const label = trigger ? html(trigger).text().trim() : '';
    if (/^(?:C#|csharp)$/i.test(label) || value === 'csharp')
      return {
        ...section,
        platform: section.platform?.filter((p) => p !== cnRtcCppPlatform),
      };
    if (/^(?:C\+\+|cpp|cxx)$/i.test(label))
      return {
        ...section,
        platform: [...new Set([...(section.platform ?? []), cnRtcCppPlatform])],
      };
    return section;
  });
}

export { getCnSearchRoutePlatform };
