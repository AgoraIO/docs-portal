import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { zhCNApiReferenceCards } from '@/lib/api-reference-cards-data.zh-cn';
import { ApiAlternatives } from './ApiAlternatives';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    hash,
    params: _params,
    search: _search,
    preload: _preload,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    hash?: string;
    params?: object;
    search?: object;
    preload?: string;
  }) => <a {...props} href={`${to}${hash ? `#${hash}` : ''}`} />,
}));
afterEach(cleanup);
const unique = [
  ...new Map(
    zhCNApiReferenceCards.all.map((entry) => [entry.href, entry]),
  ).values(),
];
const publicHref = (href: string) => href.replace(/^\/zh-CN(?=\/)/, '');
const multiSolutionProducts = [
  ...new Set(unique.map((entry) => entry.productId)),
].filter(
  (productId) =>
    new Set(
      unique
        .filter(
          (entry) =>
            entry.productId === productId && entry.apiType !== 'restful-api',
        )
        .map((entry) => entry.solutionTitle)
        .filter(Boolean),
    ).size > 1,
);
describe('every published product and platform catalog', () => {
  it.each(unique)(
    '$productId / $sourceLabel selects exactly one catalog and exposes every other destination',
    (source) => {
      const platforms = zhCNApiReferenceCards.all.filter(
        (entry) => entry.productId === source.productId,
      );
      render(
        <ApiAlternatives
          sourceUrl={source.href}
          platforms={platforms}
          currentPlatform={source.platform}
          mode="desktop"
          onSelectPath={vi.fn()}
        >
          <span>{source.platform}</span>
        </ApiAlternatives>,
      );
      fireEvent.click(screen.getByRole('button', { name: /切换平台/ }));
      const menu = screen.getByRole('dialog', { name: '切换平台' });
      expect(menu.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
      expect(menu.querySelector('[aria-current="true"]')).toHaveFocus();
      const links = [...menu.querySelectorAll('a')];
      const expected = [
        ...new Set(platforms.map((entry) => entry.href)),
      ].filter((href) => href !== source.href);
      expect(links.map((link) => link.getAttribute('href')).sort()).toEqual(
        expected.map(publicHref).sort(),
      );
      for (const link of links.filter((link) =>
        link.href.startsWith('https://'),
      )) {
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      }
    },
  );
  it.each(multiSolutionProducts)(
    'distinguishes the solutions of %s with visible groups',
    (product) => {
      const platforms = zhCNApiReferenceCards.all.filter(
        (entry) => entry.productId === product,
      );
      render(
        <ApiAlternatives
          sourceUrl={platforms[0].href}
          platforms={platforms}
          currentPlatform={platforms[0].platform}
          mode="desktop"
          onSelectPath={vi.fn()}
        >
          <span>{platforms[0].platform}</span>
        </ApiAlternatives>,
      );
      fireEvent.click(screen.getByRole('button', { name: /切换平台/ }));
      for (const title of new Set(
        platforms
          .filter((entry) => entry.apiType !== 'restful-api')
          .map((entry) => entry.solutionTitle),
      ))
        expect(screen.getByRole('group', { name: title })).toBeVisible();
    },
  );
});
