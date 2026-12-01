import type { InventoryPage } from './build';
import {
  API_CORRESPONDENCE_SCHEMA,
  type CompiledApiPage,
  type RtcApiScope,
} from './types';

type SourcePage = {
  url: string;
  path: string;
  data: { load: () => Promise<{ _exports?: Record<string, unknown> }> };
};
type Payload =
  | {
      activePath: string;
      body: { kind: string; contentPath?: string };
    }
  | { redirectUrl: string }
  | null;

/** Revalidate actual publication on every run, including unchanged sources. */
export async function collectPublishedRtcMembers(
  sourcePages: SourcePage[],
  loadPayload: (url: string) => Promise<Payload>,
  resolveScope: (
    url: string,
    sourcePath: string,
  ) => { scope: RtcApiScope; version: string } | undefined,
  onProgress: (index: number) => void = () => {},
) {
  const pages: InventoryPage[] = [];
  const excluded: { url: string; reason: string }[] = [];
  for (const [index, page] of sourcePages.entries()) {
    const publication = resolveScope(page.url, page.path);
    if (!publication) {
      excluded.push({ url: page.url, reason: 'unsupported-current-source' });
      continue;
    }
    const payload = await loadPayload(page.url);
    if (
      !payload ||
      'redirectUrl' in payload ||
      payload.activePath !== page.url ||
      payload.body.kind !== 'mdx' ||
      payload.body.contentPath !== page.path
    ) {
      excluded.push({
        url: page.url,
        reason: !payload ? 'unresolved' : 'redirect-or-other-canonical-body',
      });
      continue;
    }
    const loaded = await page.data.load();
    const metadata = loaded._exports?.rtcApiMembers as
      | CompiledApiPage
      | undefined;
    if (
      !metadata ||
      metadata.schemaVersion !== API_CORRESPONDENCE_SCHEMA ||
      !Array.isArray(metadata.members) ||
      !Array.isArray(metadata.headings)
    )
      throw new Error(`Compiled RTC member metadata missing: ${page.path}`);
    pages.push({
      url: page.url,
      ...publication,
      sourcePath: `content/docs/${page.path}`,
      metadata,
    });
    onProgress(index);
  }
  return { pages, excluded };
}
