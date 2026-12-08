// The public Swift SDK search tool covers the iOS and macOS RTC 4.x DocC publications.
import reported from './fixtures/english-sdk-mcp-reported.json' with {
  type: 'json',
};

export const englishSwiftTool = 'algolia_search_index_agora_swift_api_ref';
const kinds = new Set(['method', 'property', 'class', 'case']);

export function englishDoccCases(
  navigator,
  root,
  platform,
  version,
  requirements = [],
) {
  const namesByKind = new Map();
  function visit(nodes) {
    for (const node of nodes) {
      if (
        kinds.has(node.type) &&
        node.path?.startsWith('/documentation/') &&
        node.title
      ) {
        const names = namesByKind.get(node.type) ?? new Map();
        const urls = names.get(node.title) ?? new Set();
        urls.add(new URL(root + node.path).href);
        names.set(node.title, urls);
        namesByKind.set(node.type, names);
      }
      if (node.children) visit(node.children);
    }
  }
  for (const tree of Object.values(navigator.interfaceLanguages ?? {}))
    visit(tree);
  const cases = [];
  for (const kind of kinds) {
    const definitions = namesByKind.get(kind);
    if (!definitions?.size)
      throw new Error('The DocC navigator has no ' + kind + ' declarations.');
    const required = requirements
      .filter((row) => row.appleKind === kind)
      .map((row) => row.query);
    for (const query of required)
      if (!definitions.has(query))
        throw new Error(
          'Missing reported ' +
            platform +
            ' ' +
            kind +
            ' in the published DocC navigator: ' +
            query,
        );
    const names = [...definitions.keys()].sort();
    const sample = new Set([
      names[Math.floor(names.length / 4)],
      names[Math.floor((3 * names.length) / 4)],
      ...required,
    ]);
    for (const query of sample)
      cases.push({
        id: ['docc', platform, kind, query].join(':'),
        group: 'sdk-apple',
        query,
        facets: {
          platform: [platform],
          version: [version],
          symbol_kind: [kind],
        },
        expectedUrls: [...definitions.get(query)].sort(),
        maxRank: 1,
        blocker: true,
      });
  }
  return cases;
}

export async function publishedEnglishDoccCases() {
  const version = '4.x';
  const groups = await Promise.all(
    ['ios', 'macos'].map(async (platform) => {
      const root =
        'https://api-ref.agora.io/en/video-sdk/' + platform + '/' + version;
      const response = await fetch(root + '/index/index.json', {
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok)
        throw new Error(
          'English DocC navigator returned HTTP ' +
            response.status +
            ' for ' +
            platform,
        );
      return englishDoccCases(
        await response.json(),
        root,
        platform,
        version,
        reported,
      );
    }),
  );
  return groups.flat();
}
