import { describe, expect, it } from 'vitest';
import { zhCNApiReferenceCards } from './api-reference-cards-data.zh-cn';
import { resolveApiReferenceContext } from './api-reference-context.zh-cn';
import {
  matchesApiSwitchDestination,
  prepareApiSwitchFeedback,
} from './api-switch-feedback.zh-cn';

const catalog = (
  productId: string,
  platformId: string,
  solutionId?: string,
) => {
  const value = zhCNApiReferenceCards.all.find(
    (entry) =>
      entry.productId === productId &&
      entry.platformId === platformId &&
      (!solutionId || entry.solutionId === solutionId),
  );
  if (!value) throw Error('Missing maintained catalog');
  return value;
};

describe('Chinese API switch outcome feedback', () => {
  it('explains an overview fallback without asserting API support', () => {
    const web = catalog('rtc', 'web');
    const context = resolveApiReferenceContext(
      '/zh-CN/api-reference/rtc/macos/audio/audio-prenpost/spatial-audio',
    );
    expect(
      prepareApiSwitchFeedback(
        context,
        {
          kind: 'overview',
          catalog: web,
          targetUrl: web.href,
          correspondenceReady: true,
        },
        '空间音频',
      ),
    ).toMatchObject({
      notice: {
        title: '已打开 Web API 概览',
        description: '未找到「空间音频」的对应章节',
        platformId: 'web',
      },
    });
    expect(
      prepareApiSwitchFeedback(
        context,
        {
          kind: 'overview',
          catalog: web,
          targetUrl: web.href,
          correspondenceReady: false,
        },
        '空间音频',
      )?.notice.description,
    ).toBe('暂时无法定位当前章节的对应文档');
  });

  it.each(['cloud-recording', 'rtc-server-sdk'])(
    'explains shared content for %s through the same rules',
    (productId) => {
      const go = catalog(productId, 'go');
      const java = catalog(productId, 'java');
      const common = `/zh-CN/api-reference/${productId}/shared-reference`;
      const context = resolveApiReferenceContext(common, {
        sharedPages: [
          { url: common, title: 'Shared', catalogHrefs: [go.href, java.href] },
        ],
        search: `?apiCatalog=${encodeURIComponent(go.href)}`,
      });
      expect(
        prepareApiSwitchFeedback(context, {
          kind: 'shared',
          catalog: java,
          targetUrl: common,
        }),
      ).toMatchObject({
        targetCatalogHref: java.href,
        notice: {
          title: '已切换至 Java 目录',
          description: '当前文档为各平台共用',
        },
      });
    },
  );

  it('names the solution as well when switching between two iOS solutions', () => {
    const ios = catalog('online-ktv', 'ios', 'scenario-api');
    const paas = catalog('online-ktv', 'ios', 'paas');
    const common =
      '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center';
    const context = resolveApiReferenceContext(common, {
      sharedPages: [
        { url: common, title: 'Service', catalogHrefs: [ios.href, paas.href] },
      ],
      search: `?apiCatalog=${encodeURIComponent(ios.href)}`,
    });
    expect(
      prepareApiSwitchFeedback(context, {
        kind: 'shared',
        catalog: paas,
        targetUrl: common,
      })?.notice,
    ).toEqual({
      title: '已切换至 PaaS 方案 · iOS 目录',
      description: '当前服务端文档为各平台共用',
      platformId: 'ios',
    });
  });

  it('does not announce ordinary overview browsing, a current choice or a REST entrance as a missing chapter', () => {
    const web = catalog('rtc', 'web');
    const ios = catalog('rtc', 'ios');
    const rest = catalog('rtc', 'restful-api');
    const overview = resolveApiReferenceContext(web.href);
    expect(
      prepareApiSwitchFeedback(overview, {
        kind: 'overview',
        catalog: ios,
        targetUrl: ios.href,
      }),
    ).toBeUndefined();
    expect(
      prepareApiSwitchFeedback(overview, {
        kind: 'overview',
        catalog: web,
        targetUrl: web.href,
      }),
    ).toBeUndefined();
    const chapter = resolveApiReferenceContext(
      '/zh-CN/api-reference/rtc/macos/audio/audio-prenpost/spatial-audio',
    );
    expect(
      prepareApiSwitchFeedback(chapter, {
        kind: 'overview',
        catalog: rest,
        targetUrl: rest.href,
      }),
    ).toBeUndefined();
  });

  it('rejects foreign catalogs, fabricated destinations and pages outside existing Chinese context', () => {
    const web = catalog('rtc', 'web');
    const java = catalog('cloud-recording', 'java');
    const context = resolveApiReferenceContext(
      '/zh-CN/api-reference/rtc/macos/audio/audio-prenpost/spatial-audio',
    );
    expect(
      prepareApiSwitchFeedback(context, {
        kind: 'overview',
        catalog: java,
        targetUrl: java.href,
      }),
    ).toBeUndefined();
    expect(
      prepareApiSwitchFeedback(context, {
        kind: 'overview',
        catalog: web,
        targetUrl: '/zh-CN/api-reference/another-page',
      }),
    ).toBeUndefined();
    expect(
      prepareApiSwitchFeedback(undefined, {
        kind: 'overview',
        catalog: web,
        targetUrl: web.href,
      }),
    ).toBeUndefined();
  });

  it('matches public/canonical destinations and the exact shared catalog while ignoring fragments', () => {
    const go = catalog('rtc-server-sdk', 'go');
    const java = catalog('rtc-server-sdk', 'java');
    const common = '/zh-CN/api-reference/rtc-server-sdk/error-code';
    const context = resolveApiReferenceContext(common, {
      sharedPages: [
        { url: common, title: 'Errors', catalogHrefs: [go.href, java.href] },
      ],
      search: `?apiCatalog=${encodeURIComponent(go.href)}`,
    });
    const pending = prepareApiSwitchFeedback(context, {
      kind: 'shared',
      catalog: java,
      targetUrl: common,
    });
    if (!pending) throw Error('Missing shared feedback');
    const search = `?apiCatalog=${encodeURIComponent(java.href)}`;
    expect(
      matchesApiSwitchDestination(pending, `${common}${search}#code-2`),
    ).toBe(true);
    expect(
      matchesApiSwitchDestination(
        pending,
        common.replace('/zh-CN', '') + search,
      ),
    ).toBe(true);
    expect(
      matchesApiSwitchDestination(
        pending,
        `${common}?apiCatalog=${encodeURIComponent(go.href)}`,
      ),
    ).toBe(false);
    expect(
      matchesApiSwitchDestination(
        pending,
        `${common}${search}&apiCatalog=duplicate`,
      ),
    ).toBe(false);
    expect(matchesApiSwitchDestination(pending, java.href + search)).toBe(
      false,
    );
  });
});
