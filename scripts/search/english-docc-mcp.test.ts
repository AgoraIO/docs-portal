import { expect, it } from 'vitest';
import { englishDoccCases } from './english-docc-mcp.mjs';
import {
  englishDoccDestination,
  scoreEnglishMcpQuery,
} from './english-mcp-replay-result.mjs';

it('checks returned platform, declaration kind and URL against the DocC navigator', () => {
  const nodes = ['method', 'class', 'property', 'case'].map((type) => ({
    title: type + 'Name',
    type,
    path: '/documentation/module/' + type,
  }));
  const root = 'https://api-ref.agora.io/en/example/ios/4.x';
  const rows = englishDoccCases(
    { interfaceLanguages: { swift: [{ children: nodes }], occ: nodes } },
    root,
    'ios',
    '4.x',
  );
  expect(rows).toHaveLength(4);
  const row = rows.find((r) => r.query === 'propertyName');
  const hit = {
    platform: 'ios',
    version: '4.x',
    symbol_kind: 'property',
    url: root + '/documentation/module/property',
  };
  expect(scoreEnglishMcpQuery(row, [hit]).status).toBe('pass');
  expect(
    scoreEnglishMcpQuery(row, [{ ...hit, platform: 'macos' }]).failure,
  ).toBe('scope');
  expect(
    scoreEnglishMcpQuery(row, [{ ...hit, url: root + '/documentation/module' }])
      .status,
  ).toBe('miss');
  expect(() => englishDoccCases({}, root, 'ios', '4.x')).toThrow();
});

it('preserves the DocC route while normalizing equivalent symbol encodings', () => {
  const base =
    'https://api-ref.agora.io/en/product/ios/4.x/documentation/module/';
  const key = (leaf: string) => englishDoccDestination(base + leaf);
  expect(key('call(_:value:)')).toBe(key('call%28_%3Avalue%3A%29'));
  expect(key('owner%2Fmember')).not.toBe(key('owner/member'));
  expect(key('member#first')).not.toBe(key('member#second'));
});
