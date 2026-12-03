import type { SdkDownloadVersion } from './sdk-downloads-data';

export type InstallCommand = { tool: string; command: string };

/**
 * Derive a copyable install command from a version's package-registry URL.
 * Known registries yield an install command; pin the version when present in the URL.
 */
export function deriveInstallCommand(
  version: SdkDownloadVersion,
): InstallCommand | null {
  const raw = version.packageManager;
  if (!raw) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const segments = url.pathname.split('/').filter(Boolean);

  switch (url.hostname) {
    case 'github.com': {
      const podspec = url.pathname.match(
        /^\/CocoaPods\/Specs\/blob\/[^/]+\/Specs\/[^/]+\/[^/]+\/[^/]+\/([^/]+)\/([^/]+)\/[^/]+\.podspec\.json$/,
      );
      return podspec
        ? {
            tool: 'CocoaPods',
            command: `pod '${podspec[1]}', '${podspec[2]}'`,
          }
        : null;
    }
    case 'central.sonatype.com':
    case 'search.maven.org': {
      // /artifact/<group>/<artifact>/<version>/...
      if (segments[0] === 'artifact' && segments.length >= 4) {
        const [, group, artifact, mavenVersion] = segments;
        return {
          tool: 'Gradle',
          command: `implementation '${group}:${artifact}:${mavenVersion}'`,
        };
      }
      return null;
    }
    case 'download.agora.io': {
      // Agora Maven repository: /maven/<group path>/<artifact>/<version>/<file>
      if (segments[0] === 'maven' && segments.length >= 5) {
        const groupEnd = segments.length - 3;
        const group = segments.slice(1, groupEnd).join('.');
        const artifact = segments[groupEnd];
        const mavenVersion = segments[groupEnd + 1];
        if (group && segments[groupEnd + 2].startsWith(`${artifact}-`)) {
          return {
            tool: 'Gradle',
            command: `implementation '${group}:${artifact}:${mavenVersion}'`,
          };
        }
      }
      return null;
    }
    case 'pub.dev': {
      // /packages/<name>[/versions/<version>]
      if (segments[0] === 'packages' && segments[1]) {
        const name = segments[1];
        const pinned =
          segments[2] === 'versions' && segments[3] ? `:${segments[3]}` : '';
        return { tool: 'Flutter', command: `flutter pub add ${name}${pinned}` };
      }
      return null;
    }
    case 'unpkg.com': {
      // /<name>@<version>/... or /@scope/<name>@<version>/...
      if (!segments[0]) {
        return null;
      }
      const spec =
        segments[0].startsWith('@') && segments[1]
          ? `${segments[0]}/${segments[1]}`
          : segments[0];
      return { tool: 'npm', command: `npm i ${spec}` };
    }
    case 'www.npmjs.com': {
      // /package/<name> or /package/@scope/name, optionally followed by /v/<version>
      if (segments[0] !== 'package' || !segments[1]) {
        return null;
      }
      const scoped = segments[1].startsWith('@');
      if (scoped && !segments[2]) {
        return null;
      }
      const name = scoped ? `${segments[1]}/${segments[2]}` : segments[1];
      const versionIndex = scoped ? 3 : 2;
      const pinned =
        segments[versionIndex] === 'v' && segments[versionIndex + 1]
          ? `@${segments[versionIndex + 1]}`
          : '';
      return { tool: 'npm', command: `npm i ${name}${pinned}` };
    }
    case 'swiftpackageindex.com': {
      // /<owner>/<repo>
      if (segments.length >= 2) {
        return {
          tool: 'Swift Package Manager',
          command: `https://github.com/${segments[0]}/${segments[1]}`,
        };
      }
      return null;
    }
    case 'pypi.org': {
      // /project/<name>[/<version>]/
      if (segments[0] === 'project' && segments[1]) {
        const pinned = segments[2] ? `==${segments[2]}` : '';
        return { tool: 'pip', command: `pip install ${segments[1]}${pinned}` };
      }
      return null;
    }
    case 'pkg.go.dev': {
      // /<module-path>[@<version>] — the module path itself contains slashes,
      // so take the whole pathname (minus the leading slash) as the module spec.
      const modulePath = url.pathname.replace(/^\//, '');
      if (!modulePath) {
        return null;
      }
      return { tool: 'Go', command: `go get ${modulePath}` };
    }
    default:
      break;
  }

  switch (url.protocol) {
    case 'gradle:': {
      if (url.hostname && segments.length >= 2) {
        const [artifact, gradleVersion] = segments;
        return {
          tool: 'Gradle',
          command: `implementation '${url.hostname}:${artifact}:${gradleVersion}'`,
        };
      }
      return null;
    }
    case 'cocoapods:': {
      const pod = url.hostname;
      const version = url.searchParams.get('version');
      if (!pod) {
        return null;
      }
      return {
        tool: 'CocoaPods',
        command: version ? `pod '${pod}', '${version}'` : `pod '${pod}'`,
      };
    }
    case 'npm:': {
      const name = url.hostname;
      const version = url.searchParams.get('version');
      if (!name) {
        return null;
      }
      return {
        tool: 'npm',
        command: version ? `npm i ${name}@${version}` : `npm i ${name}`,
      };
    }
    default:
      return null;
  }
}
