import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isLegacyOneToOneDocsPath } from '../src/lib/legacy-one-to-one-docs.mjs';
import { isRetiredCnLegacyDocsPath } from '../src/lib/retired-cn-docs.mjs';
import regressions from './fixtures/shengwang-jenkins-158-redirects.json';

const inputRoot = 'docs/migration/redirect-inputs';
const readJson = (file: string) =>
  JSON.parse(readFileSync(`${inputRoot}/${file}`, 'utf8'));
const candidate = readJson(
  'legacy-url-map-candidate-32883e92e9-2026-10-15.json',
);
const finalMap = readJson('legacy-url-map.json');
const vercel = readJson('legacy-url-redirects.vercel.json');
const nginx = readFileSync(
  `${inputRoot}/legacy-url-redirects.nginx.conf`,
  'utf8',
);
const appConfig = JSON.parse(readFileSync('vercel.cn.json', 'utf8'));

describe('Jenkins #158 reviewed legacy redirects', () => {
  it('covers every broken destination and preserves the historical evidence', () => {
    expect(regressions).toHaveLength(97);
    expect(new Set(regressions.map((row) => row.oldTarget)).size).toBe(87);
    for (const row of regressions) {
      expect(
        candidate.records.find(
          (record: { legacyPath: string }) => record.legacyPath === row.source,
        )?.target,
      ).toBe(`/zh-CN${row.oldTarget}`);
    }
  });

  it.each(
    regressions.filter(({ source }) => !isRetiredCnLegacyDocsPath(source)),
  )(
    'publishes $source directly to its current product, platform and chapter',
    ({ source, target }) => {
      expect(
        finalMap.records.find(
          (record: { legacyPath: string }) => record.legacyPath === source,
        ),
      ).toMatchObject({ target, status: 'candidate', preserveQuery: false });
      expect(vercel).toContainEqual({
        source,
        destination: target,
        statusCode: 301,
        preserveQueryParams: false,
      });
      expect(nginx).toContain(
        `location = ${source} {\n  return 301 ${target.includes('#') ? JSON.stringify(target) : target};\n}`,
      );
      const appSource = isLegacyOneToOneDocsPath(source)
        ? `${source}{.html}?{/}?`
        : source;
      const appIndex = appConfig.redirects.findIndex(
        (rule: { source: string }) => rule.source === appSource,
      );
      const fallbackIndex = appConfig.redirects.findIndex(
        (rule: { source: string }) =>
          rule.source.startsWith(
            source.startsWith('/api-ref/') ? '/api-ref/:path' : '/doc/:path',
          ),
      );
      expect(appConfig.redirects[appIndex]).toMatchObject({
        source: appSource,
        destination: target,
        statusCode: 301,
      });
      expect(appIndex).toBeLessThan(fallbackIndex);
    },
  );

  it.each(
    regressions.filter(({ source }) => isRetiredCnLegacyDocsPath(source)),
  )(
    'withdraws the former 1v1 recommendation at $source while retaining its evidence',
    ({ source }) => {
      expect(
        finalMap.records.find(
          (record: { legacyPath: string }) => record.legacyPath === source,
        ),
      ).toMatchObject({ status: 'retired', target: '' });
      expect(
        vercel.some((rule: { source: string }) => rule.source === source),
      ).toBe(false);
      expect(nginx).toContain(`location = ${source} {\n  return 404;\n}`);
    },
  );
});
