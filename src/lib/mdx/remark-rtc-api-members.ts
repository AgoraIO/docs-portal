import { createHash } from 'node:crypto';
import type { Root } from 'mdast';
import type { VFile } from 'vfile';
import { extractRtcApiMembers } from '../api-correspondence/extract';
import { isCurrentRtcApiSource } from '../api-correspondence/scopes.server';
import { normalizeApiSourceForFingerprint } from '../api-correspondence/source-fingerprint';
import { API_CORRESPONDENCE_SCHEMA } from '../api-correspondence/types';

/** Export reading metadata from the actual rendered-heading compilation pass. */
export function remarkRtcApiMembers() {
  return (tree: Root, file: VFile) => {
    if (!file.path || !isCurrentRtcApiSource(file.path)) return;
    const frontmatter = file.data.frontmatter as
      | {
          title?: unknown;
          _migration?: { generator?: unknown; sourceUrl?: unknown };
        }
      | undefined;
    const sourceUrl = frontmatter?._migration?.sourceUrl;
    const sourceId =
      typeof sourceUrl === 'string'
        ? sourceUrl
            .split(/[?#]/, 1)[0]
            .split('/')
            .filter(Boolean)
            .at(-1)
            ?.replace(/\.html$/, '')
        : undefined;
    const single =
      /\/api-[^/]+\.mdx$/.test(file.path) &&
      frontmatter?._migration?.generator === 'oxygen' &&
      typeof frontmatter.title === 'string' &&
      (!sourceId || sourceId.startsWith('api_'))
        ? {
            name: frontmatter.title,
            ...(sourceId ? { prototype: `${sourceId}__prototype` } : {}),
            evidence: JSON.stringify(frontmatter),
          }
        : undefined;
    const metadata = extractRtcApiMembers(tree, single);
    const fingerprint = createHash('sha256')
      .update(JSON.stringify(frontmatter ?? {}))
      .update(normalizeApiSourceForFingerprint(file.value))
      .update(JSON.stringify(metadata))
      .digest('hex');
    const data = file.data as Record<string, unknown>;
    data['mdx-export'] ??= [];
    const exports = data['mdx-export'] as {
      name: string;
      value: unknown;
    }[];
    exports.push({
      name: 'rtcApiMembers',
      value: {
        schemaVersion: API_CORRESPONDENCE_SCHEMA,
        fingerprint,
        ...metadata,
      },
    });
  };
}
