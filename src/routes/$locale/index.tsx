import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { preserveRedirectSearch } from '@/lib/docs-redirect-url';
import { isPublishedDocLocale } from '@/lib/docs-routing';

export const Route = createFileRoute('/$locale/')({
  loader: ({ params, location }) => {
    if (!isPublishedDocLocale(params.locale)) {
      throw notFound();
    }

    if (params.locale === 'en') {
      throw redirect({
        href: preserveRedirectSearch('/en/introduction', location),
        statusCode: 301,
      });
    }

    throw redirect({
      href: `/${params.locale}/introduction`,
    });
  },
  component: () => null,
});
