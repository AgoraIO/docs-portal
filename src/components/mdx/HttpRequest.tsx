import { useCopyButton } from 'fumadocs-ui/utils/use-copy-button';
import { Check, Clipboard } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { getOpenApiMethodBadgeClassName } from '@/lib/openapi/method-badge';

/** The endpoint frame shared by authored requests and generated OpenAPI pages. */
export function HttpRequestBar({
  method,
  url,
  actions,
  openApi = false,
}: {
  method: string;
  url: string;
  actions?: ReactNode;
  openApi?: boolean;
}) {
  const normalizedMethod = method.trim().toUpperCase();
  return (
    <div
      className="not-prose flex min-w-0 flex-row items-center gap-2.5 rounded-xl border bg-fd-card p-3 text-fd-card-foreground"
      data-http-request={openApi ? undefined : ''}
    >
      {normalizedMethod ? (
        <Badge
          className={cn(
            'openapi-method-badge shrink-0 normal-case tracking-normal',
            getOpenApiMethodBadgeClassName(normalizedMethod),
          )}
          data-method={normalizedMethod}
          data-openapi-method={openApi ? normalizedMethod : undefined}
        >
          {normalizedMethod}
        </Badge>
      ) : null}
      {url ? (
        <>
          <div className="min-w-0 flex-1 overflow-auto">
            <code className="text-nowrap text-[0.8125rem] text-fd-muted-foreground">
              {url}
            </code>
          </div>
          {actions}
        </>
      ) : null}
    </div>
  );
}

export function HttpRequest({ method, url }: { method: string; url: string }) {
  const { t } = useTranslation('common');
  const request = `${method.trim().toUpperCase()} ${url}`;
  const [copied, copy] = useCopyButton(() =>
    navigator.clipboard.writeText(request),
  );
  return (
    <HttpRequestBar
      method={method}
      url={url}
      actions={
        <button
          aria-label={copied ? t('docs.copied') : t('docs.copyHttpRequest')}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fd-ring"
          data-checked={copied || undefined}
          onClick={copy}
          type="button"
        >
          {copied ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <Clipboard aria-hidden="true" className="size-4" />
          )}
        </button>
      }
    />
  );
}
