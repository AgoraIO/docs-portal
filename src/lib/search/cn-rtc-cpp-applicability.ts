import type { SearchSection } from './kb-record';

function excludesWindows(
  prose: string,
  owner: 'type' | 'member' | 'field',
  memberName = '',
) {
  if (owner === 'member' && !memberName) return false;
  const symbol = memberName
    .replace(/\s*\[\d+\/\d+\]$/, '')
    .replace(/\(\)$/, '')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const subject =
    owner === 'type'
      ? '(?:该|此|本)(?:枚举(?:类|类型)?|类|结构体|类型)'
      : owner === 'member'
        ? `(?:(?:该|此|本)(?:方法|回调)|\\b${symbol}(?:\\s*(?:方法|回调))?)\\s*`
        : '';
  const pattern = new RegExp(
    `${subject}(?:目前)?(?:仅适用于|仅支持在|仅支持|仅在)([^。；\\n]+)`,
    'g',
  );
  return [...prose.matchAll(pattern)].some(
    ([, platforms]) =>
      /Android|iOS|macOS|Linux|Windows|Harmony\s*OS|鸿蒙/i.test(platforms) &&
      !/Windows/i.test(platforms),
  );
}

/** Apply authored restrictions to members, including their parameter/return sections. */
export function applyCnRtcCppWindowsApplicability(sections: SearchSection[]) {
  if (
    !sections[0]?.canonicalUrl?.match(
      /^\/(?:zh-CN\/)?api-reference\/rtc\/cpp-all-platforms\//,
    )
  )
    return sections;

  const dataPage = /\/(?:class|enum)-[^/]+$/.test(sections[0].canonicalUrl);
  const pageRestricted =
    dataPage &&
    excludesWindows(
      sections.map((s) => s.summary ?? s.content).join('\n'),
      'type',
    );
  const members = new Map<string, string>();
  for (const section of sections) {
    const key = section.headingPath[1] ?? '';
    members.set(
      key,
      `${members.get(key) ?? ''}\n${section.summary ?? section.content}`,
    );
  }
  return sections.map((section) => {
    const memberRestricted = excludesWindows(
      members.get(section.headingPath[1] ?? '') ?? '',
      'member',
      section.headingPath[1],
    );
    // A field restriction must not exclude its containing method or other fields.
    const fieldRestricted =
      dataPage && excludesWindows(section.summary ?? section.content, 'field');
    return pageRestricted || memberRestricted || fieldRestricted
      ? {
          ...section,
          platform: section.platform?.filter((p) => p !== 'windows'),
        }
      : section;
  });
}
