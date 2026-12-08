import type { PublishedOpenApiFieldTarget } from '@/lib/openapi/search-targets';

/** Machine-readable definitions, emitted by the same components as their anchors. */
export function OpenApiFieldCatalog({
  targets,
}: {
  targets: PublishedOpenApiFieldTarget[];
}) {
  return (
    <script
      type="application/json"
      data-openapi-search-targets=""
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON text is escaped so authored descriptions cannot close this script.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(targets).replace(/</g, '\\u003c'),
      }}
    />
  );
}
