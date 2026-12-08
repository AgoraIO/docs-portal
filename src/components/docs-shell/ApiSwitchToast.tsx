'use client';

import { XIcon } from 'lucide-react';
import { type CSSProperties, useEffect } from 'react';
import { toast } from 'sonner';
import {
  getPlatformIconSrc,
  isMonochromePlatformIcon,
} from '@/components/docs-overview/platform-icon-src';
import { Toaster } from '@/components/ui/sonner';
import type { ApiSwitchNotice } from '@/lib/api-switch-feedback.zh-cn';
import { cn } from '@/lib/cn';

const NOTICE_ID = 'api-platform-switch';

/** Lazy UI island: English and ordinary documentation never load Sonner for this feature. */
export default function ApiSwitchToast({
  notice,
}: {
  notice: ApiSwitchNotice & { sequence: number };
}) {
  useEffect(() => {
    const icon = getPlatformIconSrc(notice.platformId);
    toast(notice.title, {
      id: NOTICE_ID,
      description: notice.description,
      duration: 4500,
      icon: (
        <img
          alt=""
          src={icon}
          referrerPolicy="no-referrer"
          className={cn(
            'size-5',
            isMonochromePlatformIcon(icon) && 'dark:invert',
          )}
        />
      ),
    });
    return () => {
      toast.dismiss(NOTICE_ID);
    };
  }, [notice]);
  return (
    <Toaster
      position="bottom-center"
      visibleToasts={1}
      closeButton
      offset={24}
      mobileOffset={16}
      containerAriaLabel="文档切换提示"
      icons={{ close: <XIcon className="size-4" /> }}
      style={{ '--width': '436px', fontFamily: 'inherit' } as CSSProperties}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: '关闭提示',
        classNames: {
          toast:
            'flex w-full items-center gap-3 rounded-xl border border-border bg-popover px-4 py-3.5 pr-12 text-popover-foreground shadow-lg',
          title: 'text-sm leading-5 font-semibold [overflow-wrap:anywhere]',
          description:
            'mt-0.5 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]',
          content: 'min-w-0 flex-1',
          icon: 'flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted',
          closeButton:
            'absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-md text-muted-foreground before:absolute before:-inset-1.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        },
      }}
    />
  );
}
