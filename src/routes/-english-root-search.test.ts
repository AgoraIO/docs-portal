import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { expect, it } from 'vitest';
import {
  parseEnglishSearch,
  stringifyEnglishSearch,
} from '@/lib/search/search-url-state';
import { Route } from './$locale/index';

it.each([
  ['/en', ''],
  ['/en/', '&q=C%2B%2B'],
])(
  'preserves repeated query keys through the configured router at %s',
  async (path, extra) => {
    const search = `?tag=a&tag=b&literal=%5B%22a%22%2C%22b%22%5D${extra}`;
    const history = createMemoryHistory({
      initialEntries: [`${path}${search}#example`],
    });
    const root = createRootRoute();
    const index = createRoute({
      getParentRoute: () => root,
      path: '/$locale/',
      loader: Route.options.loader,
    });
    const introduction = createRoute({
      getParentRoute: () => root,
      path: '/en/introduction',
    });
    const router = createRouter({
      routeTree: root.addChildren([index, introduction]),
      history,
      parseSearch: parseEnglishSearch,
      stringifySearch: stringifyEnglishSearch,
    });
    await router.load();
    await expect.poll(() => history.location.pathname).toBe('/en/introduction');
    const params = new URLSearchParams(history.location.search);
    expect(params.getAll('tag')).toEqual(['a', 'b']);
    expect(params.getAll('literal')).toEqual(['["a","b"]']);
    expect(params.get('q')).toBe(extra ? 'C++' : null);
    expect(history.location.hash).toBe('#example');
  },
);
