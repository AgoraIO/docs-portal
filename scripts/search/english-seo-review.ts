import {
  auditManifest,
  descriptionDeviation,
  type Entry,
  titleRisk,
} from './english-seo';

type Finding = {
  level: 'Error' | 'Warning' | 'Info';
  url: string;
  title: string;
  issue: string;
  peers?: string[];
};
type SourceError = { file: string; issue: string; url?: string };

function platformDuplicates(entries: Entry[]) {
  // Compare siblings only. A variant sharing its parent's title is not a collision.
  const groups = new Map<string, string[]>();
  for (const page of entries) {
    if (
      !page.url.startsWith('/en/') ||
      new URL(page.canonicalUrl).pathname === page.url
    )
      continue;
    const key = JSON.stringify([page.canonicalUrl, page.title]);
    const urls = groups.get(key) ?? [];
    urls.push(page.url);
    groups.set(key, urls);
  }
  return [...groups.values()].filter((urls) => urls.length > 1);
}

function snapshot(entries: Entry[]) {
  const audit = auditManifest(entries);
  const peers = (groups: string[][]) =>
    new Map(groups.flatMap((urls) => urls.map((url) => [url, urls] as const)));
  return {
    pages: new Map(
      entries.filter((p) => p.url.startsWith('/en/')).map((p) => [p.url, p]),
    ),
    fallback: new Set(audit.fallbacks),
    title: peers([
      ...audit.duplicateTitles.map((g) => g.urls),
      ...platformDuplicates(entries),
    ]),
    description: peers(audit.duplicateDescriptions.map((g) => g.urls)),
  };
}

export function reviewSeo(
  base: Entry[],
  candidate: Entry[],
  errors: SourceError[] = [],
) {
  const before = snapshot(base);
  const after = snapshot(candidate);
  const findings: Finding[] = errors.map(({ file, issue, url }) => ({
    level: 'Error',
    url: url ?? file,
    title: url ? (after.pages.get(url)?.title ?? '') : '',
    issue: `Description is ${issue}. Add a page summary.`,
  }));
  const blocked = new Set(errors.map((e) => e.url));
  for (const [url, page] of after.pages) {
    const old = before.pages.get(url);
    const { title, description } = page;
    const risk = titleRisk(title);
    const previous = titleRisk(old?.title ?? '');
    if (
      risk &&
      (risk > previous ||
        (risk === previous && title.length > (old?.title.length ?? 0)))
    ) {
      findings.push({
        url,
        title,
        level: risk === 2 ? 'Warning' : 'Info',
        issue:
          risk === 2
            ? `Title exceeds 60 even without brand (${title.length} total). Shorten the subject.`
            : `Over 60 only with brand (${title.length} total). Review if needed.`,
      });
    }
    for (const key of ['title', 'description'] as const) {
      // Only flag a changed/new participant with a newly conflicting peer.
      const group = after[key].get(url);
      if (
        !group ||
        (old?.[key] === page[key] && old.canonicalUrl === page.canonicalUrl)
      )
        continue;
      const peers = group.filter(
        (other) => other !== url && !before[key].get(url)?.includes(other),
      );
      if (peers.length)
        findings.push({
          url,
          title,
          peers,
          level: 'Warning',
          issue: `Duplicate ${key}. Distinguish from`,
        });
    }
    if (new URL(page.canonicalUrl).pathname !== url || blocked.has(url))
      continue;
    if (after.fallback.has(url) && !before.fallback.has(url)) {
      findings.push({
        url,
        title,
        level: 'Warning',
        issue: 'Generic description. Add a page summary.',
      });
    } else if (
      descriptionDeviation(description) >
        (old ? descriptionDeviation(old.description) : 0) &&
      !before.fallback.has(url)
    ) {
      findings.push({
        url,
        title,
        level: 'Info',
        issue: `Description length ${description.length}. Aim for 110–160.`,
      });
    }
  }
  const order = { Error: 0, Warning: 1, Info: 2 };
  return findings.sort(
    (a, b) => order[a.level] - order[b.level] || a.url.localeCompare(b.url),
  );
}

// Encode Markdown controls (including mentions) before embedding repository text.
function text(value: string) {
  return value
    .replace(/\s+/g, ' ')
    .replace(/[&<>@|*_[\]~`\\!()#]/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function renderSeoComment(findings: Finding[], pr: number) {
  const link = (path: string) =>
    path.startsWith('/en/')
      ? `[${text(path)}](https://docs-portal-pr-${pr}.vercel.app${path
          .split('/')
          .map((p) =>
            encodeURIComponent(p).replaceAll('(', '%28').replaceAll(')', '%29'),
          )
          .join('/')})`
      : text(path);
  if (!findings.length) return 'No new or worsened English SEO findings.';
  const count = (level: Finding['level']) =>
    findings.filter((f) => f.level === level).length;
  const lines = [
    `**${findings.length} new or worsened findings** · ${count('Error')} blocking · ${count('Warning')} warnings · ${count('Info')} informational`,
    '',
  ];
  const table =
    '| Level | Preview page | Generated title | Finding and next step |\n| --- | --- | --- | --- |';
  lines.push(table);
  let size = 0;
  let expanded = false;
  for (const [i, f] of findings.entries()) {
    const peers = f.peers?.slice(0, 3).map(link).join(', ') ?? '';
    const row = `| ${f.level} | ${link(f.url)} | ${text(f.title) || 'No published page'} | ${text(f.issue)} ${peers} |`;
    size += row.length;
    if (size > 48000 || i >= 100) {
      lines.push(
        '',
        `Showing ${i} of ${findings.length}. See the full report in the workflow artifact.`,
      );
      break;
    }
    if (i === 8) {
      lines.push('', '<details><summary>More findings</summary>', '', table);
      expanded = true;
    }
    lines.push(row);
  }
  if (expanded) lines.push('', '</details>');
  return lines.join('\n');
}
