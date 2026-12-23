import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = 'content/docs/zh-CN/api-reference/rtc/web';
const retained = `${root}/4.24.10`;
const currentUrl = '/zh-CN/api-reference/rtc/web/';
const retainedUrl = `${currentUrl}4.24.10/`;

function mdxFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? mdxFiles(path)
        : entry.name.endsWith('.mdx')
          ? [path]
          : [];
    })
    .sort();
}

describe('retained Web SDK 4.24.10 API reference', () => {
  it('offers 4.24.10 inside the portal alongside the current version', () => {
    const meta = JSON.parse(readFileSync(`${root}/meta.json`, 'utf8'));
    expect(meta.navScope.versions[0]).toMatchObject({
      id: 'current',
      label: 'v4.25.0',
      path: '(current)',
    });
    const version = meta.navScope.versions.find(
      (entry: { id: string }) => entry.id === '4.24.10',
    );
    expect(version).toMatchObject({
      id: '4.24.10',
      label: 'v4.24.10',
      path: '4.24.10',
    });
    expect(version?.href).toBeUndefined();
    expect(meta.pages).toContain('4.24.10');
    expect(existsSync(`${retained}/overview.mdx`)).toBe(true);
  });

  it('preserves all 68 baseline sources, allowing only version-local URL changes', () => {
    // Frozen from main@0e9c89589bbf11215ae45519d6e019350168d891 before 4.25.0 edits.
    const pages = mdxFiles(retained);
    expect(pages).toHaveLength(68);
    const hash = createHash('sha256');
    for (const file of pages) {
      const source = readFileSync(file, 'utf8').replaceAll(
        retainedUrl,
        currentUrl,
      );
      hash
        .update(relative(retained, file))
        .update('\0')
        .update(source)
        .update('\0');
    }
    expect(hash.digest('hex')).toBe(
      '1bca5a82f5d7f532d72f781172aa6d7e0cb8be14b3f22376a5733b363bcae9de',
    );
  });

  it('keeps API links and sidebar entries within the selected version', () => {
    for (const file of mdxFiles(retained)) {
      const source = readFileSync(file, 'utf8');
      const links = [
        ...source.matchAll(/\/zh-CN\/api-reference\/rtc\/web\/[^\s)"<>]+/g),
      ];
      for (const [link] of links) {
        expect(link, file).toMatch(
          /^\/zh-CN\/api-reference\/rtc\/web\/4\.24\.10\//,
        );
        const path = link.split(/[?#]/)[0].slice(retainedUrl.length);
        expect(existsSync(`${retained}/${path}.mdx`), link).toBe(true);
      }
    }
    const meta = JSON.parse(readFileSync(`${root}/meta.json`, 'utf8'));
    const version = meta.navScope.versions.find(
      (entry: { id: string }) => entry.id === '4.24.10',
    );
    expect(version?.sidebar?.[0].pages.length).toBeGreaterThan(0);
    for (const page of version?.sidebar?.[0].pages ?? []) {
      expect(page.url).toMatch(
        /^\/zh-CN\/api-reference\/rtc\/web\/4\.24\.10\//,
      );
    }
  });
});
