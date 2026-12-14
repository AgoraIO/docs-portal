import { readFileSync } from 'node:fs';
import { isRedirect } from '@tanstack/react-router';
import { getTransformedRoutes } from '@vercel/routing-utils';
import { describe, expect, it, vi } from 'vitest';
import {
  isRetiredCnDocsPath,
  isRetiredCnLegacyDocsPath,
} from '../src/lib/retired-cn-docs.mjs';
import { Route } from '../src/routes/doc/$';
import regressions from './fixtures/shengwang-one-to-one-redirects.json';
import { collectCurrentDocTargets } from './shengwang-redirect-targets.mjs';

vi.mock('../src/lib/site-region', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/site-region')>()),
  DOCS_REGION: 'cn',
}));

const inputRoot = 'docs/migration/redirect-inputs';
const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const finalMap = readJson(`${inputRoot}/legacy-url-map.json`);
const vercel = readJson(`${inputRoot}/legacy-url-redirects.vercel.json`);
const appConfig = readJson('vercel.cn.json');
const migrationConfig = readJson(`${inputRoot}/legacy-url-retired.vercel.json`);
const nginx = readFileSync(
  `${inputRoot}/legacy-url-redirects.nginx.conf`,
  'utf8',
);
const fallback = {
  source: '/doc/one-to-one-live/:path*{/}?',
  destination: '/solutions/one-to-one-live',
  statusCode: 301,
};
const loader = Route.options.loader as (input: unknown) => unknown;

function compileFirstMatch(file: string) {
  const { routes, error } = getTransformedRoutes(readJson(file));
  expect(error).toBeNull();
  const compiled = (routes ?? []).flatMap((route) =>
    route.src ? [{ pattern: new RegExp(route.src), route }] : [],
  );
  return (path: string) =>
    compiled.find(({ pattern }) => pattern.test(path))?.route;
}

