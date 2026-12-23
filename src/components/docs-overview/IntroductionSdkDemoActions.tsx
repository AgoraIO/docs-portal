import { ArrowDownToLineIcon, ArrowRightIcon, PlayIcon } from 'lucide-react';
import { publicPath } from '@/lib/public-path';

const SDK_HREF = '/zh-CN/reference/sdks';
const DEMO_HREF = '/zh-CN/reference/demo';

export function IntroductionSdkDemoActions() {
  return (
    <nav
      aria-label="SDK 与 Demo 快捷入口"
      className="not-prose mb-8 flex flex-wrap items-center gap-3"
      data-testid="introduction-sdk-demo-actions"
    >
      <a
        className="group inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-base font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        href={publicPath(DEMO_HREF)}
      >
        <PlayIcon aria-hidden="true" className="size-5 shrink-0" />
        <span>体验 Demo</span>
        <ArrowRightIcon
          aria-hidden="true"
          className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
        />
      </a>
      <a
        className="group inline-flex min-h-11 items-center gap-2 rounded-lg border border-[color:var(--line-strong)] bg-background px-5 text-base font-medium text-[color:var(--ink-2)] transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        href={publicPath(SDK_HREF)}
      >
        <ArrowDownToLineIcon aria-hidden="true" className="size-5 shrink-0" />
        <span>下载 SDK</span>
        <ArrowRightIcon
          aria-hidden="true"
          className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
        />
      </a>
    </nav>
  );
}
