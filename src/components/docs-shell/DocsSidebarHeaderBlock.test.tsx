import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';
import { i18n } from '@/lib/i18n/i18n';
import { DocsSidebarHeaderBlock } from './DocsSidebarHeaderBlock';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    params: _params,
    search: _search,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    params?: object;
    search?: object;
  }) => <a {...props} data-router-link="true" href={to} />,
}));

const header = {
  backHref: '/zh-CN/api-reference',
  backLabel: 'API Reference',
  title: 'RTC Android',
  versionSwitcher: {
    currentId: 'current',
    versions: [
      {
        id: 'current',
        label: '最新版',
        href: '/zh-CN/api-reference/rtc/android',
      },
      {
        id: 'archive-https',
        label: '3.x',
        href: 'https://doc.shengwang.cn/api-ref/rtc/android/3.x/index.html',
      },
      {
        id: 'archive-http',
        label: '2.x',
        href: 'http://doc.shengwang.cn/api-ref/rtc/android/2.x/index.html',
      },
      {
        id: 'internal-history',
        label: '本地历史版本',
        href: '/zh-CN/api-reference/rtc/android/legacy',
      },
    ],
  },
} satisfies DocsSidebarHeader;

const t = i18n.getFixedT('zh-CN', 'common');

afterEach(cleanup);

describe.each(['desktop', 'mobile'] as const)(
  'DocsSidebarHeaderBlock (%s)',
  (mode) => {
    function renderHeader(
      overrides: Partial<DocsSidebarHeader> = {},
      platformControl?: ReactNode,
    ) {
      const onSelectPath = vi.fn();

      render(
        <I18nextProvider i18n={i18n}>
          <DocsSidebarHeaderBlock
            header={{ ...header, ...overrides }}
            locale="zh-CN"
            mode={mode}
            onSelectPath={onSelectPath}
            platformControl={platformControl}
          />
        </I18nextProvider>,
      );

      return { onSelectPath };
    }

    it('keeps the English header free of Chinese platform menus and solution groups', () => {
      render(
        <I18nextProvider i18n={i18n}>
          <DocsSidebarHeaderBlock
            locale="en"
            mode={mode}
            sourceUrl="/en/api-reference/whiteboard/android/overview"
            header={{
              title: 'Whiteboard',
              productTitle: '互动白板',
              platform: { id: 'android', label: 'Android' },
            }}
            onSelectPath={vi.fn()}
          />
        </I18nextProvider>,
      );
      expect(screen.getByText('Android')).toBeVisible();
      expect(
        screen.queryByRole('button', { name: /切换平台/ }),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('group')).not.toBeInTheDocument();
      expect(document.querySelector('a[href^="/zh-CN/"]')).toBeNull();
    });

    it.each([
      ['android', 'Android'],
      ['ios', 'iOS'],
      ['typescript', 'TypeScript'],
    ])('renders structured %s platform information', (id, label) => {
      renderHeader({
        title: `Product · ${label}`,
        productTitle: 'Product',
        platform: { id, label },
      });

      expect(screen.getByText('Product')).toBeVisible();
      const platform = screen.getByText(label).parentElement;
      expect(platform).toHaveAttribute('title', label);
      expect(platform?.querySelector('img')).toHaveAttribute('alt', '');
      expect(screen.queryByText(`Product · ${label}`)).toBeNull();
    });

    it('shows SDK versions from a REST page without member or page correspondence data', async () => {
      renderHeader({
        title: 'RESTful API',
        productTitle: '对话式 AI 引擎',
        platform: { id: 'restful-api', label: 'RESTful API' },
        platformVersions: {
          '/zh-CN/api-reference/conversational-ai/android/overview': 'v2.11.0',
          '/zh-CN/api-reference/conversational-ai/ios/overview': 'v2.11.0',
          '/zh-CN/api-reference/conversational-ai/web/overview': 'v2.11.0',
        },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /RESTful API.*切换平台/ }),
      );
      for (const sdk of ['Android', 'iOS', 'Web']) {
        const link = await screen.findByRole('link', {
          name: `${sdk} 概览 · v2.11.0`,
        });
        expect(within(link).getByText('v2.11.0')).toBeVisible();
      }
    });

    it('allows a platform control to replace the static platform label', () => {
      const onPlatformSelect = vi.fn();
      renderHeader(
        {
          title: '对话式 AI 引擎 · Android',
          productTitle: '对话式 AI 引擎',
          platform: { id: 'android', label: 'Android' },
        },
        <button onClick={onPlatformSelect} type="button">
          切换平台：iOS
        </button>,
      );

      expect(screen.getByText('对话式 AI 引擎')).toBeVisible();
      expect(screen.queryByText('Android')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: '切换平台：iOS' }));
      expect(onPlatformSelect).toHaveBeenCalledOnce();
      expect(
        screen.getByRole('button', { name: t('docs.versionSelect') }),
      ).toBeVisible();
    });

    it('opens archive links in a new tab without routing or changing the current version', async () => {
      const { onSelectPath } = renderHeader();
      const trigger = screen.getByRole('button', {
        name: t('docs.versionSelect'),
      });

      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });

      const menu = await screen.findByRole('menu', {
        name: t('docs.versionSelect'),
      });
      expect(menu).toHaveAttribute('aria-label', t('docs.versionMenuLabel'));
      const current = within(menu).getByRole('menuitem', { name: '最新版' });
      const internalHistory = within(menu).getByRole('menuitem', {
        name: '本地历史版本',
      });

      expect(current).toHaveAttribute('data-router-link', 'true');
      expect(current).toHaveAttribute(
        'href',
        '/zh-CN/api-reference/rtc/android',
      );
      expect(current).toHaveAttribute('aria-current', 'page');
      expect(current).not.toHaveAttribute('target');
      expect(current.querySelector('svg')).not.toBeNull();
      expect(internalHistory).toHaveAttribute('data-router-link', 'true');
      expect(internalHistory).not.toHaveAttribute('target');
      expect(internalHistory).not.toHaveAttribute('aria-current');

      for (const [label, href] of [
        ['3.x', header.versionSwitcher.versions[1].href],
        ['2.x', header.versionSwitcher.versions[2].href],
      ] as const) {
        const archive = within(menu).getByRole('menuitem', { name: label });
        expect(archive.tagName).toBe('A');
        expect(archive).not.toHaveAttribute('data-router-link');
        expect(archive).toHaveAttribute('href', href);
        expect(archive).toHaveAttribute('target', '_blank');
        expect(archive).toHaveAttribute('rel', 'noopener noreferrer');
        expect(archive).not.toHaveAttribute('aria-current');
        expect(archive.querySelector('svg')).toBeNull();
      }

      fireEvent.click(within(menu).getByRole('menuitem', { name: '3.x' }));

      expect(onSelectPath).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveTextContent('最新版');
    });

    it.each([
      ['without versions', undefined],
      [
        'with tabs',
        { ...header.versionSwitcher, presentation: 'tabs' as const },
      ],
    ])('does not render the version dropdown %s', (_name, versionSwitcher) => {
      const { onSelectPath } = renderHeader({ versionSwitcher });

      expect(
        screen.queryByRole('button', { name: t('docs.versionSelect') }),
      ).toBeNull();
      expect(screen.getByText('RTC Android')).toBeVisible();
      const backLink = screen.getByRole('link', { name: 'API Reference' });
      expect(backLink).toHaveAttribute('href', '/zh-CN/api-reference');
      expect(backLink).toHaveAttribute('data-router-link', 'true');
      fireEvent.click(backLink);
      expect(onSelectPath).toHaveBeenCalledTimes(1);
    });
  },
);

