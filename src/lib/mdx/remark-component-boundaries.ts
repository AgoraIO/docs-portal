import type { Nodes, Root } from 'mdast';
import type { MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx-jsx';
import { hasDocsImage } from './remark-image-prose';

type Kind = 'component' | 'api-table';
type ProseGap = 'paragraph' | 'list' | 'heading-2' | 'heading-3' | 'heading-4';
type MarkAnchor = (
  name: 'data-docs-related-gap' | 'data-docs-prose-gap',
  value: string,
) => void;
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
    let previousNode: Nodes | undefined;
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
        for (const mark of aliases) mark('data-docs-related-gap', kind);
      } else if (previousNode && aliases.length > 0) {
        const gap = proseGap(previousNode, child);
        if (gap) for (const mark of aliases) mark('data-docs-prose-gap', gap);
      }
      aliases = [];
      previous = next;
      previousNode = child;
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
    return (name, value) => {
      node.data = {
        ...node.data,
        hProperties: {
          ...node.data?.hProperties,
          [name]: value,
        },
      };
    };
  }
  if (
    !isJsx(node) ||
    (node.name !== 'a' && node.name !== 'span') ||
    !node.children.every(whitespace) ||
    !node.attributes.some(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' &&
        (attribute.name === 'id' ||
          (node.name === 'a' && attribute.name === 'name')) &&
        typeof attribute.value === 'string' &&
        attribute.value.length > 0,
    ) ||
    !node.attributes.every(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' &&
        (attribute.name === 'id' ||
          attribute.name === 'name' ||
          attribute.name === 'data-docs-related-gap' ||
          attribute.name === 'data-docs-prose-gap') &&
        typeof attribute.value === 'string',
    )
  )
    return;
  return (name, value) => {
    const attribute = node.attributes.find(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' && attribute.name === name,
    );
    if (attribute?.type === 'mdxJsxAttribute') attribute.value = value;
    else
      node.attributes.push({
        type: 'mdxJsxAttribute',
        name,
        value,
      });
  };
}

function componentKind(node: Nodes): Kind | undefined {
  if (node.type === 'list' || node.type === 'table' || node.type === 'code')
    return 'component';
  if (node.type === 'paragraph') {
    return hasDocsImage(node) ? 'component' : undefined;
  }
  if (!isJsx(node)) return;
  if (node.name === 'ParameterList') return 'api-table';
  if (node.name === 'ApiReturns') {
    return node.children.some(hasReturnDescription) ? 'api-table' : 'component';
  }
  if (node.name && componentNames.has(node.name)) return 'component';
}

function proseGap(previous: Nodes, next: Nodes): ProseGap | undefined {
  if (excludesProse(previous) || excludesProse(next)) return;
  const paragraph = (node: Nodes) =>
    node.type === 'paragraph' &&
    node.data?.hName !== 'span' &&
    !hasDocsImage(node);
  if (paragraph(previous) && paragraph(next)) return 'paragraph';
  if (
    (paragraph(previous) && next.type === 'list') ||
    (previous.type === 'list' && paragraph(next))
  )
    return 'list';
  if (paragraph(next) || next.type === 'list') {
    if (
      previous.type === 'heading' &&
      previous.depth >= 2 &&
      previous.depth <= 4
    )
      return `heading-${previous.depth}` as ProseGap;
    if (isJsx(previous) && ['h2', 'h3', 'h4'].includes(previous.name ?? ''))
      return `heading-${previous.name?.slice(1)}` as ProseGap;
  }
}

function excludesProse(node: Nodes) {
  const value = node.data?.hProperties?.className;
  const classes = Array.isArray(value) ? value.map(String) : [];
  if (classes.includes('not-prose')) return true;
  return (
    isJsx(node) &&
    node.attributes.some((attribute) => {
      if (attribute.type !== 'mdxJsxAttribute') return true;
      if (attribute.name !== 'className' && attribute.name !== 'class')
        return false;
      return (
        typeof attribute.value !== 'string' ||
        attribute.value.split(/\s+/).includes('not-prose')
      );
    })
  );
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
