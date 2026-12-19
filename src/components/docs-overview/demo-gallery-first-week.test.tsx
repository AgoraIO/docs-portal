import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DemoGallery } from './mdx-components';

const demoCardClicked = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics/measurement', () => ({
  getDocsMeasurement: () => ({ demoCardClicked }),
}));

afterEach(() => vi.unstubAllGlobals());

function renderGallery(
  spotlight: Parameters<typeof DemoGallery>[0]['firstWeekSpotlight'],
) {
  return render(
    <DemoGallery
      items={['first', 'new'].map((title) => ({
        title,
        href: `/zh-CN/reference/demo/${title}`,
        description: '',
        imageAlt: '',
        imageSrc: '/cover.webp',
        platforms: [],
        products: [],
        tags: [],
        releaseDate: '',
        version: '',
      }))}
      firstWeekSpotlight={spotlight}
      allPlatformsLabel="全部平台"
      allProductsLabel="全部产品"
      allTagsLabel="全部标签"
      clearFiltersLabel="清除"
      emptyMessage="空"
      platformFilterLabel="平台"
      platformLabel="平台"
      productFilterLabel="产品"
      productLabel="产品"
      releaseDateLabel="发布日期"
      resultCountLabel="个"
      searchPlaceholder="搜索"
      tagFilterLabel="标签"
      versionLabel="版本"
    />,
  );
}

it('moves the existing card only during its seven-day window', () => {
  vi.useFakeTimers();
  const startsAt = '2026-12-02T00:00:00+08:00';
  vi.setSystemTime(Date.parse(startsAt) - 1);
  try {
    const items = ['first', 'second', 'new'].map((title) => ({
      title,
      href: `/zh-CN/reference/demo/${title}`,
      description: '',
      imageAlt: '',
      imageSrc: '/cover.webp',
      platforms: title === 'new' ? ['Web'] : ['iOS'],
      products: [],
      tags: [],
      releaseDate: '',
      version: '',
    }));
    const { container, queryByText, unmount } = render(
      <DemoGallery
        items={items}
        firstWeekSpotlight={{
          href: '/zh-CN/reference/demo/new',
          startsAt,
          label: '上新推荐',
        }}
        allPlatformsLabel="全部平台"
        allProductsLabel="全部产品"
        allTagsLabel="全部标签"
        clearFiltersLabel="清除"
        emptyMessage="空"
        platformFilterLabel="平台"
        platformLabel="平台"
        productFilterLabel="产品"
        productLabel="产品"
        releaseDateLabel="发布日期"
        resultCountLabel="个"
        searchPlaceholder="搜索"
        tagFilterLabel="标签"
        versionLabel="版本"
      />,
    );
    const order = () =>
      Array.from(container.querySelectorAll('h2'), (h) => h.textContent);
    const clickNewCard = (rank: number) => {
      demoCardClicked.mockClear();
      const card = queryByText('new')?.closest('a');
      expect(card).not.toBeNull();
      if (card) fireEvent.click(card);
      expect(demoCardClicked).toHaveBeenCalledExactlyOnceWith({
        resourceId: 'new',
        rank,
        external: false,
      });
    };
    expect(order()).toEqual(['first', 'second', 'new']);
    clickNewCard(3);
    expect(queryByText('上新推荐')).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(order()).toEqual(['new', 'first', 'second']);
    clickNewCard(1);
    expect(queryByText('上新推荐')?.closest('a')).toHaveAttribute(
      'href',
      '/zh-CN/reference/demo/new',
    );
    const platformSelect = container.querySelectorAll('select')[2];
    fireEvent.change(platformSelect, { target: { value: 'Web' } });
    expect(order()).toEqual(['new']);
    clickNewCard(1);
    fireEvent.change(platformSelect, { target: { value: 'iOS' } });
    expect(order()).toEqual(['first', 'second']);
    expect(queryByText('上新推荐')).toBeNull();
    fireEvent.change(platformSelect, { target: { value: '全部平台' } });
    act(() => vi.advanceTimersByTime(7 * 86400000 - 1));
    expect(order()).toEqual(['new', 'first', 'second']);
    act(() => vi.advanceTimersByTime(1));
    expect(order()).toEqual(['first', 'second', 'new']);
    expect(queryByText('上新推荐')).toBeNull();
    clickNewCard(3);
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

it('uses the shared production launch time across visits without restarting the week', async () => {
  vi.useFakeTimers();
  const launchedAt = '2026-12-15T10:00:00+08:00';
  const fetchLaunch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ 'im-web-demo': launchedAt }),
  });
  vi.stubGlobal('fetch', fetchLaunch);
  const spotlight = {
    href: '/zh-CN/reference/demo/new',
    launchId: 'im-web-demo',
    label: '上新推荐',
  };
  try {
    vi.setSystemTime(Date.parse(launchedAt) + 6 * 86400000);
    const firstVisit = renderGallery(spotlight);
    await act(async () => {});
    expect(firstVisit.getByText('上新推荐')).toBeVisible();
    expect(fetchLaunch).toHaveBeenCalledWith(
      '/__demo-launches.json',
      expect.objectContaining({ cache: 'no-store' }),
    );
    firstVisit.unmount();
    vi.setSystemTime(Date.parse(launchedAt) + 7 * 86400000);
    const nextVisit = renderGallery(spotlight);
    await act(async () => {});
    expect(nextVisit.queryByText('上新推荐')).toBeNull();
    expect(
      Array.from(
        nextVisit.container.querySelectorAll('h2'),
        (h) => h.textContent,
      ),
    ).toEqual(['first', 'new']);
    nextVisit.unmount();
  } finally {
    vi.useRealTimers();
  }
});

it.each([{}, { 'im-web-demo': null }, { 'im-web-demo': 'invalid' }])(
  'keeps spotlight inactive without a valid deployment launch: %j',
  async (manifest) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => manifest }),
    );
    const view = renderGallery({
      href: '/zh-CN/reference/demo/new',
      launchId: 'im-web-demo',
      label: '上新推荐',
    });
    await act(async () => {});
    expect(view.queryByText('上新推荐')).toBeNull();
    view.unmount();
  },
);
