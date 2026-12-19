import { expect, it } from 'vitest';
import { sharedApiDestination } from './api-reference-context.zh-cn';
import { prepareApiSwitchFeedback } from './api-switch-feedback.zh-cn';
import { loadDocsPagePayload } from './docs-page.server';

async function load(slug: string, catalog?: string) {
  const payload = await loadDocsPagePayload(
    'zh-CN',
    'api-reference',
    slug.split('/'),
    catalog ? '?apiCatalog=' + encodeURIComponent(catalog) : undefined,
  );
  if (
    !payload ||
    'redirectUrl' in payload ||
    !payload.sidebarHeader?.apiNavigation
  )
    throw Error('Expected API page ' + slug);
  return {
    header: payload.sidebarHeader,
    context: payload.sidebarHeader.apiNavigation,
    payload,
  };
}

it('keeps the iOS version and overview when opening WhiteSDK directly', async () => {
  const { header, payload } = await load(
    'whiteboard/whiteboard-sdk/ios/classes/white-sdk',
  );
  const overview = await load(
    'whiteboard/whiteboard-sdk/ios/docs/headers/agora-interactive-whiteboard-objective-c-overview',
  );
  expect(overview.header.versionSwitcher).toBeDefined();
  expect
    .soft(header.versionSwitcher?.versions.map((v) => v.label) ?? [])
    .toEqual(overview.header.versionSwitcher?.versions.map((v) => v.label));
  expect(payload.navigation.previous?.url).toBe(overview.payload.activePath);
}, 60000);

it('keeps Web navigation on the maintained React cross-reference and the pager', async () => {
  const web = '/zh-CN/api-reference/rtc/web/overview';
  const react = '/zh-CN/api-reference/rtc/react-sdk/overview';
  const { payload } = await load('rtc/web/globals');
  const link = payload.sidebar.find(
    (n) => n.type === 'page' && n.url === react,
  );
  expect.soft(link).toMatchObject({ url: react, search: { apiCatalog: web } });
  expect
    .soft(payload.navigation.next)
    .toMatchObject({ url: react, search: { apiCatalog: web } });
  const { context } = await load('rtc/react-sdk/overview', web);
  expect(context.articleCatalog?.href).toBe(react);
  expect(context.navigationCatalog?.href).toBe(web);
}, 60000);

it('lists SDK versions on neutral RTC errors without selecting a language', async () => {
  const { header, context } = await load('rtc-server-sdk/error-code');
  expect(context.navigationCatalog).toBeUndefined();
  const scoped = await load(
    'rtc-server-sdk/error-code',
    '/zh-CN/api-reference/rtc-server-sdk/java/overview',
  );
  expect(Object.keys(scoped.header.platformVersions ?? {})).toHaveLength(4);
  expect(header.platformVersions).toEqual(scoped.header.platformVersions);
}, 60000);

it('does not call the Tongxin OS API list common to every platform', async () => {
  const { context } = await load(
    'rtc/electron/tongxin-api',
    '/zh-CN/api-reference/rtc/electron/rtc-api-overview',
  );
  const catalog = context.articleCatalog;
  if (!catalog || catalog.href !== context.pageUrl)
    throw Error('Missing Tongxin catalog');
  expect(context.navigationCatalog?.platform).toBe('Electron');
  const target = sharedApiDestination(context, catalog.href);
  const outcome =
    target &&
    prepareApiSwitchFeedback(context, {
      kind: 'shared',
      catalog,
      targetUrl: target.url,
    });
  expect(outcome?.notice.description ?? '').not.toContain('各平台共用');
}, 60000);
