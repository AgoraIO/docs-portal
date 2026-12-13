import { fireEvent, render, screen } from '@testing-library/react';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SidebarProvider } from '@/components/ui/sidebar';
import { revealActiveSidebarPath } from '@/lib/docs-page.server';
import type { DocsSidebarNode } from '@/lib/docs-tree';
import { DocsSidebarTree } from './DocsSidebarTree';

const location = vi.hoisted(() => ({
  hash: '',
  search: {} as Record<string, string>,
}));

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useHydrated: () => true,
    useLocation: ({
      select,
    }: {
      select: (value: typeof location) => unknown;
    }) => select(location),
    Link: ({
      children,
      to,
      params: _params,
      search: _search,
      activeOptions: _activeOptions,
      hash: _hash,
      ...props
    }: AnchorHTMLAttributes<HTMLAnchorElement> & {
      children: ReactNode;
      to: string;
      params?: unknown;
      search?: unknown;
      activeOptions?: unknown;
      hash?: string;
    }) => (
      <a {...props} href={to}>
        {children}
      </a>
    ),
  };
});

describe('sidebar disclosure across product and API pages', () => {
  it.each([
    ['zh-CN', 'usage-analytics', '参考', '服务端 API'],
    ['zh-CN', 'rtm', '参考信息', '服务端 API'],
    ['en', 'video', 'Reference', 'RESTful API'],
  ])(
    'keeps the %s %s root heading and API indentation stable',
    (locale, product, referenceTitle, apiTitle) => {
      const productPath = `/${locale}/realtime-media/${product}`;
      const guidePath = `${productPath}/guide`;
      const apiPath = `/${locale}/api-reference/api-ref/${product}/operation`;
      const nodes: DocsSidebarNode[] = [
        {
          id: 'reference',
          title: referenceTitle,
          type: 'section',
          collapsible: true,
          children: [
            {
              id: 'service-api',
              title: apiTitle,
              type: 'section',
              collapsible: true,
              defaultOpen: false,
              children: [
                {
                  id: 'operation',
                  title: 'Operation',
                  type: 'page',
                  url: apiPath,
                  search: { from: productPath },
                },
              ],
            },
          ],
        },
      ];
      const view = (sidebar: DocsSidebarNode[], activePath: string) => {
        location.search = activePath === apiPath ? { from: productPath } : {};
        return (
          <SidebarProvider>
            <DocsSidebarTree
              nodes={sidebar}
              activePath={activePath}
              onSelectPath={() => {}}
            />
          </SidebarProvider>
        );
      };
      const { rerender } = render(view(nodes, guidePath));
      expect(screen.queryByRole('button', { name: referenceTitle })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: apiTitle }));
      const indentation = screen
        .getByRole('link', { name: 'Operation' })
        .closest('[data-sidebar="menu-sub"]');
      rerender(
        view(revealActiveSidebarPath(nodes, apiPath, productPath), apiPath),
      );
      expect(screen.queryByRole('button', { name: referenceTitle })).toBeNull();
      expect(screen.getByRole('button', { name: apiTitle })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      const operation = screen.getByRole('link', { name: 'Operation' });
      expect(operation).toHaveAttribute('aria-current', 'page');
      expect(operation.closest('[data-sidebar="menu-sub"]')).toBe(indentation);
      rerender(view(nodes, guidePath));
      expect(screen.queryByRole('button', { name: referenceTitle })).toBeNull();
    },
  );
});
