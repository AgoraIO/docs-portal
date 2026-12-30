import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DocVersionNotice } from './DocVersionControls';

it('updates the prerendered version link for opening a deep link in a new tab', () => {
  const path = '/en/ai/v2/studio/build/integrations';
  function notice(url: string) {
    const router = createRouter({
      routeTree: createRootRoute(),
      history: createMemoryHistory({ initialEntries: [url] }),
    });
    return (
      <RouterContextProvider router={router}>
        <DocVersionNotice activePath={path} />
      </RouterContextProvider>
    );
  }

  const container = document.createElement('div');
  container.innerHTML = renderToString(notice(path));
  const link = container.querySelector('a');
  expect(link).toHaveAttribute(
    'href',
    '/en/ai/studio/build/customize-agent#integrations',
  );

  render(notice(`${path}#mcp-servers`), { container, hydrate: true });
  expect(link).toHaveAttribute('href', '/en/ai/studio/build/mcp-servers');
});
