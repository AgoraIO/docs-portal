import { notFound } from '@tanstack/react-router';
import { getDocsPagePayload } from '@/lib/docs-page';
import type {
  DocsPagePayload,
  DocsRedirectPayload,
} from '@/lib/docs-page.server';
import {
  readStaticDocsPayload,
  shouldUseStaticDocsPayload,
} from '@/lib/docs-static-manifest';

export async function loadSearchPageShell(locale: string) {
  const input = {
    locale,
    slugSegments: [],
    tab: 'introduction',
  };
  const payload = shouldUseStaticDocsPayload()
    ? await readStaticDocsPayload<DocsPagePayload | DocsRedirectPayload>(input)
    : await getDocsPagePayload({ data: input });
  if (!payload || 'redirectUrl' in payload) throw notFound();
  return {
    tabs: payload.tabs,
    productScopes: payload.productScopes,
    localeLinks: payload.localeLinks,
  };
}
