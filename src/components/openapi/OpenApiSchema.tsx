import { useTranslations } from '@fuma-translate/react';
import { useAnchorId } from '@fumadocs/api-docs/auto-anchor/client';
import {
  generateSchemaUI,
  type SchemaUIGeneratedData,
} from '@fumadocs/api-docs/components/schema';
import type { SchemaUIProps } from '@fumadocs/api-docs/components/schema/client';
import type { ParsedSchema } from '@fumadocs/api-docs/schema';
import { schemaToString } from '@fumadocs/api-docs/schema/to-string';
import { ChevronRight } from 'lucide-react';
import {
  Children,
  isValidElement,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DOCS_HASH_TARGET_EVENT,
  scrollDocsHashTargetAfterLayout,
} from '@/lib/docs-hash';
import {
  buildOpenApiAnchorId,
  getOpenApiSchemaFieldAnchorAliases,
} from '@/lib/openapi/anchors';
import {
  hasOpenApiSchemaTypeExpression,
  normalizeOpenApiSchema,
} from '@/lib/openapi/normalize-schema';
import {
  buildOpenApiSchemaView,
  flattenOpenApiSchemaView,
  getOpenApiSchemaArrayParentPath,
  type OpenApiSchemaData,
  type OpenApiSchemaPathItem,
  type OpenApiSchemaViewNode,
} from '@/lib/openapi/schema-view';
import {
  buildOpenApiFieldTargets,
  publishOpenApiFieldTargets,
} from '@/lib/openapi/search-targets';
import { useGlobalSchemaPresentation } from './GlobalSchemaPresentation';
import { OpenApiFieldCatalog } from './OpenApiFieldCatalog';
import {
  OpenApiSchemaFieldRow,
  type OpenApiSchemaFieldRowLabels,
} from './OpenApiSchemaFieldRow';
import {
  OpenApiSchemaAllowedValues,
  OpenApiSchemaMetadata,
  type OpenApiSchemaMetadataItem,
} from './OpenApiSchemaMetadata';
import {
  type OpenApiSchemaRevealTarget,
  OpenApiSchemaTree,
  type OpenApiSchemaTreeLabels,
  stableDomId,
} from './OpenApiSchemaTree';

type OpenApiSchemaClient = Omit<SchemaUIProps, 'generated'> & {
  rootId?: string;
};

export type OpenApiSchemaProps = {
  client: OpenApiSchemaClient;
  document?: unknown;
  emptyFallback?: ReactNode;
  legacyAnchorPrefix?: string;
  readOnly?: boolean;
  renderCodeblock: (options: { code: string; lang: string }) => ReactNode;
  renderExtraDescription?: (schema: unknown) => ReactNode;
  renderMarkdown: (markdown: string) => ReactNode;
  root: unknown;
  showExample?: boolean;
  writeOnly?: boolean;
};

type OpenApiSchemaFindTarget = {
  fieldPath: string;
  legacyAnchorId?: string;
  legacyAnchorIds?: string[];
  name: string;
  parentPath: OpenApiSchemaPathItem[];
};

type OpenApiLegacySchemaNavigation = {
  anchorPrefix: string;
  rootDisplay: 'inline' | 'property-trigger';
};

