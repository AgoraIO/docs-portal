import { isNotFound, isRedirect } from '@tanstack/react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import entrances from '../../scripts/fixtures/shengwang-one-to-one-redirects.json';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('region-specific legacy 1v1 redirects', () => {
  it.each(['cn', 'global'])(
    'serves known paths and HTML aliases correctly in %s',
    async (region) => {
      vi.resetModules();
      vi.stubEnv('VITE_DOCS_REGION', region);
      const { Route } = await import('./doc/$');
      const loader = Route.options.loader as (input: unknown) => unknown;
      for (const { source, target } of entrances) {
        for (const ending of ['', '/', '.html', '.html/']) {
          let caught: unknown;
          try {
            loader({
              params: { _splat: source.slice('/doc/'.length) + ending },
            });
          } catch (error) {
            caught = error;
          }
          if (region === 'cn') {
            expect(isRedirect(caught), source + ending).toBe(true);
            expect(caught).toMatchObject({
              options: { href: target, statusCode: 301 },
            });
          } else {
            expect(isNotFound(caught), source + ending).toBe(true);
            expect(isRedirect(caught), source + ending).toBe(false);
          }
        }
      }
      for (const splat of [
        'one-to-one-live',
        'one-to-one-live/',
        'one-to-one-live/android/rtm/unknown-page',
        'one-to-one-live/android/rtm/unknown-page/',
      ]) {
        let caught: unknown;
        try {
          loader({ params: { _splat: splat } });
        } catch (error) {
          caught = error;
        }
        expect(
          region === 'cn' ? isRedirect(caught) : isNotFound(caught),
          splat,
        ).toBe(true);
      }
    },
  );
});
