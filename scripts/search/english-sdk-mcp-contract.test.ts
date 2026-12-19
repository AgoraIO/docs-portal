import { expect, it } from 'vitest';
import { scoreEnglishMcpQuery } from './english-mcp-replay-result.mjs';
import {
  englishSdkCases,
  loadEnglishSdkCases,
} from './english-sdk-mcp-contract';

it('requires the published destination, including its member or text fragment', () => {
  const url = 'https://api-ref.agora.io/en/example/widget';
  const cases = englishSdkCases(
    [
      {
        path: 'example/widget',
        title: 'Widget',
        aliases: ['WIDGET'],
        members: [
          ['class', 'Widget', ''],
          ['method', 'update [1/2]', 'update-1'],
          ['enum-value', 'Mode', ':~:text=Mode'],
          ['field', 'widget', 'field-widget'],
        ],
      },
    ],
    ['Widget', 'WIDGET', 'update', 'Mode', 'widget'],
  );
  const grade = (name: string, hit: string) =>
    scoreEnglishMcpQuery(
      cases.find((row) => row.query === name),
      [{ url: hit }],
    ).status;
  expect(grade('Widget', url + '#unknown')).toBe('miss');
  expect(grade('WIDGET', url)).toBe('pass');
  expect(grade('update', url)).toBe('miss');
  expect(grade('update', url + '#update-1')).toBe('pass');
  expect(grade('Mode', url)).toBe('miss');
  expect(grade('Mode', url + '#:~:text=Mode')).toBe('pass');
  expect(grade('widget', url)).toBe('miss');
});

it('samples published SDK names and includes each reported spelling', async () => {
  const { cases } = await loadEnglishSdkCases();
  expect(cases.length).toBeGreaterThan(15);
  expect(new Set(cases.map((row) => row.id)).size).toBe(cases.length);
  expect(cases.every((row) => row.expectedUrls.length && row.blocker)).toBe(
    true,
  );
});

it('keeps same-kind binding aliases alongside declarations from other platforms', () => {
  const root = 'https://api-ref.agora.io/en/';
  const cases = englishSdkCases(
    [
      {
        path: 'a',
        title: 'Mode',
        members: [
          ['enum', 'Mode', ''],
          ['field', 'active', 'active'],
        ],
      },
      {
        path: 'b',
        title: 'DeviceMode',
        aliases: ['Mode', 'active'],
        members: [['enum', 'DeviceMode', '']],
      },
    ],
    ['Mode', 'active'],
  );
  expect(cases.find((row) => row.query === 'Mode')?.expectedUrls).toEqual([
    root + 'a',
    root + 'b',
  ]);
  expect(cases.find((row) => row.query === 'active')?.expectedUrls).toEqual([
    root + 'a#active',
  ]);
});
