import { syncDocsHashTargetFromLocation } from '@/lib/docs-hash';

/** The schema scrolls to the leaf. The page scroller handles ordinary headings. */
export function syncCnOpenApiHashTarget() {
  const params = new URLSearchParams(window.location.search);
  const field = params.get('s-highlight');
  if (!field || !params.get('path'))
    return syncDocsHashTargetFromLocation('auto');

  // A response tab can mount after the initial hash event. Check ownership
  // when the target has settled, before the page would scroll to its root.
  return syncDocsHashTargetFromLocation('auto', (target) => {
    const highlighted = target.matches('[data-openapi-schema-highlighted]')
      ? target
      : target.querySelector('[data-openapi-schema-highlighted]');
    return highlighted?.querySelector('code')?.textContent !== field;
  });
}
