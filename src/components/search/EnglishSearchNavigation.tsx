import type { TabSummary } from '@/lib/docs-tree';

export function EnglishSearchNavigation({ tabs }: { tabs?: TabSummary[] }) {
  if (!tabs?.length) return null;
  return (
    <nav
      aria-label="Browse documentation"
      className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm"
    >
      {tabs.map(({ id, title, url }) => (
        <a
          className="text-foreground underline underline-offset-4 hover:text-primary"
          href={url}
          key={id}
        >
          {title}
        </a>
      ))}
    </nav>
  );
}
