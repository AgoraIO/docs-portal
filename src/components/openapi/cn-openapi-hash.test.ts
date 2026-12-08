import { afterEach, expect, it, vi } from 'vitest';
import { syncDocsHashTargetFromLocation } from '@/lib/docs-hash';
import { syncCnOpenApiHashTarget } from './cn-openapi-hash';

vi.mock('@/lib/docs-hash', () => ({ syncDocsHashTargetFromLocation: vi.fn() }));

afterEach(() => {
  document.body.replaceChildren();
  window.history.replaceState(null, '', '/');
  vi.clearAllMocks();
});

it('leaves a field link to the schema, including after native fragment navigation', () => {
  document.body.innerHTML =
    '<div data-openapi-schema-as="body" id="schema"></div><h2 id="usage">Usage</h2>';
  window.history.replaceState(
    null,
    '',
    '?path=%5B%5D&s-highlight=limit#schema',
  );
  syncCnOpenApiHashTarget();
  expect(syncDocsHashTargetFromLocation).not.toHaveBeenCalled();
  window.history.replaceState(null, '', '?path=%5B%5D&s-highlight=limit#usage');
  syncCnOpenApiHashTarget();
  expect(syncDocsHashTargetFromLocation).toHaveBeenCalledOnce();
  window.history.replaceState(null, '', '/#schema');
  syncCnOpenApiHashTarget();
  expect(syncDocsHashTargetFromLocation).toHaveBeenCalledTimes(2);
});
