import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getApiReferenceNodeMeta } from './api-reference-sidebar.testkit';
import {
  getScopedNavScopeSidebarNodes,
  resolveDocsNavScope,
} from './docs-nav-scope';
import { loadDocsPagePayload } from './docs-page.server';
import type { DocsSidebarNode } from './docs-tree';
import { getLLMText, source } from './source.server';

const root = '/en/api-reference/api-ref/im';
function hierarchy(nodes: DocsSidebarNode[]): unknown[] {
  return nodes.map((n) =>
    n.type === 'page'
      ? { title: n.title, url: n.url, type: n.type }
      : { title: n.title, type: n.type, children: hierarchy(n.children) },
  );
}
function leaves(
  nodes: DocsSidebarNode[],
): Extract<DocsSidebarNode, { type: 'page' }>[] {
  return nodes.flatMap((n) => (n.type === 'page' ? [n] : leaves(n.children)));
}

describe('Chat REST presentation', () => {
  const pages = source
    .getPages('en')
    .filter(
      (p) =>
        p.type === 'docs' && (p.url === root || p.url.startsWith(root + '/')),
    );
  it.each(pages)(
    'keeps the original article hierarchy on $url',
    async (page) => {
      const scope = resolveDocsNavScope({
        activePath: page.url,
        root: source.getPageTree('en'),
        tab: 'api-reference',
        getNodeMeta: getApiReferenceNodeMeta,
      });
      if (!scope) throw new Error('Missing Chat scope');
      const expected = getScopedNavScopeSidebarNodes({
        getNodeMeta: getApiReferenceNodeMeta,
        navScope: scope,
      });
      const payload = await loadDocsPagePayload(
        'en',
        'api-reference',
        page.url.split('/').slice(3),
      );
      if (!payload || 'redirectUrl' in payload)
        throw new Error('Missing Chat page');
      expect(hierarchy(payload.sidebar)).toEqual(hierarchy(expected));
      expect(
        leaves(payload.sidebar).every((n) => !n.method && !n.url.includes('#')),
      ).toBe(true);
    },
  );

  it('retains endpoint declarations in processed text and Markdown export', async () => {
    const path =
      'content/docs/en/api-reference/api-ref/im/chatroom-management/manage-chatroom-mutelist.md';
    const raw = readFileSync(path, 'utf8');
    expect(raw.match(/```http endpoint/g)).toHaveLength(5);
    const page = source
      .getPages('en')
      .find(
        (p) =>
          p.path ===
          'en/api-reference/api-ref/im/chatroom-management/manage-chatroom-mutelist.md',
      );
    if (page?.type !== 'docs') throw new Error('Missing mute list page');
    const processed = await page.data.getText('processed');
    expect(processed).toContain(
      'DELETE https://{host}/app-id/{app_id}/chatrooms/{chatroom_id}/mute/{member}',
    );
    expect(processed).toContain('## Unmuting members');
    const markdown = await getLLMText(page);
    expect(markdown).toContain('```http');
    expect(markdown).toContain(
      'DELETE https://{host}/app-id/{app_id}/chatrooms/{chatroom_id}/mute/{member}',
    );
  });
});
