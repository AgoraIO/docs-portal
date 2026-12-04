import { describe, expect, it } from 'vitest';
import {
  diagnosticQuery,
  matchesDiagnosticTitle,
  signedDefinitions,
  titleCodes,
} from './cn-diagnostic-codes';
import { buildPublishedCnSearchSettings } from './meilisearch-settings';

describe('published diagnostic evidence', () => {
  it('recognizes documented signed values across representations and locates the original span', () => {
    const content = [
      '* -17：Busy',
      '- `-18`：Offline',
      'ERR_BLOCKED（-19）：Unavailable',
      '-20(ERR_EXAMPLE): example',
      '| 说明 | 返回码 |',
      '| --- | --- |',
      '| -21 is a prefix of -210 | `-21` |',
      '| Ignore \\| escaped pipe | -22 |',
      '',
      '| 单位 | 温度 |',
      '| --- | --- |',
      '| C | -60 |',
      '温度 -12.3',
      '-2.3：小数',
      '3-5：范围',
      'example(-4, 43)',
      '```shell',
      '-99: example in a script',
      '```',
    ].join('\n');
    const matches = [...signedDefinitions(content)];
    expect(matches.map((x) => x.token)).toEqual([
      '-17',
      '-18',
      '-19',
      '-20',
      '-21',
      '-22',
    ]);
    for (const m of matches)
      expect(m.line.slice(m.start, m.start + m.token.length)).toBe(m.token);
    expect(matches[4].start).toBe(matches[4].line.lastIndexOf('-21'));
  });
  it('keeps signed values filter-only, outside the searchable vocabulary', () => {
    const settings = buildPublishedCnSearchSettings();
    expect(settings.filterableAttributes).toContain('signedCodes');
    expect(settings.searchableAttributes).not.toContain('signedCodes');
  });
  it('recognizes whole diagnostic tokens without turning a version, range or date into an error', () => {
    expect(titleCodes('服务端报 401 或 600001-1 错误')).toEqual([
      '401',
      '600001-1',
    ]);
    expect(titleCodes('v4.4.151 和 2026.11.13')).toEqual([]);
    expect(titleCodes('为什么 Android 9 无法播放文件？')).toEqual([]);
    expect(titleCodes('如何设置 CLIENT_ROLE_TYPE？')).toEqual([]);
    const q = diagnosticQuery('upload 返回 451')!;
    expect(matchesDiagnosticTitle('为什么 upload 报 HTTP 451？', q)).toBe(true);
    expect(matchesDiagnosticTitle('为什么 download 返回 451？', q)).toBe(false);
  });
});
