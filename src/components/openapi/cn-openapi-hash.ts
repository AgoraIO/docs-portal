import { syncDocsHashTargetFromLocation } from '@/lib/docs-hash';

/** Let the schema reveal its field. A plain section link still uses the page scroller. */
export function syncCnOpenApiHashTarget() {
  const url = new URL(window.location.href);
  if (url.searchParams.get('path') && url.searchParams.get('s-highlight')) {
    const target = document.getElementById(
      decodeURIComponent(url.hash.slice(1)),
    );
    // Field links encode the leaf in the query and the schema root in the hash.
    // Scrolling to the root after layout would hide the highlighted leaf.
    if (target?.matches('[data-openapi-schema-as], .openapi-schema-field-row'))
      return;
  }
  syncDocsHashTargetFromLocation('auto');
}
