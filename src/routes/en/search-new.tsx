import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { preserveRedirectSearch } from '@/lib/docs-redirect-url';
import { isPublishedDocLocale } from '@/lib/docs-routing';

export const Route = createFileRoute('/en/search-new')({
  beforeLoad: ({ location }) => {
    if (!isPublishedDocLocale('en')) throw notFound();
    throw redirect({
      href: preserveRedirectSearch('/en/search', location),
      statusCode: 301,
    });
  },
});
