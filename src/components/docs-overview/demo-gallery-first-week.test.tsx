import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DemoGallery } from './mdx-components';

it('moves the existing card only during its seven-day window', () => {
  vi.useFakeTimers();
  const startsAt = '2026-12-02T00:00:00+08:00';
  vi.setSystemTime(Date.parse(startsAt) - 1);
  try {
    const items = ['first', 'second', 'new'].map((title) => ({
      title,
      href: '/' + title,
      description: '',
      imageAlt: '',
      imageSrc: '/cover.webp',
      platforms: [],
      products: [],
      tags: [],
      releaseDate: '',
      version: '',
    }));
    const { container, queryByText, unmount } = render(
      <DemoGallery
        items={items}
        firstWeekSpotlight={{ href: '/new', startsAt, label: '上新推荐' }}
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
    expect(order()).toEqual(['first', 'second', 'new']);
    expect(queryByText('上新推荐')).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(order()).toEqual(['new', 'first', 'second']);
    expect(queryByText('上新推荐')?.closest('a')).toHaveAttribute(
      'href',
      '/new',
    );
    act(() => vi.advanceTimersByTime(7 * 86400000 - 1));
    expect(order()).toEqual(['new', 'first', 'second']);
    act(() => vi.advanceTimersByTime(1));
    expect(order()).toEqual(['first', 'second', 'new']);
    expect(queryByText('上新推荐')).toBeNull();
    unmount();
  } finally {
    vi.useRealTimers();
  }
});
