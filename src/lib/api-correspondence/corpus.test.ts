import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { compile } from '@mdx-js/mdx';
import { describe, expect, it } from 'vitest';
import { createDocsMdxOptions } from '../mdx/docs-preset';
import { buildApiCorrespondence, type InventoryPage } from './build';
import { fixtureScopes } from './test-fixtures';
import type { CompiledApiPage } from './types';

async function currentPage(
  scopeIndex: number,
  slug: string,
): Promise<InventoryPage> {
  const scope = fixtureScopes[scopeIndex];
  const filename = path.join(
    process.cwd(),
    `content/docs/zh-CN/api-reference/rtc/${scope.id}/(current)/${slug}.mdx`,
  );
  const options = await createDocsMdxOptions('cn')('bundler');
  const compiled = await compile(
    { path: filename, value: await readFile(filename, 'utf8') },
    { ...options, rehypePlugins: [] },
  );
  const exports = (compiled.data as Record<string, unknown>)['mdx-export'] as {
    name: string;
    value: CompiledApiPage;
  }[];
  const metadata = exports.find((item) => item.name === 'rtcApiMembers')?.value;
  if (!metadata) throw new Error(`No compiled members: ${filename}`);
  return {
    url: `/zh-CN/api-reference/rtc/${scope.id}/${slug}`,
    scope: scope.id,
    version: scope.version,
    sourcePath: filename,
    metadata,
  };
}
describe('real published current RTC member regression corpus', () => {
  it('preserves release modes and overloaded destroy without approving shared-ID equivalence', async () => {
    const pages = await Promise.all([
      currentPage(0, 'initialize'),
      currentPage(1, 'initialize'),
      currentPage(2, 'initialize'),
    ]);
    const cppRelease = pages[0].metadata.members.find(
      (m) => m.anchor === 'api_irtcengine_release',
    );
    const androidDestroy = pages[1].metadata.members.find(
      (m) => m.anchor === 'api_irtcengine_release',
    );
    const androidCallback = pages[1].metadata.members.find(
      (m) => m.anchor === 'api_irtcengine_destroy1',
    );
    expect(cppRelease?.signature).toMatch(/RtcEngineReleaseCallback.*nullptr/);
    expect(androidDestroy?.signature).toMatch(/destroy\(\)/);
    expect(androidCallback?.signature).toMatch(/destroy\(.*callback/);
    expect(androidCallback?.fingerprint).not.toBe(androidDestroy?.fingerprint);
    const data = buildApiCorrespondence(pages, fixtureScopes, []);
    expect(
      data.candidates.some(
        (c) =>
          c.source.endsWith('#api_irtcengine_release') &&
          c.target.endsWith('/android/initialize#api_irtcengine_release'),
      ),
    ).toBe(true);
    expect(data.partition.relations).toHaveLength(0);
  });
  it('inventories both joinChannel overloads separately on all three SDKs', async () => {
    const pages = await Promise.all(
      [0, 1, 2].map((scope) => currentPage(scope, 'channel')),
    );
    for (const page of pages) {
      expect(
        page.metadata.members.some(
          (m) => m.anchor === 'api_irtcengine_joinchannel1',
        ),
      ).toBe(true);
      expect(
        page.metadata.members.some(
          (m) => m.anchor === 'api_irtcengine_joinchannel2',
        ),
      ).toBe(true);
    }
    const data = buildApiCorrespondence(pages, fixtureScopes, []);
    expect(
      data.candidates.every(
        (c) =>
          !(
            c.source.endsWith('joinchannel1') &&
            c.target.endsWith('joinchannel2')
          ),
      ),
    ).toBe(true);
  });
  it('keeps an unmatched queryInterface unconfirmed rather than redirecting to overview', async () => {
    const pages = await Promise.all(
      [0, 1, 2].map((scope) => currentPage(scope, 'network')),
    );
    const data = buildApiCorrespondence(pages, fixtureScopes, []);
    const query = pages[0].metadata.members.find(
      (m) => m.anchor === 'api_irtcengine_queryinterface',
    );
    expect(query?.name).toBe('queryInterface');
    expect(query?.signature).toMatch(/queryInterface/);
    expect(
      data.candidates.filter((c) =>
        c.source.endsWith('#api_irtcengine_queryinterface'),
      ),
    ).toEqual([]);
    expect(data.partition.relations).toEqual([]);
  });
});
