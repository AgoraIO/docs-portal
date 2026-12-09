import { Link2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { syncDocsHashTargetFromLocation } from '@/lib/docs-hash';
import { useGlobalSchemaPresentation } from './GlobalSchemaPresentation';
import { OpenApiFieldCatalog } from './OpenApiFieldCatalog';
import { useLegacyOpenApiFieldLink } from './useLegacyOpenApiFieldLink';

export function OpenApiResponseHeaderRow({
  anchorId,
  legacyAnchorId,
  searchTarget,
  copyLinkLabel,
  deprecated = false,
  deprecatedLabel,
  details,
  name,
  type,
}: {
  anchorId: string;
  legacyAnchorId?: string;
  searchTarget?: { scope: string; description: string };
  copyLinkLabel: string;
  deprecated?: boolean;
  deprecatedLabel: string;
  details?: ReactNode;
  name: string;
  type: string;
}) {
  const aliases = useMemo(
    () =>
      new Map(
        legacyAnchorId && legacyAnchorId !== anchorId
          ? [[legacyAnchorId, anchorId]]
          : [],
      ),
    [anchorId, legacyAnchorId],
  );
  useLegacyOpenApiFieldLink(aliases);
  const rowRef = useRef<HTMLDivElement>(null);
  const [highlighted, setHighlighted] = useState(false);
  useEffect(() => {
    const reveal = () =>
      setHighlighted(window.location.hash.slice(1) === anchorId);
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, [anchorId]);
  useEffect(() => {
    if (!highlighted) return;
    const frame = requestAnimationFrame(() => {
      rowRef.current?.focus({ preventScroll: true });
      syncDocsHashTargetFromLocation('auto');
    });
    return () => cancelAnimationFrame(frame);
  }, [highlighted]);
  const global = useGlobalSchemaPresentation();
  return (
    <div
      className="openapi-response-header-row scroll-mt-24 border-t border-fd-border py-4 first:border-t-0"
      data-docs-hash-layout="deferred"
      id={anchorId}
      ref={rowRef}
      tabIndex={highlighted ? -1 : undefined}
      data-openapi-schema-highlighted={highlighted ? '' : undefined}
    >
      {searchTarget ? (
        <OpenApiFieldCatalog
          targets={[
            { ...searchTarget, name, path: name, type, anchor: anchorId },
          ]}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <code className="font-medium text-fd-primary">{name}</code>
        <span className="font-mono text-fd-muted-foreground text-sm">
          {type}
        </span>
        <span className="flex-1" />
        {deprecated ? (
          <span className="font-mono text-fd-warning text-xs">
            {deprecatedLabel}
          </span>
        ) : null}
        <a
          aria-label={`${copyLinkLabel} ${global ? anchorId : name}`}
          className="openapi-field-anchor rounded p-1 text-fd-muted-foreground"
          href={`#${anchorId}`}
        >
          <Link2 aria-hidden="true" className="size-3.5" />
        </a>
      </div>
      {details ? <div className="prose-no-margin pt-2">{details}</div> : null}
    </div>
  );
}
