import {
  CodeBlockTab,
  CodeBlockTabs,
  CodeBlockTabsList,
} from 'fumadocs-ui/components/codeblock';
import { type ComponentProps, createContext } from 'react';
import { cn } from '@/lib/cn';

export const CodeBlockTabContext = createContext<{
  label?: string;
  sharedFrame: boolean;
} | null>(null);

const sharedTab = { sharedFrame: true };

/** Code-only alternatives share one frame and a toolbar on the tab row. */
export function DocsCodeBlockTabs({
  className,
  ...props
}: ComponentProps<typeof CodeBlockTabs>) {
  return (
    <CodeBlockTabs
      {...props}
      className={cn(
        'docs-code-tabs relative overflow-hidden bg-fd-card',
        className,
      )}
    />
  );
}

export function DocsCodeBlockTabsList({
  className,
  ...props
}: ComponentProps<typeof CodeBlockTabsList>) {
  return (
    <div className="docs-code-tabs-header border-b">
      <CodeBlockTabsList
        {...props}
        className={cn('mr-20 min-h-11 min-w-0 bg-fd-card', className)}
      />
    </div>
  );
}

export function DocsCodeBlockTab({
  children,
  value,
  ...props
}: ComponentProps<typeof CodeBlockTab>) {
  return (
    <CodeBlockTab {...props} value={value}>
      <CodeBlockTabContext value={sharedTab}>{children}</CodeBlockTabContext>
    </CodeBlockTab>
  );
}