export function OpenApiSchema({
  client,
  document,
  emptyFallback,
  legacyAnchorPrefix,
  readOnly,
  renderCodeblock,
  renderExtraDescription,
  renderMarkdown,
  root,
  showExample,
  writeOnly,
}: OpenApiSchemaProps) {
  const global = useGlobalSchemaPresentation();
  const translations = useTranslations().translations;
  const fallbackRootId = useAnchorId([client.name]);
  const rootId = client.rootId ?? fallbackRootId;
  const legacyNavigation = useMemo(
    () => getLegacySchemaNavigation(rootId, legacyAnchorPrefix),
    [legacyAnchorPrefix, rootId],
  );
  const [navigationKey, setNavigationKey] = useState(0);
  const normalized = useMemo(() => {
    const booleanSources = new WeakMap<object, boolean>();
    return {
      root: global
        ? normalizeGlobalSchema(root, new WeakMap(), document)
        : normalizeOpenApiSchema(root, { document, booleanSources }),
      booleanSources,
    };
  }, [document, root, global]);
  const normalizedRoot = normalized.root;
  const generated = useMemo(() => {
    const generated = generateSchemaUI({
      readOnly,
      renderCodeblock: global
        ? renderCodeblock
        : (options) => (
            <div data-openapi-schema-code-value="">
              {renderCodeblock(options)}
            </div>
          ),
      renderMarkdown,
      root: removeOpenApiSchemaEnums(normalizedRoot) as ParsedSchema,
      showExample,
      translations,
      writeOnly,
    });

    const hiddenMetadataLabels = new Set(
      ['Items', 'Length', 'Match', 'Properties'].map((key) =>
        getOpenApiSchemaLabel(translations, key, key),
      ),
    );
    for (const schema of global ? [] : Object.values(generated.refs)) {
      schema.infoTags = schema.infoTags?.filter(
        ({ node }) =>
          !isValidElement<{ label?: string }>(node) ||
          !hiddenMetadataLabels.has(node.props.label ?? ''),
      );
    }

    appendOpenApiSchemaSourceMetadata(
      generated,
      normalizedRoot,
      { readOnly, writeOnly, booleanSources: normalized.booleanSources },
      document,
    );
    return appendOpenApiSchemaExtraDescriptions(
      generated,
      normalizedRoot,
      renderExtraDescription,
      document,
      { readOnly, writeOnly },
    );
  }, [
    readOnly,
    renderCodeblock,
    renderExtraDescription,
    renderMarkdown,
    normalizedRoot,
    normalized,
    global,
    document,
    showExample,
    translations,
    writeOnly,
  ]);
  const findTargets = useMemo(
    () =>
      buildOpenApiSchemaFindTargets(generated, client.name, legacyNavigation),
    [client.name, generated, legacyNavigation],
  );
  const legacyAnchorIdsByFieldPath = useMemo(() => {
    const idsByPath = new Map<string, string[]>();

    for (const target of findTargets) {
      if (target.legacyAnchorIds?.length) {
        idsByPath.set(target.fieldPath, target.legacyAnchorIds);
      }
    }

    return idsByPath;
  }, [findTargets]);
  const schemaView = useMemo(
    () =>
      buildOpenApiSchemaView(generated, client.name, {
        includeRootContainer: client.as === 'body',
        inlineUnionFields: global,
        rootRequired: client.required,
      }),
    [client.as, client.name, client.required, generated, global],
  );
  const fieldTargets = useMemo(
    () =>
      buildOpenApiFieldTargets(
        rootId,
        client.as === 'body'
          ? schemaView
          : [
              createOpenApiSchemaRootNode(
                generated,
                client.name,
                client.required ?? false,
                rootId,
              ),
              ...schemaView,
            ],
      ),
    [rootId, schemaView, generated, client.as, client.name, client.required],
  );
  const fieldAnchorsByNodeId = useMemo(
    () => new Map(fieldTargets.map((t) => [t.nodeId, t.canonicalAnchor])),
    [fieldTargets],
  );
  const labels = useMemo(
    () => getOpenApiSchemaLabels(translations),
    [translations],
  );
  const renderRemainingInfoTags = useCallback(
    (node: OpenApiSchemaViewNode) => getRemainingInfoTags(node, labels),
    [labels],
  );
  const [revealTarget, setRevealTarget] = useState<
    OpenApiSchemaRevealTarget | undefined
  >();
  const revealTargetInLocation = useCallback(
    (target: OpenApiSchemaFindTarget) => {
      const url = new URL(window.location.href);
      url.hash = `#${rootId}`;
      url.searchParams.set('path', encodeOpenApiSchemaPath(target.parentPath));
      url.searchParams.set('s-highlight', target.name);
      window.history.replaceState(window.history.state, '', url);
      setNavigationKey((current) => current + 1);
      setRevealTarget({
        fieldName: target.name,
        parentPath: normalizeOpenApiSchemaRevealPath(
          target.parentPath,
          legacyNavigation,
          generated,
        ),
      });
    },
    [generated, legacyNavigation, rootId],
  );

  const fieldRevealRequest = useRef(0);
  useEffect(() => {
    const revealField = (target: (typeof fieldTargets)[number]) => {
      fieldRevealRequest.current += 1;
      setRevealTarget({
        requestId: fieldRevealRequest.current,
        nodeId: target.nodeId,
        fieldName: target.name,
        parentPath: target.parentPath,
      });
    };
    const revealLegacyHashTarget = () => {
      const hash = decodeOpenApiSchemaHash(window.location.hash);
      if (!hash) return;

      const fieldTarget = fieldTargets.find(
        (candidate) => candidate.canonicalAnchor === hash,
      );
      if (fieldTarget) {
        revealField(fieldTarget);
        return;
      }
      const target = findTargets.find(
        (candidate) =>
          candidate.legacyAnchorId === hash ||
          candidate.legacyAnchorIds?.includes(hash),
      );
      if (target) revealTargetInLocation(target);

      if (!target && hash === rootId) {
        const path = decodeOpenApiSchemaPath(window.location.search, generated);
        if (path) {
          setRevealTarget({
            fieldName: path.fieldName,
            parentPath: normalizeOpenApiSchemaRevealPath(
              path.parentPath,
              legacyNavigation,
              generated,
            ),
          });
        }
      }
    };

    // Initial hydration and router restoration can finish after the first effect.
    // Replay only public field targets from the common navigation event; row-ID
    // notifications emitted by our own scroll controller must not feed back.
    const revealCanonicalTarget = (event: Event) => {
      const hash = decodeOpenApiSchemaHash(
        (event as CustomEvent<{ hash?: string }>).detail?.hash ?? '',
      );
      const target = fieldTargets.find(
        (target) => target.canonicalAnchor === hash,
      );
      if (target) revealField(target);
    };
    revealLegacyHashTarget();
    const frame = window.requestAnimationFrame(revealLegacyHashTarget);
    for (const event of ['hashchange', 'pageshow', 'popstate'])
      window.addEventListener(event, revealLegacyHashTarget);
    window.addEventListener(DOCS_HASH_TARGET_EVENT, revealCanonicalTarget);
    return () => {
      window.cancelAnimationFrame(frame);
      for (const event of ['hashchange', 'pageshow', 'popstate'])
        window.removeEventListener(event, revealLegacyHashTarget);
      window.removeEventListener(DOCS_HASH_TARGET_EVENT, revealCanonicalTarget);
    };
  }, [
    fieldTargets,
    findTargets,
    generated,
    legacyNavigation,
    revealTargetInLocation,
    rootId,
  ]);

  const rootSchema = generated.refs[generated.$root] as OpenApiSchemaData;
  const rootIsBodyTree =
    client.as === 'body' && rootSchema?.type !== 'primitive';
  const rootHasContainer =
    rootIsBodyTree &&
    rootSchema?.type !== 'object' &&
    rootSchema?.type !== 'or';
  const hasChoices = flattenOpenApiSchemaView(schemaView).some(
    (node) => node.choices?.length,
  );

  if (
    !global &&
    (normalizedRoot === false || (rootIsBodyTree && schemaView.length === 0))
  ) {
    return emptyFallback ?? null;
  }

  const rootMetadata = getOpenApiSchemaMetadataItems(rootSchema, labels);
  const exampleLabel = getOpenApiSchemaLabel(
    translations,
    'Example',
    'Example',
  );
  const rootExamples =
    !global && rootIsBodyTree && !rootHasContainer
      ? rootMetadata.filter((item) => item.label === exampleLabel)
      : [];

  const rootNode = createOpenApiSchemaRootNode(
    generated,
    client.name,
    client.required ?? false,
    rootId,
  );

  return (
    <>
      <OpenApiFieldCatalog targets={publishOpenApiFieldTargets(fieldTargets)} />
      {rootIsBodyTree && !rootHasContainer
        ? renderOpenApiSchemaDetails(
            rootSchema,
            global
              ? rootMetadata
              : rootMetadata.filter((item) => item.label !== exampleLabel),
          )
        : null}
      {rootIsBodyTree || hasChoices ? (
        <OpenApiSchemaTree
          client={client}
          key={navigationKey}
          labels={labels}
          legacyAnchorIdsByFieldPath={legacyAnchorIdsByFieldPath}
          fieldAnchorsByNodeId={fieldAnchorsByNodeId}
          nodes={
            rootIsBodyTree
              ? schemaView
              : [{ ...rootNode, children: schemaView, rootContainer: true }]
          }
          onCopyFieldLink={(node) => copyOpenApiSchemaFieldLink(rootId, node)}
          renderRemainingInfoTags={renderRemainingInfoTags}
          revealTarget={revealTarget}
          rootId={rootId}
        />
      ) : (
        <OpenApiSchemaParameterFields
          labels={labels}
          legacyAnchorIdsByFieldPath={legacyAnchorIdsByFieldPath}
          fieldAnchorsByNodeId={fieldAnchorsByNodeId}
          nodes={[
            rootNode,
            ...flattenOpenApiSchemaView(schemaView).map((node) => ({
              ...node,
              children: [],
            })),
          ]}
          onCopyFieldLink={(node) => copyOpenApiSchemaFieldLink(rootId, node)}
          renderRemainingInfoTags={renderRemainingInfoTags}
          revealTarget={revealTarget}
          rootId={rootId}
        />
      )}
      {rootExamples.length > 0 ? (
        <details className="openapi-schema-example group mt-4 min-w-0 border-fd-border border-t pt-3">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-md py-2 font-medium text-fd-foreground text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fd-ring [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 group-open:rotate-90"
            />
            {getOpenApiSchemaLabel(
              translations,
              'JSON example',
              'JSON example',
            )}
          </summary>
          <div className="min-w-0 space-y-3 pt-2">
            {rootExamples.map(({ key, value }, index) => (
              <div className="min-w-0" key={key ?? index}>
                {value}
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </>
  );
}

function renderOpenApiSchemaDetails(
  schema: OpenApiSchemaData,
  metadata: OpenApiSchemaMetadataItem[],
) {
  if (!schema.description && metadata.length === 0) return null;

  return (
    <div className="openapi-schema-description prose-no-margin text-fd-muted-foreground">
      {schema.description}
      <OpenApiSchemaMetadata items={metadata} />
    </div>
  );
}

function OpenApiSchemaParameterFields({
  fieldAnchorsByNodeId,
  legacyAnchorIdsByFieldPath,
  labels,
  nodes,
  onCopyFieldLink,
  renderRemainingInfoTags,
  revealTarget,
  rootId,
}: {
  fieldAnchorsByNodeId: ReadonlyMap<string, string>;
  legacyAnchorIdsByFieldPath: ReadonlyMap<string, string[]>;
  labels: OpenApiSchemaFieldRowLabels;
  nodes: OpenApiSchemaViewNode[];
  onCopyFieldLink: (node: OpenApiSchemaViewNode) => Promise<boolean>;
  renderRemainingInfoTags: (
    node: OpenApiSchemaViewNode,
  ) => OpenApiSchemaMetadataItem[];
  revealTarget?: OpenApiSchemaRevealTarget;
  rootId: string;
}) {
  const fieldsRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string>();
  const [highlightedTarget, setHighlightedTarget] = useState<{ id: string }>();
  const highlightedId = highlightedTarget?.id;
  const setHighlightedId = useCallback(
    (id: string | undefined) => setHighlightedTarget(id ? { id } : undefined),
    [],
  );
  const copyTimer = useRef<number | undefined>(undefined);
  const mountedRef = useRef(false);
  const copyRequestRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      copyRequestRef.current += 1;
    };
  }, []);
  useEffect(
    () => () => {
      if (copyTimer.current !== undefined)
        window.clearTimeout(copyTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!revealTarget) return;
    const target = nodes.find(
      (node) =>
        node.name === revealTarget.fieldName &&
        areOpenApiSchemaPathsEqual(node.parentPath, revealTarget.parentPath),
    );
    if (target) setHighlightedId(target.id);
  }, [nodes, revealTarget]);

  useEffect(() => {
    if (!highlightedId) return;
    const row = Array.from(
      fieldsRef.current?.querySelectorAll<HTMLElement>(
        '.openapi-schema-field-row',
      ) ?? [],
    ).find((candidate) => candidate.id === stableDomId(rootId, highlightedId));
    if (!row) return;

    const originalTabIndex = row.getAttribute('tabindex');
    row.setAttribute('data-openapi-schema-highlighted', '');
    row.tabIndex = -1;
    row
      .querySelector('code')
      ?.classList.add('rounded-sm', 'bg-primary', 'text-primary-foreground');
    row.focus({ preventScroll: true });
    scrollDocsHashTargetAfterLayout(`#${encodeURIComponent(row.id)}`, {
      behavior: 'auto',
      updateHistory: false,
    });

    return () => {
      if (originalTabIndex === null) row.removeAttribute('tabindex');
      else row.setAttribute('tabindex', originalTabIndex);
      row.removeAttribute('data-openapi-schema-highlighted');
      row
        .querySelector('code')
        ?.classList.remove(
          'rounded-sm',
          'bg-primary',
          'text-primary-foreground',
        );
    };
  }, [highlightedTarget, rootId]);

  return (
    <div className="openapi-schema-parameter-fields" ref={fieldsRef}>
      {nodes.map((node) => (
        <OpenApiSchemaFieldRow
          copied={copiedId === node.id}
          domId={stableDomId(rootId, node.id)}
          expanded={false}
          labels={labels}
          key={node.id}
          legacyAnchorIds={[
            ...(legacyAnchorIdsByFieldPath.get(node.path) ?? []),
            ...(fieldAnchorsByNodeId.get(node.id)
              ? [fieldAnchorsByNodeId.get(node.id)!]
              : []),
          ]}
          node={node}
          onCopy={() => {
            const requestId = copyRequestRef.current + 1;
            copyRequestRef.current = requestId;
            void handleOpenApiSchemaCopy(
              node,
              onCopyFieldLink,
              setCopiedId,
              copyTimer,
              () => mountedRef.current,
              () => copyRequestRef.current === requestId,
            );
          }}
          onExpandedChange={() => {}}
          remainingInfoTags={renderRemainingInfoTags(node)}
        />
      ))}
    </div>
  );
}

function createOpenApiSchemaRootNode(
  generated: SchemaUIGeneratedData,
  name: string,
  required: boolean,
  rootId: string,
): OpenApiSchemaViewNode {
  return {
    $type: generated.$root,
    children: [],
    depth: 0,
    id: rootId,
    name,
    parentPath: [{ $ref: generated.$root, name }],
    path: name,
    required,
    schema: generated.refs[generated.$root] as OpenApiSchemaData,
  };
}

function getOpenApiSchemaUnionParentPath(
  parentPath: OpenApiSchemaPathItem[],
  branchRef: string,
) {
  const current = parentPath.at(-1);
  if (!current) return;
  return [
    ...parentPath.slice(0, -1),
    {
      ...current,
      tabValues: [...(current.tabValues ?? []), branchRef],
    },
  ];
}

function getRemainingInfoTags(
  node: OpenApiSchemaViewNode,
  labels: OpenApiSchemaFieldRowLabels,
) {
  return getOpenApiSchemaMetadataItems(node.schema, labels);
}

function getOpenApiSchemaMetadataItems(
  schema: OpenApiSchemaData,
  labels: OpenApiSchemaFieldRowLabels,
): OpenApiSchemaMetadataItem[] {
  const items = Children.toArray(schema.infoTags?.map((tag) => tag.node) ?? [])
    .map((node, index) => getSchemaMetadataItem(node, index))
    .filter((item): item is OpenApiSchemaMetadataItem => item !== null);

  if (schema.allowedValues && schema.allowedValues.length > 0) {
    items.push({
      label: labels.allowedValues,
      key: 'allowed-values',
      value: <OpenApiSchemaAllowedValues values={schema.allowedValues} />,
    });
  }

  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) => {
      const priorityDifference =
        getSchemaMetadataPriority(left.item.label, labels) -
        getSchemaMetadataPriority(right.item.label, labels);
      return priorityDifference || left.index - right.index;
    })
    .map(({ item }) => item);
}

function getSchemaMetadataItem(
  node: ReactNode,
  index: number,
): OpenApiSchemaMetadataItem | null {
  if (!isValidElement<{ label?: unknown; children?: ReactNode }>(node)) {
    return null;
  }

  return typeof node.props.label === 'string'
    ? {
        key: `info-${index}`,
        label: node.props.label,
        display:
          isValidElement<{ 'data-openapi-schema-code-value'?: string }>(
            node.props.children,
          ) &&
          node.props.children.props['data-openapi-schema-code-value'] !==
            undefined
            ? 'block'
            : undefined,
        value: node.props.children,
      }
    : null;
}

function getSchemaMetadataPriority(
  label: string,
  labels: OpenApiSchemaFieldRowLabels,
) {
  if (label === labels.default) return 0;
  if (label === labels.range) return 1;
  if (label === labels.allowedValues) return 2;
  return 3;
}

function getOpenApiSchemaLabel(
  translations: Partial<Record<string, string>>,
  key: string,
  fallback: string,
) {
  return translations[`${key}(schema UI)`] ?? translations[key] ?? fallback;
}

function getOpenApiSchemaLabels(
  translations: Partial<Record<string, string>>,
): OpenApiSchemaTreeLabels {
  const translate = (key: string, fallback: string) =>
    getOpenApiSchemaLabel(translations, key, fallback);

  return {
    allowedValues: translate('Allowed values', 'Allowed values'),
    collapse: translate('Collapse', 'Collapse'),
    collapseAll: translate('Collapse all', 'Collapse all'),
    copiedLink: translate('Copied link to', 'Copied link to'),
    copyLink: translate('Copy link to', 'Copy link to'),
    default: translate('Default', 'Default'),
    deprecated: translate('Deprecated', 'Deprecated'),
    expand: translate('Expand', 'Expand'),
    expandAll: translate('Expand all', 'Expand all'),
    fields: translate('Fields', 'Fields'),
    properties: translate('properties', 'properties'),
    range: translate('Range', 'Range'),
    required: translate('Required', 'Required'),
  };
}

async function copyOpenApiSchemaFieldLink(
  rootId: string,
  node: OpenApiSchemaViewNode,
): Promise<boolean> {
  const url = new URL(window.location.href);
  url.hash = `#${rootId}`;
  url.searchParams.set('path', encodeOpenApiSchemaPath(node.parentPath));
  url.searchParams.set('s-highlight', node.name);
  try {
    if (!navigator.clipboard) return false;
    await navigator.clipboard.writeText(url.href);
    return true;
  } catch {
    return false;
  }
}

async function handleOpenApiSchemaCopy(
  node: OpenApiSchemaViewNode,
  onCopyFieldLink: (node: OpenApiSchemaViewNode) => Promise<boolean>,
  setCopiedId: (id: string | undefined) => void,
  copyTimer: { current: number | undefined },
  isMounted: () => boolean,
  isCurrentRequest: () => boolean,
) {
  try {
    if ((await onCopyFieldLink(node)) !== true) return;
  } catch {
    return;
  }

  if (!isMounted() || !isCurrentRequest()) return;

  setCopiedId(node.id);
  if (copyTimer.current !== undefined) {
    window.clearTimeout(copyTimer.current);
  }
  copyTimer.current = window.setTimeout(() => {
    if (!isMounted() || !isCurrentRequest()) return;
    setCopiedId(undefined);
    copyTimer.current = undefined;
  }, 1000);
}

function areOpenApiSchemaPathsEqual(
  left: OpenApiSchemaPathItem[],
  right: OpenApiSchemaPathItem[],
) {
  return (
    left.length === right.length &&
    left.every((item, index) => {
      const other = right[index];
      return (
        item.$ref === other.$ref &&
        item.name === other.name &&
        JSON.stringify(item.tabValues ?? []) ===
          JSON.stringify(other.tabValues ?? [])
      );
    })
  );
}

function normalizeOpenApiSchemaRevealPath(
  path: OpenApiSchemaPathItem[],
  navigation?: OpenApiLegacySchemaNavigation,
  generated?: SchemaUIGeneratedData,
) {
  if (navigation?.rootDisplay === 'property-trigger' && generated) {
    const [root, next] = path;
    const rootSchema = root ? generated.refs[root.$ref] : undefined;
    if (
      root?.$ref === generated.$root &&
      ((next?.$ref === root.$ref && next.name === root.name) ||
        (rootSchema?.type === 'array' &&
          next?.$ref === rootSchema.item.$type &&
          next.name === `${root.name}[]`))
    ) {
      return path.slice(1);
    }
  }
  return path;
}

export function decodeOpenApiSchemaPath(
  search: string,
  generated: SchemaUIGeneratedData,
) {
  const url = new URL(search, window.location.origin);
  const encodedPath = url.searchParams.get('path');
  const fieldName = url.searchParams.get('s-highlight');
  if (!encodedPath || !fieldName) return;

  const parentPath = decodeOpenApiSchemaPathItems(encodedPath);
  if (!parentPath) return;
  if (
    parentPath.some(
      (item) =>
        !item.name ||
        !item.$ref ||
        !generated.refs[item.$ref] ||
        (item.tabValues ?? []).some((value) => !generated.refs[value]),
    )
  ) {
    return;
  }

  return { fieldName, parentPath };
}

export function appendOpenApiSchemaSourceMetadata(
  generated: SchemaUIGeneratedData,
  root: unknown,
  options: {
    readOnly?: boolean;
    writeOnly?: boolean;
    booleanSources?: WeakMap<object, boolean>;
  },
  document?: unknown,
) {
  visit(generated.$root, root, new Set());

  function visit(ref: string, rawSchema: unknown, ancestors: Set<string>) {
    if (ancestors.has(ref)) return;
    const schema = generated.refs[ref] as OpenApiSchemaData | undefined;
    if (!schema) return;

    const resolvedRawSchema = resolveLocalOpenApiSchemaReference(
      rawSchema,
      document,
    );
    const rawRecord = isRecord(resolvedRawSchema)
      ? resolvedRawSchema
      : undefined;
    schema.searchDescription =
      typeof rawRecord?.description === 'string' ? rawRecord.description : '';
    const sourceBoolean = rawRecord && options.booleanSources?.get(rawRecord);
    if (sourceBoolean !== undefined) {
      const typeName = sourceBoolean ? 'any' : 'never';
      Object.assign(schema, {
        type: 'primitive',
        typeName,
        aliasName: typeName,
        typeSpecified: true,
      });
    }
    // Metadata-only schemas retain the parameter without inventing a type label.
    // Boolean schemas and authored type/constraint/reference expressions keep their labels.
    if (
      schema.type === 'primitive' &&
      rawRecord &&
      sourceBoolean === undefined &&
      !hasOpenApiSchemaTypeExpression(rawRecord)
    ) {
      schema.typeSpecified = false;
    }
    if (rawRecord && Array.isArray(rawRecord.enum)) {
      schema.allowedValues = rawRecord.enum;
    }

    const nextAncestors = new Set(ancestors).add(ref);
    if (schema.type === 'object') {
      for (const property of schema.props) {
        visit(
          property.$type,
          getRawOpenApiSchemaProperty(
            resolvedRawSchema,
            property.name,
            document,
          ),
          nextAncestors,
        );
      }
      return;
    }

    if (schema.type === 'array') {
      visit(schema.item.$type, rawRecord?.items, nextAncestors);
      return;
    }

    if (schema.type === 'or' || schema.type === 'and') {
      const rawBranches = getRawOpenApiSchemaBranches(
        resolvedRawSchema,
        document,
      );
      const associatedBranches = associateOpenApiSchemaBranches(
        generated,
        schema.items,
        rawBranches,
        schema.type === 'or',
        options,
      );
      schema.items.forEach((item, index) => {
        visit(item.$type, associatedBranches[index], nextAncestors);
      });
    }
  }
}

function getRawOpenApiSchemaBranches(value: unknown, document?: unknown) {
  const resolvedValue = resolveLocalOpenApiSchemaReference(value, document);
  if (!isRecord(resolvedValue)) return [];
  if (Array.isArray(resolvedValue.type)) {
    return resolvedValue.type.map((type) => ({
      ...resolvedValue,
      ...(Array.isArray(resolvedValue.enum)
        ? {
            enum: resolvedValue.enum.filter((value) =>
              isOpenApiSchemaEnumValueForType(value, type),
            ),
          }
        : {}),
      type,
    }));
  }
  if (
    Array.isArray(resolvedValue.oneOf) &&
    Array.isArray(resolvedValue.anyOf)
  ) {
    return [
      { ...resolvedValue, anyOf: undefined },
      { ...resolvedValue, oneOf: undefined },
    ];
  }
  if (Array.isArray(resolvedValue.oneOf)) return resolvedValue.oneOf;
  if (Array.isArray(resolvedValue.anyOf)) return resolvedValue.anyOf;
  return [];
}

function isOpenApiSchemaEnumValueForType(value: unknown, type: string) {
  if (type === 'null') return value === null;
  if (type === 'string') return typeof value === 'string';
  if (type === 'number') return typeof value === 'number';
  if (type === 'integer')
    return typeof value === 'number' && Number.isInteger(value);
  if (type === 'boolean') return typeof value === 'boolean';
  return true;
}

function associateOpenApiSchemaBranches(
  generated: SchemaUIGeneratedData,
  items: { name: string; $type: string }[],
  rawBranches: unknown[],
  filterVisibility: boolean,
  options: { readOnly?: boolean; writeOnly?: boolean },
) {
  const remaining = rawBranches.filter(
    (branch) =>
      !filterVisibility ||
      isOpenApiSchemaBranchVisible(branch, options.readOnly, options.writeOnly),
  );
  const used = new Set<number>();

  return items.map((item, itemIndex) => {
    const generatedSchema = generated.refs[item.$type];
    const positionalBranch = remaining[itemIndex];
    const positionalIndex =
      positionalBranch !== undefined &&
      (!generatedSchema ||
        getOpenApiSchemaBranchType(positionalBranch) === generatedSchema.type)
        ? itemIndex
        : -1;
    const matchIndex = remaining.findIndex(
      (branch) =>
        getOpenApiSchemaBranchType(branch) === generatedSchema?.type &&
        getOpenApiSchemaBranchNames(branch).includes(item.name),
    );
    const fallbackIndex = remaining.findIndex(
      (branch, index) =>
        !used.has(index) &&
        (!generatedSchema ||
          getOpenApiSchemaBranchType(branch) === generatedSchema.type),
    );
    const selectedIndex =
      positionalIndex >= 0 && !used.has(positionalIndex)
        ? positionalIndex
        : matchIndex >= 0 && !used.has(matchIndex)
          ? matchIndex
          : fallbackIndex;
    if (selectedIndex < 0) return undefined;
    used.add(selectedIndex);
    return remaining[selectedIndex];
  });
}

function getOpenApiSchemaBranchNames(value: unknown) {
  if (!isRecord(value) && typeof value !== 'boolean') return [];
  try {
    const name = schemaToString(value as ParsedSchema, 1);
    if (!isRecord(value) || !Array.isArray(value.enum)) return [name];
    const withoutEnum = { ...value, enum: undefined };
    return [name, schemaToString(withoutEnum as ParsedSchema, 1)];
  } catch {
    return [];
  }
}

function getOpenApiSchemaBranchType(value: unknown) {
  if (typeof value === 'boolean') return 'primitive';
  if (!isRecord(value)) return;
  if (Array.isArray(value.type)) return 'or';
  if (value.oneOf && value.anyOf) return 'and';
  if (value.oneOf || value.anyOf) return 'or';
  if (value.type === 'object') return 'object';
  if (value.type === 'array') return 'array';
  return 'primitive';
}

function isOpenApiSchemaBranchVisible(
  value: unknown,
  readOnly = false,
  writeOnly = false,
) {
  if (!isRecord(value)) return true;
  if (value.writeOnly) return writeOnly;
  if (value.readOnly) return readOnly;
  return true;
}

function getRawOpenApiSchemaProperty(
  value: unknown,
  name: string,
  document?: unknown,
): unknown {
  const seen = new Set<object>();

  function find(candidate: unknown): unknown {
    const resolvedCandidate = resolveLocalOpenApiSchemaReference(
      candidate,
      document,
    );
    if (!isRecord(resolvedCandidate) || seen.has(resolvedCandidate)) return;
    seen.add(resolvedCandidate);

    const properties = isRecord(resolvedCandidate.properties)
      ? resolvedCandidate.properties
      : undefined;
    const matches: unknown[] = [];
    if (properties && Object.hasOwn(properties, name)) {
      matches.push(properties[name]);
    }
    const patternProperties = isRecord(resolvedCandidate.patternProperties)
      ? resolvedCandidate.patternProperties
      : undefined;
    if (patternProperties && Object.hasOwn(patternProperties, name)) {
      matches.push(patternProperties[name]);
    }
    if (name === '[key: string]' && resolvedCandidate.additionalProperties) {
      matches.push(resolvedCandidate.additionalProperties);
    }

    if (Array.isArray(resolvedCandidate.allOf)) {
      for (const item of resolvedCandidate.allOf) {
        const result = find(item);
        if (result !== undefined) matches.push(result);
      }
    }
    if (matches.length > 0) return mergeOpenApiSchemaPropertyMatches(matches);

    for (const key of ['oneOf', 'anyOf']) {
      if (!Array.isArray(resolvedCandidate[key])) continue;
      for (const item of resolvedCandidate[key]) {
        const result = find(item);
        if (result !== undefined) return result;
      }
    }

    if (resolvedCandidate.items && !Array.isArray(resolvedCandidate.items)) {
      return find(resolvedCandidate.items);
    }
  }

  return find(value);
}

function mergeOpenApiSchemaPropertyMatches(matches: unknown[]) {
  const schemas = matches.filter(isRecord);
  const enumSchemas = schemas.filter(isOpenApiSchemaWithEnum);
  if (schemas.length === 0) return matches[0];

  const merged: Record<string, unknown> = {};
  for (const schema of schemas) Object.assign(merged, schema);
  const descriptions = schemas
    .map((schema) => schema.description)
    .filter(
      (description): description is string => typeof description === 'string',
    );
  if (descriptions.length > 0) {
    merged.description = [...new Set(descriptions)].join('\n\n');
  }

  const callouts = schemas.flatMap((schema) =>
    Array.isArray(schema['x-docs-callouts']) ? schema['x-docs-callouts'] : [],
  );
  if (callouts.length > 0) merged['x-docs-callouts'] = callouts;

  const examples = schemas.flatMap((schema) => {
    const values = Array.isArray(schema.examples) ? schema.examples : [];
    return schema.example === undefined ? values : [...values, schema.example];
  });
  if (examples.length > 0) merged.examples = examples;
  if (schemas.some((schema) => schema.deprecated === true)) {
    merged.deprecated = true;
  }

  if (enumSchemas.length > 0) {
    const allowedValues = enumSchemas
      .slice(1)
      .reduce(
        (current, schema) =>
          current.filter((value) => schema.enum.includes(value)),
        [...enumSchemas[0].enum],
      );
    merged.enum = allowedValues;
  }
  return merged;
}

function isOpenApiSchemaWithEnum(
  schema: Record<string, unknown>,
): schema is Record<string, unknown> & { enum: unknown[] } {
  return Array.isArray(schema.enum);
}

function mergeOpenApiSchemaAllOfPropertyMetadata(value: unknown) {
  if (!Array.isArray(value)) return value;

  const propertyMatches = new Map<string, unknown[]>();
  for (const item of value) {
    if (!isRecord(item) || !isRecord(item.properties)) continue;
    for (const [name, property] of Object.entries(item.properties)) {
      propertyMatches.set(name, [
        ...(propertyMatches.get(name) ?? []),
        property,
      ]);
    }
  }

  return value.map((item) => {
    if (!isRecord(item) || !isRecord(item.properties)) return item;
    const properties = Object.fromEntries(
      Object.entries(item.properties).map(([name, property]) => {
        const matches = propertyMatches.get(name) ?? [];
        return [
          name,
          matches.length > 1
            ? mergeOpenApiSchemaPropertyMatches(matches)
            : property,
        ];
      }),
    );
    return { ...item, properties };
  });
}

function removeOpenApiSchemaEnums(
  value: unknown,
  seen: WeakMap<
    object,
    Partial<Record<OpenApiSchemaEnumContext, unknown>>
  > = new WeakMap(),
  context: OpenApiSchemaEnumContext = 'schema',
): unknown {
  const existing = isRecordOrArray(value)
    ? seen.get(value)?.[context]
    : undefined;
  if (existing !== undefined) return existing;

  if (Array.isArray(value)) {
    const output: unknown[] = [];
    setSeenOutput(value, output, seen, context);
    output.push(
      ...value.map((item) => removeOpenApiSchemaEnums(item, seen, context)),
    );
    return output;
  }
  if (!isRecord(value)) return value;

  const output: Record<string, unknown> = {};
  setSeenOutput(value, output, seen, context);
  for (const [key, item] of Object.entries(value)) {
    if (context === 'schema' && key === 'enum') continue;
    if (context === 'schema' && isOpenApiSchemaMapKeyword(key)) {
      output[key] = removeOpenApiSchemaPropertyMap(item, seen);
      continue;
    }
    if (context === 'schema' && key === 'allOf') {
      output[key] = removeOpenApiSchemaEnums(
        mergeOpenApiSchemaAllOfPropertyMetadata(item),
        seen,
        context,
      );
      continue;
    }
    output[key] = removeOpenApiSchemaEnums(
      item,
      seen,
      context === 'schema' && isOpenApiSchemaKeywordWithSchemas(key)
        ? 'schema'
        : 'data',
    );
  }
  return output;
}

type OpenApiSchemaEnumContext = 'data' | 'schema' | 'schema-map';

function removeOpenApiSchemaPropertyMap(
  value: unknown,
  seen: WeakMap<object, Partial<Record<OpenApiSchemaEnumContext, unknown>>>,
) {
  if (!isRecord(value)) return removeOpenApiSchemaEnums(value, seen, 'data');
  const existing = seen.get(value)?.['schema-map'];
  if (existing !== undefined) return existing;
  const output: Record<string, unknown> = {};
  setSeenOutput(value, output, seen, 'schema-map');
  for (const [key, item] of Object.entries(value)) {
    output[key] = removeOpenApiSchemaEnums(item, seen, 'schema');
  }
  return output;
}

function isRecordOrArray(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

function setSeenOutput(
  value: object,
  output: unknown,
  seen: WeakMap<object, Partial<Record<OpenApiSchemaEnumContext, unknown>>>,
  context: OpenApiSchemaEnumContext,
) {
  seen.set(value, { ...seen.get(value), [context]: output });
}

function isOpenApiSchemaKeywordWithSchemas(key: string) {
  return new Set([
    '$defs',
    'additionalItems',
    'additionalProperties',
    'allOf',
    'contains',
    'dependentSchemas',
    'else',
    'if',
    'items',
    'not',
    'oneOf',
    'anyOf',
    'prefixItems',
    'propertyNames',
    'then',
  ]).has(key);
}

function isOpenApiSchemaMapKeyword(key: string) {
  return new Set([
    '$defs',
    'definitions',
    'dependentSchemas',
    'patternProperties',
    'properties',
  ]).has(key);
}

export function buildOpenApiSchemaFindTargets(
  generated: SchemaUIGeneratedData,
  rootName: string,
  legacyNavigation?: OpenApiLegacySchemaNavigation,
) {
  const targets: OpenApiSchemaFindTarget[] = [];
  const rootPath = [{ $ref: generated.$root, name: rootName }];
  const legacyAnchorPrefix = legacyNavigation?.anchorPrefix;
  const rootUsesPropertyTrigger =
    legacyNavigation?.rootDisplay === 'property-trigger';

  if (legacyAnchorPrefix && rootUsesPropertyTrigger) {
    targets.push({
      fieldPath: rootName,
      legacyAnchorId: buildOpenApiAnchorId(legacyAnchorPrefix, rootName),
      name: rootName,
      parentPath: rootPath,
    });
  }

  visitSchema(generated.$root, rootPath, [], new Set());
  return addUniqueLegacySchemaAnchorIds(
    targets,
    legacyAnchorPrefix === 'request-body' ? 'request.body' : undefined,
  );

  function visitSchema(
    ref: string,
    parentPath: OpenApiSchemaPathItem[],
    fieldPath: string[],
    ancestors: Set<string>,
  ) {
    if (ancestors.has(ref)) return;
    const schema = generated.refs[ref];
    if (!schema) return;

    const nextAncestors = new Set(ancestors).add(ref);
    if (schema.type === 'object') {
      for (const property of schema.props) {
        const nextFieldPath = [...fieldPath, property.name];
        const targetFieldPath = nextFieldPath.join('.');
        if (fieldPath.length > 0 || legacyAnchorPrefix) {
          targets.push({
            fieldPath: targetFieldPath,
            legacyAnchorId: legacyAnchorPrefix
              ? buildOpenApiAnchorId(legacyAnchorPrefix, targetFieldPath)
              : undefined,
            name: property.name,
            parentPath,
          });
        }
        visitSchema(
          property.$type,
          [...parentPath, { $ref: property.$type, name: property.name }],
          nextFieldPath,
          nextAncestors,
        );
      }
      return;
    }

    if (schema.type === 'and' || schema.type === 'or') {
      for (const item of schema.items) {
        const nextParentPath = getOpenApiSchemaUnionParentPath(
          parentPath,
          item.$type,
        );
        if (!nextParentPath) continue;
        visitSchema(item.$type, nextParentPath, fieldPath, nextAncestors);
      }
      return;
    }

    if (schema.type === 'array') {
      const nextParentPath = getOpenApiSchemaArrayParentPath(
        parentPath,
        schema.item.$type,
      );
      if (!nextParentPath) return;
      visitSchema(schema.item.$type, nextParentPath, fieldPath, nextAncestors);
    }
  }
}

function addUniqueLegacySchemaAnchorIds(
  targets: OpenApiSchemaFindTarget[],
  legacyRootPath?: string,
) {
  const candidates = targets.map((target) =>
    Array.from(
      new Set(
        [
          target.legacyAnchorId,
          ...getOpenApiSchemaFieldAnchorAliases(
            target.fieldPath,
            legacyRootPath,
          ),
        ].filter((id): id is string => Boolean(id)),
      ),
    ),
  );
  const counts = new Map<string, number>();

  for (const ids of candidates) {
    for (const id of ids) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  return targets.map((target, index) => ({
    ...target,
    legacyAnchorIds: candidates[index].filter((id) => counts.get(id) === 1),
  }));
}

function getLegacySchemaNavigation(rootId: string, explicitPrefix?: string) {
  if (explicitPrefix) {
    return { anchorPrefix: explicitPrefix, rootDisplay: 'inline' } as const;
  }

  const parameterMatch = rootId.match(
    /^parameters\.(path|query|header|cookie)\./,
  );
  if (parameterMatch) {
    return {
      anchorPrefix: `${parameterMatch[1]}-parameters`,
      rootDisplay: 'property-trigger',
    } as const;
  }

  if (rootId.startsWith('request-body.')) {
    return {
      anchorPrefix: 'request-body',
      rootDisplay: 'inline',
    } as const;
  }

  return undefined;
}

export function encodeOpenApiSchemaPath(path: OpenApiSchemaPathItem[]) {
  return encodeURIComponent(JSON.stringify(path));
}

function decodeOpenApiSchemaPathItems(encodedPath: string) {
  try {
    const decoded = JSON.parse(decodeURIComponent(encodedPath));
    if (Array.isArray(decoded)) {
      const path = decoded.map(parseOpenApiSchemaPathItem);
      if (path.length > 0) return path;
    }
  } catch {
    // Fall through to the previous JSON-per-item and legacy formats.
  }

  try {
    const encodedItems = encodedPath.match(/[^|]+/g) ?? [];
    const path = encodedItems.map((item) =>
      parseOpenApiSchemaPathItem(JSON.parse(decodeURIComponent(item))),
    );
    if (path.length > 0) return path;
  } catch {
    // Fall back to the pre-JSON path format below.
  }

  return decodeLegacyOpenApiSchemaPathItems(encodedPath);
}

function parseOpenApiSchemaPathItem(decoded: unknown) {
  if (
    !isRecord(decoded) ||
    typeof decoded.name !== 'string' ||
    typeof decoded.$ref !== 'string' ||
    (decoded.tabValues !== undefined &&
      (!Array.isArray(decoded.tabValues) ||
        !decoded.tabValues.every((value) => typeof value === 'string')))
  ) {
    throw new Error('Invalid schema path item');
  }
  return {
    $ref: decoded.$ref,
    name: decoded.name,
    ...(decoded.tabValues ? { tabValues: decoded.tabValues } : {}),
  };
}

function decodeLegacyOpenApiSchemaPathItems(encodedPath: string) {
  return encodedPath.split('|').map((encoded) => {
    const [name, $ref, ...tabValues] = encoded.split('\0');
    return { $ref, name, tabValues };
  });
}

function decodeOpenApiSchemaHash(hash: string) {
  if (!hash.startsWith('#')) return '';
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}

function appendOpenApiSchemaExtraDescriptions(
  generated: SchemaUIGeneratedData,
  root: unknown,
  renderExtraDescription?: (schema: unknown) => ReactNode,
  document?: unknown,
  options: { readOnly?: boolean; writeOnly?: boolean } = {},
) {
  if (!renderExtraDescription) return generated;

  visit(generated.$root, root, new Set());
  return generated;

  function visit(ref: string, rawSchema: unknown, ancestors: Set<string>) {
    if (ancestors.has(ref)) return;
    const schema = generated.refs[ref];
    if (!schema) return;

    const resolvedRawSchema = resolveLocalOpenApiSchemaReference(
      rawSchema,
      document,
    );
    const extra = renderExtraDescription?.(resolvedRawSchema);
    if (extra !== undefined && extra !== null) {
      schema.description = (
        <>
          {schema.description}
          {extra}
        </>
      );
    }

    if (!isRecord(resolvedRawSchema)) return;
    const nextAncestors = new Set(ancestors).add(ref);
    if (schema.type === 'object') {
      for (const property of schema.props) {
        visit(
          property.$type,
          getRawOpenApiSchemaProperty(
            resolvedRawSchema,
            property.name,
            document,
          ),
          nextAncestors,
        );
      }
      return;
    }

    if (schema.type === 'array') {
      visit(schema.item.$type, resolvedRawSchema.items, nextAncestors);
      return;
    }

    if (schema.type === 'or' || schema.type === 'and') {
      const associatedBranches = associateOpenApiSchemaBranches(
        generated,
        schema.items,
        getRawOpenApiSchemaBranches(resolvedRawSchema, document),
        schema.type === 'or',
        options,
      );
      schema.items.forEach((item, index) => {
        if (associatedBranches[index] !== undefined) {
          visit(item.$type, associatedBranches[index], nextAncestors);
        }
      });
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeGlobalSchema(
  value: unknown,
  seen = new WeakMap<object, unknown>(),
  document?: unknown,
  resolvingRefs = new Set<string>(),
) {
  if (Array.isArray(value)) {
    const existing = seen.get(value);
    if (existing) return existing;
    const output: unknown[] = [];
    seen.set(value, output);
    output.push(
      ...value.map((item) =>
        normalizeGlobalSchema(item, seen, document, resolvingRefs),
      ),
    );
    return output;
  }
  if (!isRecord(value)) return value;

  if (typeof value.$ref === 'string') {
    const target =
      getLocalOpenApiSchemaRefTarget(value.$ref, document) ??
      (value as { '$ref-value'?: unknown })['$ref-value'];
    if (target !== undefined && !resolvingRefs.has(value.$ref)) {
      const nextResolvingRefs = new Set(resolvingRefs).add(value.$ref);
      const resolved = normalizeGlobalSchema(
        target,
        seen,
        document,
        nextResolvingRefs,
      );
      const output: Record<string, unknown> = isRecord(resolved)
        ? { ...resolved }
        : {};
      seen.set(value, output);
      for (const [key, item] of Object.entries(value)) {
        if (key === '$ref' || key === '$ref-value') continue;
        output[key] = normalizeGlobalSchema(
          item,
          seen,
          document,
          resolvingRefs,
        );
      }
      return output;
    }
  }

  const existing = seen.get(value);
  if (existing) return existing;
  const output: Record<string, unknown> = {};
  seen.set(value, output);
  for (const [key, item] of Object.entries(value)) {
    output[key] = normalizeGlobalSchema(item, seen, document, resolvingRefs);
  }
  if (value.example !== undefined && value.examples === undefined) {
    output.examples = [value.example];
  }
  if (value.nullable === true && typeof value.type === 'string') {
    output.type = [value.type, 'null'];
  }
  return output;
}

function resolveLocalOpenApiSchemaReference(
  value: unknown,
  document?: unknown,
) {
  if (!isRecord(value) || typeof value.$ref !== 'string') return value;
  const target = getLocalOpenApiSchemaRefTarget(value.$ref, document);
  if (!isRecord(target)) return value;
  return { ...target, ...value };
}

function getLocalOpenApiSchemaRefTarget(ref: string, document?: unknown) {
  if (!document || !ref.startsWith('#/')) return;
  return ref
    .slice(2)
    .split('/')
    .map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce<unknown>((current, segment) => {
      return isRecord(current) ? current[segment] : undefined;
    }, document);
}
