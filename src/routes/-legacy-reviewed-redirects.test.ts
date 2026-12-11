import { isNotFound, isRedirect } from '@tanstack/react-router';
import { describe, expect, it, vi } from 'vitest';
import regressions from '../../scripts/fixtures/shengwang-jenkins-158-redirects.json';
import { isRetiredCnLegacyDocsPath } from '../lib/retired-cn-docs.mjs';
import { Route as ApiRoute } from './api-ref/$';
import { Route as DocRoute } from './doc/$';

vi.mock('../lib/site-region', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/site-region')>()),
  DOCS_REGION: 'cn',
}));

type LegacyLoader = (context: { params: { _splat: string } }) => unknown;

describe('reviewed legacy redirects in the application router', () => {
  it.each(regressions)('redirects $source to $target', ({ source, target }) => {
    const route = source.startsWith('/api-ref/') ? ApiRoute : DocRoute;
    const loader = route.options.loader as LegacyLoader;
    expect(loader).toBeTypeOf('function');
    const splat = source.replace(/^\/(?:api-ref|doc)\//, '');

    for (const value of [splat, `${splat}/`]) {
      let caught: unknown;
      try {
        loader({ params: { _splat: value } });
      } catch (error) {
        caught = error;
      }
      if (isRetiredCnLegacyDocsPath(source)) {
        expect(isNotFound(caught)).toBe(true);
        continue;
      }
      expect(isRedirect(caught)).toBe(true);
      expect(caught).toMatchObject({
        options: { href: target, statusCode: 301 },
        status: 301,
      });
    }
  });

  it.each([
    'private-room',
    'private-room/android/call-api',
    'private-room/ios/rtm/api/call-api',
    'private-room/ios/custom-signaling/api/rtc-api',
    'private-room/android/call-api.html',
    'private-room/android/call-api.md',
    'private-room/android/call-api.mdx',
  ])('returns not found for the retired API path %s', (splat) => {
    const loader = ApiRoute.options.loader as LegacyLoader;
    for (const value of [splat, `${splat}/`]) {
      let caught: unknown;
      try {
        loader({ params: { _splat: value } });
      } catch (error) {
        caught = error;
      }
      expect(isNotFound(caught), value).toBe(true);
      expect(isRedirect(caught), value).toBe(false);
    }
  });

  it.each(['rtc/android/unknown-api', 'private-room-extra/android/call-api'])(
    'keeps the unreviewed API path %s on the existing legacy component',
    (splat) => {
      const loader = ApiRoute.options.loader as LegacyLoader;
      expect(loader({ params: { _splat: splat } })).toBeUndefined();
      expect(ApiRoute.options.component).toBeTypeOf('function');
    },
  );
});
