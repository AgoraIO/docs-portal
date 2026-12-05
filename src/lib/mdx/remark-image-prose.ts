import type { Nodes, Paragraph, Root } from 'mdast';
import type { MdxJsxTextElement } from 'mdast-util-mdx-jsx';

function whitespace(node: Nodes) {
  return node.type === 'text' && !node.value.trim();
}

function image(node: Nodes) {
  return (
    node.type === 'image' ||
    node.type === 'imageReference' ||
    ((node.type === 'mdxJsxTextElement' || node.type === 'mdxJsxFlowElement') &&
      (node.name === 'DocsImage' || node.name === 'img'))
  );
}

function inlineContainer(node: Nodes) {
  return (
    ['link', 'linkReference', 'emphasis', 'strong', 'delete'].includes(
      node.type,
    ) ||
    (node.type === 'mdxJsxTextElement' &&
      ['a', 'span', 'strong', 'em', 'b', 'i', 'del', 's'].includes(
        node.name ?? '',
      ))
  );
}

/** Inspect known phrasing syntax, without guessing what custom JSX renders. */
export function hasDocsImage(node: Nodes): boolean {
  if (image(node)) return true;
  if (
    'children' in node &&
    (node.type === 'paragraph' || inlineContainer(node))
  )
    return node.children.some(hasDocsImage);
  return false;
}

function imageBlock(node: Nodes): boolean {
  return (
    image(node) ||
    ('children' in node &&
      inlineContainer(node) &&
      node.children.some(hasDocsImage) &&
      node.children.every((child) => whitespace(child) || imageBlock(child)))
  );
}

function emptyAlias(node: Nodes) {
  return (
    node.type === 'mdxJsxTextElement' &&
    node.name === 'a' &&
    node.children.every(whitespace) &&
    node.attributes.some(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' &&
        (attribute.name === 'id' || attribute.name === 'name'),
    ) &&
    !node.attributes.some(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' && attribute.name === 'href',
    )
  );
}

/** A mixed paragraph can keep a wide image without widening its prose.
 * Static phrasing spans preserve the source text, links, image and ID order. */
export function remarkImageProse() {
  return (tree: Root) => visit(tree);
}

function visit(node: Nodes) {
  if (node.type === 'paragraph') wrapProse(node);
  if ('children' in node)
    for (const child of node.children as Nodes[]) visit(child);
}

function wrapProse(node: Paragraph) {
  if (
    !hasDocsImage(node) ||
    node.data?.hProperties?.['data-docs-image-prose'] ||
    node.children.every(
      (child) => whitespace(child) || emptyAlias(child) || imageBlock(child),
    )
  )
    return;

  const children: Paragraph['children'] = [];
  let run: Paragraph['children'] = [];
  const flush = () => {
    if (!run.length) return;
    if (run.every((child) => whitespace(child) || emptyAlias(child)))
      children.push(...run);
    else {
      const span: MdxJsxTextElement = {
        type: 'mdxJsxTextElement',
        name: 'span',
        attributes: [
          { type: 'mdxJsxAttribute', name: 'data-docs-prose-run', value: '' },
        ],
        children: run,
      };
      children.push(span);
    }
    run = [];
  };
  for (const child of node.children) {
    if (imageBlock(child)) {
      flush();
      children.push(child);
    } else run.push(child);
  }
  flush();
  node.children = children;
  node.data = {
    ...node.data,
    hProperties: {
      ...node.data?.hProperties,
      'data-docs-image-prose': true,
    },
  };
}