describe.each(['desktop', 'mobile'] as const)(
  'unified navigation labels (%s)',
  (mode) => {
    it('uses the navigation catalog even when the article is classified as REST', async () => {
      const { resolveApiReferenceContext } = await import(
        '@/lib/api-reference-context.zh-cn'
      );
      const article =
        '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center';
      const android =
        '/zh-CN/api-reference/online-ktv/android/online-ktv-sdk/api/rtc-api';
      const apiNavigation = resolveApiReferenceContext(article, {
        sharedPages: [{ url: article, title: 'REST', catalogHrefs: [android] }],
        search: `?apiCatalog=${encodeURIComponent(android)}`,
      });
      if (!apiNavigation) throw Error('No context');
      render(
        <I18nextProvider i18n={i18n}>
          <DocsSidebarHeaderBlock
            sourceUrl={article}
            locale="zh-CN"
            mode={mode}
            onSelectPath={vi.fn()}
            header={{
              title: 'REST article',
              productTitle: '在线 K 歌房',
              platform: { id: 'restful-api', label: 'RESTful API' },
              apiNavigation,
            }}
          />
        </I18nextProvider>,
      );
      expect(screen.getByText(/PaaS 方案/)).toBeVisible();
      const trigger = screen.getByRole('button', { name: /Android.*切换平台/ });
      fireEvent.click(trigger);
      const menu = screen.getByRole('dialog', { name: '切换平台' });
      expect(menu.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
      expect(
        within(screen.getByRole('group', { name: 'PaaS 方案' })).getByRole(
          'button',
          { name: 'Android' },
        ),
      ).toHaveAttribute('aria-current', 'true');
    });
    it('offers a neutral shared platform control without a fabricated SDK selection', async () => {
      const { resolveApiReferenceContext } = await import(
        '@/lib/api-reference-context.zh-cn'
      );
      const url = '/zh-CN/api-reference/rtc-server-sdk/error-code';
      const catalog = '/zh-CN/api-reference/rtc-server-sdk/java/overview';
      const apiNavigation = resolveApiReferenceContext(url, {
        sharedPages: [
          {
            url,
            title: 'Shared',
            catalogHrefs: [
              catalog,
              '/zh-CN/api-reference/rtc-server-sdk/python-api/overview.python',
            ],
          },
        ],
      });
      if (!apiNavigation) throw Error('No context');
      render(
        <I18nextProvider i18n={i18n}>
          <DocsSidebarHeaderBlock
            sourceUrl={url}
            locale="zh-CN"
            mode={mode}
            onSelectPath={vi.fn()}
            header={{ title: 'Shared', apiNavigation }}
          />
        </I18nextProvider>,
      );
      fireEvent.click(
        screen.getByRole('button', { name: /各平台通用.*切换平台/ }),
      );
      expect(
        screen
          .getByRole('dialog', { name: '切换平台' })
          .querySelector('[aria-current="true"]'),
      ).toBeNull();
    });
  },
);
