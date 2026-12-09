import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CatalogPage } from '../../src/lib/search/english-sdk-catalog-key';
import type { GoldenSearchCase } from '../../src/lib/search/golden-search-queries';

// A query without a chosen platform can legitimately open any published definition of the same member.
// Read the published declaration records directly, independent of the client's spelling, ranking and scope logic.
export async function includePublishedDestinations(
  cases: readonly GoldenSearchCase[],
) {
  const directory = join(process.cwd(), 'src/lib/search/english-sdk-catalog');
  const shards = await readdir(directory);
  const pages = (
    await Promise.all(
      shards
        .filter((file) => file.endsWith('.json'))
        .map(
          async (file) =>
            JSON.parse(
              await readFile(join(directory, file), 'utf8'),
            ) as CatalogPage[],
        ),
    )
  ).flat();
  return cases.map((entry) => {
    if (!entry.publishedSdkSymbol) return entry;
    if (entry.platform)
      throw new Error(
        'Platform-specific destinations must be explicit: ' + entry.query,
      );
    const { kind, names, owners } = entry.publishedSdkSymbol;
    // Build a separate identity contract for each binding's value, including numbered overloads.
    const keys: Record<string, string[]> = {};
    const compact = (value: string) =>
      value.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const page of pages) {
      if (owners && !owners.includes(page.title)) continue;
      for (const [declaration, name, anchor] of page.members) {
        if (
          declaration !== kind ||
          !names.includes(name.replace(/ \[\d+\/\d+\]$/, ''))
        )
          continue;
        const url =
          'https://api-ref.agora.io/en/' +
          page.path +
          (anchor ? '#' + anchor : '');
        const product = page.path.split('/')[0];
        const owningTypes = owners ?? (kind === 'class' ? names : [page.title]);
        const identities = keys[url] ?? [];
        keys[url] = identities;
        for (const owner of new Set([page.title, ...owningTypes])) {
          const prefix = product + '|' + compact(owner) + '|';
          if (kind === 'class')
            identities.push(prefix + 'class', prefix + 'type');
          else
            identities.push(
              prefix +
                compact(name) +
                '|' +
                (kind === 'field' ? 'member' : kind),
            );
        }
      }
    }
    if (!Object.keys(keys).length)
      throw new Error('No published destinations for ' + entry.query);
    return { ...entry, publishedDestinationKeys: keys };
  });
}
