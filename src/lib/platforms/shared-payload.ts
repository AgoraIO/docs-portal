import { type PlatformKey, platformRegistry } from './registry';

export type SharedPlatformPayloadIndex = {
  version: 1;
  pages: Record<string, PlatformKey[]>;
};

export type PlatformStaticPayload = {
  activePath?: string;
  body: {
    kind: string;
    contentPath?: string;
    panels?: { platform: string; contentPath: string }[];
    platformTabs?: {
      canonicalPlatform: string;
      defaultPlatform?: string;
      initialPlatform?: string;
      platforms: string;
    };
  };
  markdownUrl: string;
  titlePlatforms?: string[];
  toc?: unknown[];
};

function hasContentPath(path: unknown) {
  return typeof path === 'string' && path.trim().length > 0;
}

// Only literal platform keys are eligible for the query redirect at build time.
export function sharedPayloadPlatforms(
  payload: PlatformStaticPayload,
  canonicalPath: string,
): PlatformKey[] {
  if (
    payload?.activePath !== canonicalPath ||
    'redirectUrl' in payload ||
    !payload.body?.platformTabs
  ) {
    return [];
  }
  const platforms: unknown = JSON.parse(payload.body.platformTabs.platforms);
  if (!Array.isArray(platforms)) return [];
  return platforms.filter(
    (key): key is PlatformKey =>
      typeof key === 'string' &&
      Object.hasOwn(platformRegistry, key) &&
      hasPlatformContent(payload, key),
  );
}

export function hasPlatformContent(
  { body, markdownUrl }: PlatformStaticPayload,
  platform: string,
) {
  return (
    typeof markdownUrl === 'string' &&
    markdownUrl.endsWith('.md') &&
    hasContentPath(body.contentPath) &&
    (body.kind === 'mdx' ||
      (body.kind === 'platform-group' &&
        Array.isArray(body.panels) &&
        body.panels.some(
          (panel) =>
            panel?.platform === platform && hasContentPath(panel.contentPath),
        )))
  );
}
