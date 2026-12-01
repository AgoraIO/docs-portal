import type { Root } from 'mdast';
import { visit } from 'unist-util-visit';

/** A single request line explicitly authored as HTTP uses the endpoint frame. */
export function remarkHttpRequests() {
  return (tree: Root) => {
    visit(tree, 'code', (node, index, parent) => {
      if (
        node.lang !== 'http' ||
        node.meta !== 'endpoint' ||
        index === undefined ||
        !parent
      )
        return;
      const request =
        /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE) ((?:https?:\/\/|\/|\{[^}]+\}\/)[^\r\n]+)$/.exec(
          node.value,
        );
      if (!request) return;
      parent.children[index] = {
        type: 'paragraph',
        children: [],
        position: node.position,
        data: {
          hName: 'HttpRequest',
          hProperties: { method: request[1], url: request[2] },
        },
      };
    });
  };
}