describe('legacy one-to-one solution entrances', () => {
  it('matches Global 404s and CN 301s before the compiled /doc passthrough', () => {
    const globalMatch = compileFirstMatch('vercel.json');
    const cnMatch = compileFirstMatch('vercel.cn.json');
    const entrances = [
      { source: '/doc/one-to-one-live', target: fallback.destination },
      { source: '/doc/one-to-one-live/unknown', target: fallback.destination },
      ...regressions,
    ];
    for (const { source, target } of entrances) {
      const endings =
        source === '/doc/one-to-one-live'
          ? ['', '/']
          : ['', '/', '.html', '.html/'];
      for (const ending of endings) {
        const path = source + ending;
        expect(globalMatch(path), path).toMatchObject({
          status: 404,
          dest: '/404.html',
        });
        expect(cnMatch(path), path).toMatchObject({
          status: 301,
          headers: { Location: target },
        });
      }
    }
    for (const match of [globalMatch, cnMatch]) {
      expect(match('/doc/one-to-one-live-other')?.status).toBe(308);
    }
  });

  it('covers every collected entrance with a published current destination', async () => {
    const targets = await collectCurrentDocTargets('content/docs/zh-CN');
    expect(regressions).toHaveLength(74);
    expect(new Set(regressions.map((row) => row.source)).size).toBe(74);
    const historical = readJson(
      `${inputRoot}/legacy-url-map-candidate-32883e92e9-2026-10-15.json`,
    );
    const hotfixAudit = readFileSync(
      'docs/agents/reports/2026-11-18-hotfix-new-doc-redirect-audit.csv',
      'utf8',
    );
    const observed = new Set([
      ...historical.records
        .map((record: { legacyPath: string }) => record.legacyPath)
        .filter((source: string) => source.startsWith('/doc/one-to-one-live/')),
      ...Array.from(
        hotfixAudit.matchAll(
          /https:\/\/doc\.shengwang\.cn(\/doc\/one-to-one-live\/[^",\s?#]+)/g,
        ),
        (match) => match[1],
      ),
    ]);
    expect(new Set(regressions.map((row) => row.source))).toEqual(observed);
    for (const row of regressions) {
      expect(targets.has(row.target), row.target).toBe(true);
    }
    const sources = new Set(regressions.map((row) => row.source));
    for (const record of finalMap.records) {
      if (!record.legacyPath.startsWith('/doc/one-to-one-live/')) continue;
      expect(sources.has(record.legacyPath), record.legacyPath).toBe(true);
    }
  });

  it('keeps withdrawn canonical guides and the separate API namespace retired', () => {
    for (const source of [
      '/zh-CN/solutions/one-to-one-live/rtm',
      '/zh-CN/solutions/one-to-one-live/custom-signaling',
      '/zh-CN/api-reference/private-room',
    ]) {
      expect(isRetiredCnDocsPath(source), source).toBe(true);
    }
    expect(
      isRetiredCnLegacyDocsPath('/api-ref/private-room/android/call-api'),
    ).toBe(true);
  });

  it.each(regressions)(
    'redirects $source directly to $target',
    ({ source, target }) => {
      expect(isRetiredCnLegacyDocsPath(source)).toBe(false);
      const record = finalMap.records.find(
        (row: { legacyPath: string }) => row.legacyPath === source,
      );
      expect(record).toMatchObject({
        target,
        status: 'candidate',
        targetExists: true,
      });
      expect(vercel).toContainEqual({
        source,
        destination: target,
        statusCode: 301,
        preserveQueryParams: record.preserveQuery,
      });
      for (const config of [appConfig, migrationConfig]) {
        for (const alias of ['', '.html']) {
          const aliasSource = source + alias;
          const ruleSource = `${source}{.html}?{/}?`;
          const exactIndex = config.redirects.findIndex(
            (rule: { source: string }) => rule.source === ruleSource,
          );
          const fallbackIndex = config.redirects.findIndex(
            (rule: { source: string }) => rule.source === fallback.source,
          );
          expect(config.redirects[exactIndex]).toEqual({
            source: ruleSource,
            destination: target,
            statusCode: 301,
          });
          expect(exactIndex).toBeLessThan(fallbackIndex);
          expect(
            config.routes.some(
              (rule: { src: string; status?: number }) =>
                rule.status === 404 && new RegExp(rule.src).test(aliasSource),
            ),
          ).toBe(false);
        }
      }
      for (const ending of ['', '/', '.html', '.html/']) {
        let caught: unknown;
        try {
          loader({
            params: { _splat: source.slice('/doc/'.length) + ending },
            location: { searchStr: '?from=legacy&tag=a&tag=b', hash: '旧链接' },
          });
        } catch (error) {
          caught = error;
        }
        expect(isRedirect(caught), source + ending).toBe(true);
        expect(caught).toMatchObject({
          options: {
            href: `${target}?from=legacy&tag=a&tag=b#%E6%97%A7%E9%93%BE%E6%8E%A5`,
            statusCode: 301,
          },
        });
        const query = record.preserveQuery ? '$is_args$args' : '';
        expect(nginx).toContain(
          `location = ${source}${ending} {\n  return 301 ${target}${query};\n}`,
        );
      }
    },
  );

  it.each([
    'one-to-one-live',
    'one-to-one-live/',
    'one-to-one-live/android/rtm/unknown-page',
    'one-to-one-live/android/rtm/unknown-page/',
  ])('falls back to the current overview for %s', (splat) => {
    let caught: unknown;
    try {
      loader({
        params: { _splat: splat },
        location: { searchStr: '?from=legacy' },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({
      options: {
        href: '/solutions/one-to-one-live?from=legacy',
        statusCode: 301,
      },
    });
  });

  it('publishes the same bounded overview fallback in Vercel and Nginx', () => {
    expect(appConfig.redirects).toContainEqual(fallback);
    expect(migrationConfig.redirects).toHaveLength(75);
    expect(migrationConfig.redirects.at(-1)).toEqual(fallback);
    expect(
      vercel.some((rule: { source: string }) => rule.source.includes(':path')),
    ).toBe(false);
    expect(nginx).toContain(
      'location ~ ^/doc/one-to-one-live(?:/|$) {\n  return 301 /solutions/one-to-one-live$is_args$args;\n}',
    );
    let caught: unknown;
    try {
      loader({
        params: { _splat: 'one-to-one-live-other/android/rtm/landing-page' },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({
      options: {
        href: 'https://doc.shengwang.cn/doc/one-to-one-live-other/android/rtm/landing-page',
        statusCode: 308,
      },
    });
  });
});
