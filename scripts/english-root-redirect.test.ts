import { readFileSync } from 'node:fs';
import { getTransformedRoutes, type RouteWithSrc } from '@vercel/routing-utils';
import { describe, expect, it } from 'vitest';

function compileRoutes(config: string) {
  const { routes, error } = getTransformedRoutes(
    JSON.parse(readFileSync(config, 'utf8')),
  );
  if (error) throw new Error(error.message);
  const rules =
    routes?.filter((rule): rule is RouteWithSrc => !!rule.src) ?? [];
  return (path: string) =>
    rules.filter((rule) => new RegExp(rule.src).test(path));
}

const globalRoutes = compileRoutes('vercel.json');
const cnRoutes = compileRoutes('vercel.cn.json');

describe('published English root', () => {
  it.each(['/en', '/en/'])(
    'redirects %s before the app loads and keeps Markdown negotiation',
    (path) => {
      const matches = globalRoutes(path);
      expect(matches[0]).toMatchObject({
        dest: '/en.md',
        has: [{ type: 'header', key: 'Accept', value: '.*text/markdown.*' }],
      });
      expect(matches.find((rule) => !rule.has)).toMatchObject({
        status: 301,
        headers: { Location: '/en/introduction' },
      });
      expect(cnRoutes(path).some((rule) => rule.status === 301)).toBe(false);
    },
  );

  it.each(['/', '/en.md', '/en/introduction', '/en/realtime-media/rtc'])(
    'leaves %s alone',
    (path) => {
      expect(
        globalRoutes(path).some(
          (rule) => rule.headers?.Location === '/en/introduction',
        ),
      ).toBe(false);
    },
  );
});
