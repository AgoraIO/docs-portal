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

function getSdkKind(value: string | undefined, label: string) {
  if (/^(?:C#|csharp)$/i.test(label) || value === 'csharp') return 'csharp';
  if (/^(?:C\+\+|cpp|cxx)$/i.test(label)) return 'cpp';
  return undefined;
}

function getSdkPlatforms(
  platforms: string[] | undefined,
  kind: 'cpp' | 'csharp',
) {
  return kind === 'cpp'
    ? [...new Set([...(platforms ?? []), cnRtcCppPlatform])]
    : platforms?.filter((p) => p !== cnRtcCppPlatform);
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
  const result = sections.map((section) => {
    const target = byId.get(section.url.split('#')[1]);
    if (!target) return section;
    const panel = html(target).closest('[data-mdx-tab-value]');
    const value = panel.attr('data-mdx-tab-value');
    const trigger = byId.get(panel.attr('aria-labelledby'));
    const label = trigger ? html(trigger).text().trim() : '';
    const kind = getSdkKind(value, label);
    return kind
      ? { ...section, platform: getSdkPlatforms(section.platform, kind) }
      : section;
  });

  // A heading outside a tab root owns all its panels. Index each headless SDK
  // panel separately, using an authored anchor inside it so hash navigation can
  // reveal the right SDK. Generated Radix IDs are not publication anchors.
  const positions = new Map(
    html('*')
      .toArray()
      .map((element, index) => [element, index]),
  );
  const owners = sections.flatMap((section) => {
    const target = byId.get(section.url.split('#')[1]);
    return target ? [{ section, position: positions.get(target) ?? -1 }] : [];
  });
  const mixedOwners = new Set<string>();
  for (const element of html('[data-mdx-tab-value]').toArray()) {
    const panel = html(element);
    const platform = panel
      .closest('[data-platform-panel]')
      .attr('data-platform-panel');
    if (platform && platform !== 'windows') continue;
    if (panel.find('h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]').length)
      continue;
    const trigger = byId.get(panel.attr('aria-labelledby'));
    const kind = getSdkKind(
      panel.attr('data-mdx-tab-value'),
      trigger ? html(trigger).text().trim() : '',
    );
    if (!kind) continue;
    const root = panel.closest('[data-mdx-tabs-root]').get(0);
    if (!root) continue;
    const rootPosition = positions.get(root) ?? -1;
    const owner = owners
      .filter((item) => item.position < rootPosition)
      .sort((a, b) => b.position - a.position)[0]?.section;
    if (!owner) continue;
    const target = panel
      .find('a[id],span[id]')
      .toArray()
      .find((node) => {
        const id = html(node).attr('id');
        return (
          id &&
          !id.startsWith('radix-') &&
          !html(node).text().trim() &&
          html('[id]').filter(
            (_, candidate) => html(candidate).attr('id') === id,
          ).length === 1
        );
      });
    const anchor = target && html(target).attr('id');
    if (!anchor) continue;
    const url = `${owner.url.split('#')[0]}#${anchor}`;
    if (result.some((section) => section.url === url)) continue;
    const content = panel.clone();
    content.find('script,style,button,[aria-hidden="true"]').remove();
    const summary = content.clone();
    summary.find('pre,figure').remove();
    if (!content.text().trim()) continue;
    const label = kind === 'cpp' ? 'C++' : 'C#';
    result.push({
      ...owner,
      id: `${owner.id}::tab:${anchor}`,
      url,
      sectionTitle: `${owner.sectionTitle} (${label})`,
      headingPath: [...owner.headingPath, label],
      platform: getSdkPlatforms(owner.platform, kind),
      content: content.text().trim(),
      summary: summary.text().trim(),
    });
    mixedOwners.add(owner.id);
  }
  return result.map((section) =>
    mixedOwners.has(section.id)
      ? {
          ...section,
          platform: section.platform?.filter((p) => p !== cnRtcCppPlatform),
        }
      : section,
  );
}

export { getCnSearchRoutePlatform };
