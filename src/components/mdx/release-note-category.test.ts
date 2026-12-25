import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getReleaseNoteCategoryIcon } from './release-note-category';

const releasePages = readdirSync('content/docs', { recursive: true })
  .map(String)
  .filter((path) => /(?:^|\/)release(?:-notes[^/]*)?\.mdx?$/.test(path));

describe('release note category coverage', () => {
  it.each(releasePages)('supports categories on %s', (path) => {
    for (const [label, category] of [
      ['新增特性', 'feature'],
      ['升级必看', 'compatibility'],
      ['改进', 'improve'],
      ['问题修复', 'bugfix'],
      ['已知问题和局限性', 'fix'],
      ['API 变更', 'api'],
      ['New features', 'feature'],
      ['Improvements', 'improve'],
      ['Fixed issues', 'bugfix'],
      ['Known issues and limitations', 'fix'],
    ]) {
      expect(getReleaseNoteCategoryIcon(path, label)).toBe(
        `https://web-cdn.agora.io/docs-portal/img/release-notes/version-${category}.png`,
      );
    }
  });

  it('recognizes category variants without decorating arbitrary headings', () => {
    const path = 'zh-CN/realtime-media/rtm/reference/release-notes.mdx';
    expect(getReleaseNoteCategoryIcon(path, '新特性')).toBe(
      getReleaseNoteCategoryIcon(path, '新增特性'),
    );
    expect(getReleaseNoteCategoryIcon(path, '功能优化')).toBe(
      getReleaseNoteCategoryIcon(path, '改进'),
    );
    expect(getReleaseNoteCategoryIcon(path, '新增域名白名单')).toBeUndefined();
    expect(getReleaseNoteCategoryIcon(undefined, '新增特性')).toBeUndefined();
    expect(
      getReleaseNoteCategoryIcon('zh-CN/guide.mdx', '新增特性'),
    ).toBeUndefined();
  });
});
