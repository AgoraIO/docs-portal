import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { preserveRedirectSearch } from '@/lib/docs-redirect-url';
import {
  isLegacyOneToOneDocsPath,
  legacyOneToOneDocsRedirect,
} from '@/lib/legacy-one-to-one-docs.mjs';
import { isRetiredCnLegacyDocsPath } from '@/lib/retired-cn-docs.mjs';
import shengwangGuideRedirects from '@/lib/shengwang-guide-redirects.json';
import { DOCS_REGION } from '@/lib/site-region';

export const Route = createFileRoute('/doc/$')({
  loader: ({ params, location }) => {
    const splat = params._splat ?? '';
    const legacyPath = `/doc/${splat}`.replace(/\/+$/, '');
    const isOneToOne = isLegacyOneToOneDocsPath(legacyPath);
    if (
      isRetiredCnLegacyDocsPath(legacyPath) ||
      (isOneToOne && DOCS_REGION !== 'cn')
    ) {
      throw notFound();
    }
    const lookupPath = isOneToOne
      ? legacyPath.replace(/\.html$/, '')
      : legacyPath;
    const reviewedTarget =
      (shengwangGuideRedirects as Record<string, string>)[lookupPath] ??
      (isOneToOne ? legacyOneToOneDocsRedirect.destination : undefined);

    if (reviewedTarget) {
      throw redirect({
        href: preserveRedirectSearch(reviewedTarget, location ?? {}),
        statusCode: 301,
      });
    }

    throw redirect({
      href: `https://doc.shengwang.cn/doc/${splat}`,
      statusCode: 308,
    });
  },
});
