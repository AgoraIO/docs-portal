import { afterEach, expect, it, vi } from 'vitest';
import { syncDocsHashTargetFromLocation } from '@/lib/docs-hash';
import { syncCnOpenApiHashTarget } from './cn-openapi-hash';

vi.mock('@/lib/docs-hash', () => ({ syncDocsHashTargetFromLocation: vi.fn() }));
afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.clearAllMocks();
});
it('lets a late-mounted schema or parameter own the scroll only when it reveals the requested field', () => {
  window.history.replaceState(
    null,
    '',
    '?path=%5B%5D&s-highlight=limit#schema',
  );
  syncCnOpenApiHashTarget();
  const check = vi.mocked(syncDocsHashTargetFromLocation).mock.calls[0][1];
  const root = document.createElement('div');
  expect(check?.(root)).toBe(true);
  root.innerHTML =
    '<div data-openapi-schema-highlighted><code>limit</code></div>';
  expect(check?.(root)).toBe(false);
  const row = root.querySelector('div');
  if (!row) throw new Error('Missing parameter');
  expect(check?.(row)).toBe(false);
  row.innerHTML = '<code>other</code>';
  expect(check?.(root)).toBe(true);
  window.history.replaceState(null, '', '/#schema');
  syncCnOpenApiHashTarget();
  expect(syncDocsHashTargetFromLocation).toHaveBeenLastCalledWith('auto');
});
