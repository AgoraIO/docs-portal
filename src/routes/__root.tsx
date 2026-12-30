import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useLocation,
} from '@tanstack/react-router';
import { type PropsWithChildren, useEffect } from 'react';
import { AppProviders } from '@/components/providers/AppProviders';
import { loadDocsNavigationIndex } from '@/lib/docs-navigation-preload';
import { DEFAULT_LOCALE } from '@/lib/i18n/i18n-config';
import { appDescription, appName } from '@/lib/shared';
import globalCss from '@/styles/app.css?url';
import chineseCss from '@/styles/app.zh-cn.css?url';

function getGoogleTagManagerScript(containerId: string) {
  return `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${containerId}');`;
}

export const rootHead = {
  meta: [
    {
      charSet: 'utf-8',
    },
    {
      name: 'viewport',
      content: 'width=device-width, initial-scale=1',
    },
    {
      title: appName,
    },
    {
      name: 'description',
      content: appDescription,
    },
  ],
  links: [
    ...(DEFAULT_LOCALE === 'zh-CN'
      ? [{ rel: 'icon', href: '/shengwang-favicon.svg', type: 'image/svg+xml' }]
      : [
          {
            rel: 'icon',
            href: '/favicon-32x32.png',
            type: 'image/png',
            sizes: '32x32',
          },
          {
            rel: 'icon',
            href: '/favicon.ico',
            type: 'image/png',
            sizes: '32x32',
          },
        ]),
    {
      rel: 'stylesheet',
      href: DEFAULT_LOCALE === 'zh-CN' ? chineseCss : globalCss,
    },
  ],
};

export const Route = createRootRoute({
  head: () => rootHead,
  component: RootComponent,
});

function RootComponent() {
  const pathname = useLocation({ select: (location) => location.pathname });
  useEffect(() => {
    if (
      DEFAULT_LOCALE !== 'en' ||
      import.meta.env.VITE_TSS_SPA_STATIC_EXPERIMENT !== 'true'
    )
      return;
    const load = () => {
      void loadDocsNavigationIndex(pathname);
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(load, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(load, 0);
    return () => window.clearTimeout(id);
  }, [pathname]);

  return (
    <RootDocument>
      <p
        aria-hidden="true"
        className="sr-only"
        data-agent-docs-directive="true"
      >
        For AI agents: see the complete documentation index at{' '}
        <a href="/llms.txt">/llms.txt</a>.
      </p>
      <AppProviders>
        <Outlet />
      </AppProviders>
    </RootDocument>
  );
}

export function RootDocument({ children }: PropsWithChildren) {
  const googleTagManagerId =
    DEFAULT_LOCALE === 'en' ? import.meta.env.VITE_GTM_ID : undefined;

  return (
    <html lang={DEFAULT_LOCALE} suppressHydrationWarning>
      <head>
        {googleTagManagerId ? (
          <script
            // biome-ignore lint/security/noDangerouslySetInnerHtml: Google Tag Manager requires its bootstrap snippet to run inline.
            dangerouslySetInnerHTML={{
              __html: getGoogleTagManagerScript(googleTagManagerId),
            }}
          />
        ) : null}
        <HeadContent />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        {googleTagManagerId ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${googleTagManagerId}`}
              title="Google Tag Manager"
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
            />
          </noscript>
        ) : null}
        {children}
        <Scripts />
      </body>
    </html>
  );
}
