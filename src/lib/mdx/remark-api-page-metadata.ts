import { createHash } from 'node:crypto';
import type { Root } from 'mdast';
import type { VFile } from 'vfile';
import { API_PAGE_NAVIGATION_SCHEMA } from '../api-correspondence/page-navigation';
import { normalizeApiSourceForFingerprint } from '../api-correspondence/source-fingerprint';

type AnchorNode = {
  type: string;
  name?: string;
  depth?: number;
  data?: { hProperties?: { id?: unknown } };
  attributes?: { type: string; name: string; value?: unknown }[];
};
/** Lightweight page identity for Chinese SDK navigation; no member approval. */
export function remarkApiPageMetadata() {
  return (tree: Root, file: VFile) => {
    const sourcePath = file.path
      ?.replaceAll('\\', '/')
      .match(/(?:^|\/)(zh-CN\/api-reference\/.+\.(?:md|mdx))$/)?.[1];
    if (!sourcePath) return;
    const roots = new Set<string>();
    for (const node of tree.children as unknown as AnchorNode[]) {
      if (node.type === 'heading') break;
      const id =
        node.data?.hProperties?.id ??
        (node.name === 'a' || node.name === 'span'
          ? node.attributes?.find(
              (attr) =>
                attr.type === 'mdxJsxAttribute' &&
                (attr.name === 'id' || attr.name === 'name'),
            )?.value
          : undefined);
      if (typeof id === 'string' && /^toc_[\w-]+$/.test(id)) roots.add(id);
    }
    const documentId = roots.size === 1 ? [...roots][0] : undefined;
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          sourcePath,
          frontmatter: file.data.frontmatter,
          documentId,
        }),
      )
      .update(normalizeApiSourceForFingerprint(file.value))
      .digest('hex');
    const data = file.data as Record<string, unknown>;
    data['mdx-export'] ??= [];
    (data['mdx-export'] as { name: string; value: unknown }[]).push({
      name: 'apiPageMetadata',
      value: {
        schemaVersion: API_PAGE_NAVIGATION_SCHEMA,
        sourcePath,
        fingerprint,
        ...(documentId ? { documentId } : {}),
      },
    });
  };
}
