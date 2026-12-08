import {
  flattenOpenApiSchemaView,
  type OpenApiSchemaPathItem,
  type OpenApiSchemaViewNode,
} from './schema-view';

export type PublishedOpenApiFieldTarget = {
  name: string;
  path: string;
  scope: string;
  type?: string;
  description: string;
  anchor: string;
};
export type OpenApiFieldTarget = PublishedOpenApiFieldTarget & {
  nodeId: string;
  canonicalAnchor: string;
  parentPath: OpenApiSchemaPathItem[];
};
const hex = (value: string) =>
  Array.from(value, (c) => c.codePointAt(0)!.toString(16)).join('_');

/** The renderer's actual schema view is the authority; examples never become definitions. */
export function buildOpenApiFieldTargets(
  rootId: string,
  nodes: OpenApiSchemaViewNode[],
): OpenApiFieldTarget[] {
  const seen = new Map<string, number>();
  return flattenOpenApiSchemaView(nodes).flatMap((node) => {
    if (
      !node.name.trim() ||
      !node.path ||
      node.rootContainer ||
      node.branchContainer ||
      /^\[key:/.test(node.name)
    )
      return [];
    const segments = [
      ...node.parentPath.slice(1).map((p) => p.name),
      node.name,
    ];
    const choices = (node.choices ?? []).map(
      (c) => c.options.find((o) => o.value === c.value)?.name ?? c.value,
    );
    const identity = JSON.stringify([
      rootId,
      segments,
      choices,
      node.variant ?? '',
    ]);
    const occurrence = seen.get(identity) ?? 0;
    seen.set(identity, occurrence + 1);
    const canonicalAnchor = `${rootId}-field-${hex(identity)}${occurrence ? `--${occurrence + 1}` : ''}`;
    const schema = node.schema as typeof node.schema & {
      searchDescription?: string;
    };
    return [
      {
        name: node.name,
        path: node.path,
        scope: rootId,
        type: schema.typeSpecified === false ? undefined : schema.typeName,
        description: schema.searchDescription ?? '',
        anchor: canonicalAnchor,
        nodeId: node.id,
        canonicalAnchor,
        parentPath: node.parentPath,
      },
    ];
  });
}
export function publishOpenApiFieldTargets(
  targets: OpenApiFieldTarget[],
): PublishedOpenApiFieldTarget[] {
  return targets.map(
    ({
      nodeId: _node,
      canonicalAnchor: _canonical,
      parentPath: _parent,
      ...target
    }) => target,
  );
}
