import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { apiPartitionLoader } from '@/lib/api-correspondence/client';
import { correspondenceFixture } from '@/lib/api-correspondence/test-fixtures';
import { zhCNApiReferenceCards } from '@/lib/api-reference-cards-data.zh-cn';
import { ApiAlternatives } from './ApiAlternatives';
import { ApiReadingProvider } from './ApiReadingContext';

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
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function Fixture({
  context,
  catalog = false,
}: {
  catalog?: boolean;
  context: ReturnType<typeof correspondenceFixture>['context'];
}) {
  const [open, setOpen] = useState(false);
  return (
    <ApiReadingProvider context={context}>
      <article>
        <div data-static-docs-body>
          <span id="api_engine_score" />
          <h2 id="score">score</h2>
          <h3 id="return-values">Returns</h3>
          <h2 id="notes">Notes</h2>
        </div>
      </article>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger>Navigation</SheetTrigger>
        <SheetContent>
          <SheetTitle>Navigation</SheetTitle>
          <SheetDescription>API navigation</SheetDescription>
          <ApiAlternatives
            context={context}
            mode="mobile"
            platforms={
              catalog
                ? zhCNApiReferenceCards.all.filter(
                    (entry) => entry.productId === 'rtc',
                  )
                : undefined
            }
            currentPlatform="C++ (全平台)"
            onSelectPath={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </ApiReadingProvider>
  );
}

it.each([false, true])(
  'retains the actual member through nested mobile modals (catalog: %s)',
  async (catalog) => {
    const f = correspondenceFixture();
    const load = vi
      .spyOn(apiPartitionLoader, 'load')
      .mockResolvedValue(f.partition);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const top =
          this.id === 'notes'
            ? 500
            : this.tagName === 'H2' || this.tagName === 'H3'
              ? 0
              : 150;
        return {
          top,
          bottom: this.hasAttribute('data-static-docs-body') ? 900 : top + 20,
          left: 0,
          right: 500,
          width: 500,
          height: 20,
          x: 0,
          y: top,
          toJSON: () => ({}),
        };
      },
    );
    render(<Fixture context={f.context} catalog={catalog} />);
    expect(load).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Navigation' }));
    await waitFor(() =>
      expect(
        document.querySelector('article')?.closest('[aria-hidden="true"]'),
      ).not.toBeNull(),
    );
    const control = await screen.findByRole('button', {
      name: catalog ? '切换平台' : '查看其他平台',
    });
    await waitFor(() => expect(control).toBeEnabled());
    fireEvent.click(control);
    expect(
      await screen.findByRole('dialog', {
        name: catalog ? '切换平台' : 'score',
      }),
    ).toBeVisible();
    expect(
      await screen.findByRole('link', { name: /Android score/ }),
    ).toHaveAttribute(
      'href',
      '/api-reference/rtc/android/network#api_engine_score',
    );
    fireEvent.click(screen.getByRole('link', { name: /Android score/ }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(load).toHaveBeenCalledOnce();
  },
);
