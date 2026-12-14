import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readCnSdkNestedPublications } from './cn-sdk-nested-publications.server';
import { getCnSearchHitLabels } from './cn-search-context';

const versions = [{ id: 'current', label: 'v1.2.0', path: '.' }];
let root: string | undefined;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

function writeMeta(directory: string, meta: object) {
  const target = path.join(root as string, 'zh-CN/api-reference', directory);
  mkdirSync(target, { recursive: true });
  writeFileSync(path.join(target, 'meta.json'), JSON.stringify(meta));
}

describe('nested CN SDK publications', () => {
  it('derives a new nested SDK from versionOverrides and its folder title', () => {
    root = mkdtempSync(path.join(tmpdir(), 'cn-sdk-nested-'));
    writeMeta('example/kit', {
      title: 'Kit API 参考',
      navScope: {
        versions,
        versionOverrides: [{ path: 'core', versions }],
      },
    });
    // Route groups are not part of the public scope.
    writeMeta('example/kit/(current)/core', { title: 'Core SDK' });
    writeMeta('example/plain', { title: 'Plain', navScope: { versions } });
    expect(readCnSdkNestedPublications(root)).toEqual([
      { scope: '/zh-CN/api-reference/example/kit/core', title: 'Core SDK' },
    ]);
  });

  it('rejects a nested SDK that has no folder title to display', () => {
    root = mkdtempSync(path.join(tmpdir(), 'cn-sdk-nested-'));
    writeMeta('example/kit', {
      title: 'Kit',
      navScope: { versions, versionOverrides: [{ path: 'core', versions }] },
    });
    expect(() => readCnSdkNestedPublications(root)).toThrow(/meta title/);
  });

  // The bundle receives the list from vite.config.ts. Every nested SDK in the
  // maintained metadata must therefore get its own label without a code change.
  it('labels every maintained nested SDK from the injected catalogue', () => {
    const nested = readCnSdkNestedPublications();
    expect(nested.length).toBeGreaterThan(0);
    for (const { scope, title } of nested) {
      const [label] = getCnSearchHitLabels(`${scope}/overview`, [], '9.9.9');
      expect(label).toContain(` 配套 ${title}`);
      expect(label.endsWith(' 9.9.9')).toBe(true);
    }
  });
});
