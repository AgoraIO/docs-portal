import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';
import bootstrap from './global-entry-recovery.js?raw';
import { createStaticRouteHtml } from './static-route-html';

const origin = 'https://example.test';
const old = '/assets/index-Old_1234.js';
const next = '/assets/index-New-1234.js';
const revision = 'a'.repeat(40);
const stale = `1700000000000-${revision}`;
const newer = `1700000000001-${'b'.repeat(40)}`;
const markup = (stamp = newer, file = next) =>
  `<script data-docs-build="${stamp}">${bootstrap}</script><link rel="modulepreload" href="${file}"><script type="module" async="" src="${file}"></script>`;
const response = (status: number, url: string, type = '', body = '') => ({
  status,
  url,
  headers: new Headers({ 'Content-Type': type }),
  text: async () => body,
});

function tab(html = markup()) {
  const target = new URL('/en/search?q=private#section', origin);
  const reload = vi.fn();
  const listeners = new Map<string, (e: unknown) => void>();
  const storage = new Map<string, string>();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response(404, origin + old))
    .mockResolvedValueOnce(
      response(200, origin + target.pathname, 'text/html', html),
    )
    .mockResolvedValueOnce(response(200, origin + next, 'text/javascript'));
  class Script {
    src = origin + old;
    async = true;
    type = 'module';
    getAttribute() {
      return new URL(this.src).pathname;
    }
  }
  const context = {
    fetch,
    location: { origin, href: target.href, pathname: target.pathname, reload },
    navigator: { onLine: true },
    HTMLScriptElement: Script,
    AbortSignal,
    document: {
      currentScript: { dataset: { docsBuild: stale }, remove: vi.fn() },
      querySelector: () => ({ href: origin + old }),
    },
    sessionStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    },
    window: {
      name: '',
      addEventListener: (k: string, fn: (e: unknown) => void) =>
        listeners.set(k, fn),
      removeEventListener: (k: string) => listeners.delete(k),
    },
  };
  const start = () => runInNewContext(bootstrap, context);
  start();
  async function error(target: unknown = new Script()) {
    listeners.get('error')?.({ target, isTrusted: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return { context, start, error, fetch, reload, storage, Script };
}

it('survives static route resource prioritization unchanged', () => {
  const html = createStaticRouteHtml({
    page: {
      url: '/en/example',
      canonicalUrl: `${origin}/en/example`,
      title: 'Example',
      description: 'Example',
      imageUrl: `${origin}/example.png`,
    },
    allowSpaFallback: true,
    spaHtml: `<html><head>${markup()}</head><body></body></html>`,
  });
  expect(html).toContain(bootstrap);
});

it('only probes a failed entry and reloads the same URL once per tab', async () => {
  const t = tab();
  await t.error({});
  await t.error(
    Object.assign(new t.Script(), {
      src: `${origin}/assets/index-Other123.js`,
    }),
  );
  await t.error(
    Object.assign(new t.Script(), { src: `https://example.org${old}` }),
  );
  expect(t.fetch).not.toHaveBeenCalled();
  await t.error();
  expect(
    t.fetch.mock.calls.map(([url, options]) => [url, options.method]),
  ).toEqual([
    [origin + old, 'HEAD'],
    [`${origin}/en/search`, undefined],
    [origin + next, 'HEAD'],
  ]);
  for (const [, options] of t.fetch.mock.calls)
    expect(options).toMatchObject({
      cache: 'no-store',
      mode: 'same-origin',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    });
  expect(t.reload).toHaveBeenCalledOnce();
  expect([...t.storage]).toEqual([['docs-portal:entry-reload', '1']]);
  t.start();
  await t.error();
  expect(t.fetch).toHaveBeenCalledTimes(3);
  expect(t.reload).toHaveBeenCalledOnce();
});

it.each([
  '',
  markup(stale),
  markup(`1699999999999-${'b'.repeat(40)}`),
  markup(`1700000000002-${revision}`),
  markup(newer, old),
  markup(newer, `//example.org${next}`),
])('rejects stale, unknown or unrelated replacements %#', async (html) => {
  const t = tab(html);
  await t.error();
  expect(t.fetch).toHaveBeenCalledTimes(2);
  expect(t.reload).not.toHaveBeenCalled();
});
it('does not reload a present entry, a timeout or a failed verification', async () => {
  const t = tab();
  t.fetch.mockReset().mockResolvedValueOnce(response(200, origin + old));
  await t.error();
  expect(t.fetch).toHaveBeenCalledOnce();
  const failed = tab();
  failed.fetch.mockReset().mockRejectedValueOnce(new Error('timeout'));
  await failed.error();
  expect(failed.reload).not.toHaveBeenCalled();
  const denied = tab();
  denied.context.sessionStorage.setItem = () => {
    throw new Error('disabled');
  };
  await denied.error();
  expect(denied.reload).not.toHaveBeenCalled();
});

it('stops if the location changes or the tab cannot retain a retry marker', async () => {
  const t = tab();
  const pending = t.error();
  t.context.location.href += '-changed';
  await pending;
  expect(t.reload).not.toHaveBeenCalled();
  const blocked = tab();
  blocked.context.sessionStorage.setItem = vi.fn();
  await blocked.error();
  expect(blocked.reload).not.toHaveBeenCalled();
});

it('defers to navigation recovery and stops when offline or storage is blocked', async () => {
  const t = tab();
  t.storage.set('docs-portal:vite-preload-error-reload-attempted', 'chunk');
  await t.error();
  t.storage.clear();
  t.start();
  t.context.navigator.onLine = false;
  await t.error();
  t.context.navigator.onLine = true;
  t.start();
  t.context.sessionStorage.getItem = () => {
    throw new Error('blocked');
  };
  await t.error();
  expect(t.fetch).not.toHaveBeenCalled();
  expect(t.reload).not.toHaveBeenCalled();
});
