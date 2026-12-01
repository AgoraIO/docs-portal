import type { Nodes, Root } from 'mdast';
import type { MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx-jsx';

type Kind = 'component' | 'api-table';
type MarkAnchor = (kind: Kind) => void;
const componentNames = new Set([
  'DocsTable',
  'ApiSignature',
  'Tabs',
  'CodeBlockTabs',
  'DocsImage',
  'Steps',
  'Callout',
  'CalloutContainer',
]);

/** Empty legacy targets remain linkable, but do not break a component group.
 * Annotate only literal targets between known blocks, without moving content
 * or adding runtime wrappers. A run can contain any number of aliases. */
export function remarkComponentBoundaries() {
  return (tree: Root) => visit(tree);
}

function visit(node: Nodes) {
  if (!('children' in node)) return;
  if (
    node.type === 'root' ||
    node.type === 'mdxJsxFlowElement' ||
    node.type === 'listItem' ||
    node.type === 'blockquote'
  ) {
    let previous: Kind | undefined;
    let aliases: MarkAnchor[] = [];
    for (const child of node.children as Nodes[]) {
      if (whitespace(child)) continue;
      const anchor = emptyAnchor(child);
      if (anchor) {
        aliases.push(anchor);
        continue;
      }
      const next = componentKind(child);
      if (previous && next) {
        const kind =
          previous === 'api-table' && next === 'api-table'
            ? 'api-table'
            : 'component';
        for (const mark of aliases) mark(kind);
      }
      aliases = [];
      previous = next;
    }
  }
  for (const child of node.children as Nodes[]) visit(child);
}

function whitespace(node: Nodes) {
  return node.type === 'text' && !node.value.trim();
}

function isJsx(node: Nodes): node is MdxJsxFlowElement | MdxJsxTextElement {
  return node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement';
}

function emptyAnchor(node: Nodes): MarkAnchor | undefined {
  if (
    node.type === 'paragraph' &&
    node.children.length === 0 &&
    node.data?.hName === 'span' &&
    typeof node.data.hProperties?.id === 'string'
  ) {
    return (kind) => {
      node.data = {
        ...node.data,
        hProperties: {
          ...node.data?.hProperties,
          'data-docs-related-gap': kind,
        },
      };
    };
  }
  if (
    !isJsx(node) ||
    node.name !== 'a' ||
    !node.children.every(whitespace) ||
    !node.attributes.some(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' &&
        (attribute.name === 'id' || attribute.name === 'name') &&
        typeof attribute.value === 'string' &&
        attribute.value.length > 0,
    ) ||
    !node.attributes.every(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' &&
        (attribute.name === 'id' ||
          attribute.name === 'name' ||
          attribute.name === 'data-docs-related-gap') &&
        typeof attribute.value === 'string',
    )
  )
    return;
  return (kind) => {
    const attribute = node.attributes.find(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' &&
        attribute.name === 'data-docs-related-gap',
    );
    if (attribute?.type === 'mdxJsxAttribute') attribute.value = kind;
    else
      node.attributes.push({
        type: 'mdxJsxAttribute',
        name: 'data-docs-related-gap',
        value: kind,
      });
  };
}

function componentKind(node: Nodes): Kind | undefined {
  if (node.type === 'list' || node.type === 'table' || node.type === 'code')
    return 'component';
  if (node.type === 'paragraph') {
    return node.children.some(
      (child) =>
        child.type === 'image' ||
        (child.type === 'link' &&
          child.children.some((child) => child.type === 'image')),
    )
      ? 'component'
      : undefined;
  }
  if (!isJsx(node)) return;
  if (node.name === 'ParameterList') return 'api-table';
  if (node.name === 'ApiReturns') {
    return node.children.some(hasReturnDescription) ? 'api-table' : 'component';
  }
  if (node.name && componentNames.has(node.name)) return 'component';
}

function hasReturnDescription(node: Nodes): boolean {
  if (whitespace(node) || emptyAnchor(node)) return false;
  if (node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression')
    return false;
  if (isJsx(node) && node.name === 'ApiReturnType') return false;
  if (node.type === 'paragraph')
    return node.children.some(hasReturnDescription);
  return true;
}
