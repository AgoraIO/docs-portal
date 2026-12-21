// Reviewed destinations for buildPages in scripts/migrate-cloud-recording.mjs.
// Each migrated article keeps its leaf slug in the listed directory.
const articleDirectories = {
  'develop/authentication-workflow': 'build/set-up-authentication',
  'develop/composite-mode': 'build/start-a-recording',
  'develop/convert-format': 'build/process-recorded-files',
  'develop/individual-mode': 'build/start-a-recording',
  // Only v1 supports mode/individual with streamMode set to original.
  'develop/individual-nontranscoding': 'v1',
  'develop/integrate-token-generation': 'build/set-up-authentication',
  'develop/layout': 'build/customize-the-recording',
  'develop/manage-files': 'build/process-recorded-files',
  'develop/merge-files': 'build/process-recorded-files',
  'develop/online-play': 'build/process-recorded-files',
  'develop/playback': 'build/process-recorded-files',
  'develop/receive-notifications': 'build/handle-events',
  'develop/recording-video-profile': 'build/customize-the-recording',
  'develop/screen-capture': 'build/start-a-recording',
  'develop/subscription': 'build/customize-the-recording',
  'develop/webpage-load-timeout': 'build/customize-the-recording',
  'develop/webpage-mode': 'build/start-a-recording',
  'best-practices/integration-best-practices': 'build/best-practices',
  'best-practices/webpage-best-practices': 'build/best-practices',
};

/**
 * The server and artifact generator include different historical rule sets.
 * Keep their existing exact matches and fill only missing slash variants.
 * @param {{ legacyPath: string }[]} rules
 * @returns {import('./redirects').LegacySitemapRedirectRule[]}
 */
export function getMissingCloudRecordingRedirects(rules) {
  const existing = new Set(rules.map((rule) => rule.legacyPath));
  return Object.entries(articleDirectories).flatMap(([path, directory]) => {
    const source = `/en/cloud-recording/${path}`;
    const target = `/en/realtime-media/cloud-recording/${directory}/${path.split('/').at(-1)}`;
    return [source, `${source}/`]
      .filter((legacyPath) => !existing.has(legacyPath))
      .map((legacyPath) => ({
        legacyUrl: `https://docs.agora.io${legacyPath}`,
        legacyPath,
        target,
        type: 'exact-slug',
        confidence: 'high',
        evidence: [`scripts/migrate-cloud-recording.mjs buildPages: ${path}`],
        preserveSearch: true,
      }));
  });
}
