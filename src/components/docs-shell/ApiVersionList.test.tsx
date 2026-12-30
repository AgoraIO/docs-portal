import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiVersionList } from './ApiVersionList';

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
  }) => <a {...props} href={to} />,
}));

function renderVersions() {
  const onSelect = vi.fn();
  render(
    <ApiVersionList
      onSelect={onSelect}
      versionSwitcher={{
        currentId: '10',
        versions: Array.from({ length: 16 }, (_, index) => {
          const release = 15 - index;
          return {
            id: String(release),
            label: `v4.24.${release}`,
            href:
              release === 10
                ? '/api-reference/sdk/current'
                : `https://archive.example.invalid/${release}`,
          };
        }),
      }}
    />,
  );
  return { onSelect };
}

describe('ApiVersionList', () => {
  it('filters many releases by version fragments without losing the current release identity', () => {
    renderVersions();
    expect(screen.getByRole('status')).toHaveTextContent('共 16 个版本');
    expect(
      screen.getByRole('link', { name: /v4.24.10.*当前版本/ }),
    ).toHaveAttribute('aria-current', 'page');
    const search = screen.getByRole('searchbox', { name: '搜索版本' });
    fireEvent.change(search, { target: { value: ' V4.24.1 ' } });
    expect(screen.getByRole('status')).toHaveTextContent('找到 7 个版本');
    expect(screen.getAllByRole('link')).toHaveLength(7);
    expect(
      screen.queryByRole('link', { name: /v4.24.9/ }),
    ).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getAllByRole('link')).toHaveLength(16);
  });

  it('keeps internal and external publication destinations and closes after a selection', () => {
    const { onSelect } = renderVersions();
    const current = screen.getByRole('link', { name: /v4.24.10.*当前版本/ });
    expect(current).toHaveAttribute('href', '/api-reference/sdk/current');
    expect(current).not.toHaveAttribute('target');
    const archive = screen.getByRole('link', { name: /v4.24.15/ });
    expect(archive).toHaveAttribute(
      'href',
      'https://archive.example.invalid/15',
    );
    expect(archive).toHaveAttribute('target', '_blank');
    expect(archive).toHaveAttribute('rel', 'noopener noreferrer');
    archive.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(archive);
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('supports keyboard navigation and a searchable empty state', () => {
    renderVersions();
    const search = screen.getByRole('searchbox', { name: '搜索版本' });
    const first = screen.getByRole('link', { name: /v4.24.15/ });
    const last = screen.getByRole('link', { name: /v4.24.0\D/ });
    search.focus();
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: 'End' });
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, { key: 'ArrowDown' });
    expect(first).toHaveFocus();
    search.focus();
    fireEvent.keyDown(search, { key: 'ArrowUp' });
    expect(last).toHaveFocus();
    fireEvent.change(search, { target: { value: 'missing' } });
    expect(screen.getByText('未找到匹配的版本')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('找到 0 个版本');
    search.focus();
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(search).toHaveFocus();
  });
});
