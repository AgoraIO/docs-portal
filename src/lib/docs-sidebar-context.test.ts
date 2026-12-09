import { describe, expect, it } from 'vitest';
import {
  isSidebarPageActive,
  parseProductSidebarContext,
} from './docs-sidebar-context';

describe('sidebar page selection', () => {
  const url = '/zh-CN/api-reference/api-ref/whiteboard/restful/create-room';
  const search = {
    from: '/zh-CN/realtime-media/whiteboard',
    fromScope: '/zh-CN/realtime-media/whiteboard/fastboard-sdk',
  };

  it('matches the source and ignores unrelated query parameters', () => {
    expect(
      isSidebarPageActive({ url, search }, url, { ...search, platform: 'web' }),
    ).toBe(true);
  });

  it.each([
    { from: `${search.from}/fastboard-sdk` },
    { from: `${search.from}/fastboard-sdk/reference/downloads` },
    { ...search, from: `${search.from}/` },
    { ...search, from: `${search.from}/whiteboard-sdk` },
  ])(
    'matches a normalized product source %j without selecting another scope',
    (activeSearch) => {
      expect(isSidebarPageActive({ url, search }, url, activeSearch)).toBe(
        true,
      );
      expect(
        isSidebarPageActive(
          {
            url,
            search: { ...search, fromScope: `${search.from}/whiteboard-sdk` },
          },
          url,
          activeSearch,
        ),
      ).toBe(false);
    },
  );

  it('normalizes an English product child source using its own locale', () => {
    const url = '/en/api-reference/api-ref/rtc/create-ban-rule';
    expect(
      isSidebarPageActive(
        {
          url,
          search: {
            from: '/en/realtime-media/rtc',
            fromScope: '/en/realtime-media/rtc/reference',
          },
        },
        url,
        { from: '/en/realtime-media/rtc/reference/downloads' },
      ),
    ).toBe(true);
  });

  it('falls back to the product when the current source has no scope', () => {
    const url = '/zh-CN/api-reference/api-ref/rtc/create-ban-rule';
    expect(
      isSidebarPageActive(
        {
          url,
          search: {
            from: '/zh-CN/realtime-media/rtc',
            fromScope: '/zh-CN/realtime-media/rtc/reference',
          },
        },
        url,
        { from: '/zh-CN/realtime-media/rtc' },
      ),
    ).toBe(true);
  });

  it('normalizes an English link source as well as the current source', () => {
    const url = '/en/api-reference/api-ref/rtc/create-ban-rule';
    const from = '/en/realtime-media/rtc/get-started/quick-start';
    expect(isSidebarPageActive({ url, search: { from } }, url, { from })).toBe(
      true,
    );
  });

  it.each([
    { ...search, fromScope: '/zh-CN/realtime-media/whiteboard/whiteboard-sdk' },
    { ...search, from: '/zh-CN/realtime-media/rtc' },
    {},
  ])('rejects another source or missing source %j', (activeSearch) => {
    expect(isSidebarPageActive({ url, search }, url, activeSearch)).toBe(false);
  });

  it('keeps ordinary pages independent of non-navigation query parameters', () => {
    expect(isSidebarPageActive({ url }, url, { platform: 'web' })).toBe(true);
    expect(isSidebarPageActive({ url }, `${url}/other`, {})).toBe(false);
  });

  it('keeps unscoped sidebar links independent of unused origin parameters', () => {
    expect(isSidebarPageActive({ url }, url, search)).toBe(true);
  });
});

describe('product sidebar context', () => {
  it('accepts a same-locale product pathname', () => {
    expect(
      parseProductSidebarContext(
        '?from=%2Fzh-CN%2Frealtime-media%2Frtc',
        'zh-CN',
      ),
    ).toEqual({
      locale: 'zh-CN',
      pathname: '/zh-CN/realtime-media/rtc',
      slugSegments: ['rtc'],
      tab: 'realtime-media',
    });
  });

  it('preserves an optional embedded sidebar scope', () => {
    expect(
      parseProductSidebarContext(
        '?from=%2Fzh-CN%2Frealtime-media%2Fwhiteboard&fromScope=%2Fzh-CN%2Frealtime-media%2Fwhiteboard%2Ffastboard-sdk',
        'zh-CN',
      ),
    ).toMatchObject({
      pathname: '/zh-CN/realtime-media/whiteboard',
      sidebarScope: '/zh-CN/realtime-media/whiteboard/fastboard-sdk',
    });
  });

  it('normalizes a product child page to the product root and derives its sidebar scope', () => {
    expect(
      parseProductSidebarContext(
        '?from=%2Fzh-CN%2Frealtime-media%2Frtc%2Freference%2Fdownloads',
        'zh-CN',
      ),
    ).toEqual({
      locale: 'zh-CN',
      pathname: '/zh-CN/realtime-media/rtc',
      sidebarScope: '/zh-CN/realtime-media/rtc/reference',
      slugSegments: ['rtc'],
      tab: 'realtime-media',
    });
  });

  it.each([
    '?from=https%3A%2F%2Fevil.example%2Fdocs',
    '?from=%2Fen%2Frealtime-media%2Frtc',
    '?from=%2Fzh-CN%2Fapi-reference%2Fapi-ref%2Frtc',
    '?from=%2Fzh-CN%2Funknown%2Frtc',
    '?from=%2Fzh-CN%2Frealtime-media',
    '?from=%2Fzh-CN%2Fsolutions%2F..%2Fapi-reference',
  ])('rejects invalid product context %s', (search) => {
    expect(parseProductSidebarContext(search, 'zh-CN')).toBeNull();
  });

  it('normalizes a trailing slash and ignores unrelated search parameters', () => {
    expect(
      parseProductSidebarContext(
        '?platform=web&from=%2Fzh-CN%2Fsolutions%2Fmeeting%2F',
        'zh-CN',
      ),
    ).toEqual({
      locale: 'zh-CN',
      pathname: '/zh-CN/solutions/meeting',
      slugSegments: ['meeting'],
      tab: 'solutions',
    });
  });
});
