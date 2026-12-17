import { DocsCodeCopyButton } from '@/components/DocsCodeBlock';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { getOpenApiMethodBadgeClassName } from '@/lib/openapi/method-badge';

/** A colored request line for explicitly marked authored HTTP endpoints. */
export function HttpRequest({ method, url }: { method: string; url: string }) {
  const normalizedMethod = method.trim().toUpperCase();
  return (
    <div
      className="not-prose flex min-w-0 flex-row items-center gap-2.5 rounded-xl border bg-fd-card p-3 text-fd-card-foreground"
      data-http-request=""
    >
      <Badge
        className={cn(
          'openapi-method-badge shrink-0 normal-case tracking-normal',
          getOpenApiMethodBadgeClassName(normalizedMethod),
        )}
        data-method={normalizedMethod}
      >
        {normalizedMethod}
      </Badge>
      <div className="min-w-0 flex-1 overflow-auto">
        <code className="text-nowrap text-[0.8125rem] text-fd-muted-foreground">
          {url}
        </code>
      </div>
      <DocsCodeCopyButton
        source={`${normalizedMethod} ${url}`}
        language="http"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fd-ring [&_svg]:size-4"
      />
    </div>
  );
}
