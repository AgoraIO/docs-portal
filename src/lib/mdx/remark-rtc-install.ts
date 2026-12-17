import { replaceSource } from 'fumadocs-core/mdx-plugins/stringifier';
import type { Root } from 'mdast';
import { visit } from 'unist-util-visit';
import type { VFile } from 'vfile';
import {
  type SdkDownloadPlatform,
  sdkDownloadPlatforms,
} from '../../components/docs-overview/sdk-downloads-data';

export function expandRtcInstallVersions(
  text: string,
  platforms: readonly SdkDownloadPlatform[] = sdkDownloadPlatforms,
) {
  return text.replace(
    /\{\{rtc\.(android|ios)\.(full|lite)\}\}/g,
    (_, platform: string, edition: string) => {
      const productId = `video-sdk-${platform}`;
      const product = platforms
        .find((p) => p.id === platform)
        ?.core.find((p) => p.id === productId);
      const suffix = `-${productId}${edition === 'lite' ? '-lite' : ''}`;
      // Catalog IDs distinguish Full, Lite and voice-only packages. Ignore test
      // builds even if a package registry advertises one as its latest release.
      const versions = product?.versions
        .filter((v) => v.id.endsWith(suffix))
        .map((v) => v.id.slice(0, -suffix.length))
        .filter((id) => /^\d+\.\d+\.\d+$/.test(id))
        .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
      if (!versions?.length)
        throw new Error(`No stable RTC SDK for ${platform} ${edition}`);
      return versions[0];
    },
  );
}

export function remarkRtcInstall() {
  return (tree: Root, file: VFile) => {
    if (
      !file.path
        ?.replaceAll('\\', '/')
        .endsWith('en/realtime-media/rtc/get-started-sdk.mdx')
    )
      return;
    visit(tree, 'code', (node) => {
      if (!node.value.includes('{{rtc.')) return;
      node.value = expandRtcInstallVersions(node.value);
      // Fumadocs also retains the original fenced source for Markdown exports.
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (start !== undefined && end !== undefined) {
        replaceSource(
          file,
          node,
          expandRtcInstallVersions(String(file).slice(start, end)),
        );
      }
    });
  };
}
