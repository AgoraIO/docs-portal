import { isSamePathOrDescendant } from '../docs-routing';
import {
  type CnSearchPlatform,
  cnClientCppPlatform,
} from './cn-search-platforms';

// These scopes follow the CN SDK publication directories and the API catalog's
// client/server ownership. The nested Web SDK is a separate version publication
// in rtc/react-sdk/meta.json and takes precedence over the React parent.
const sdkPlatforms: { scope: string; platforms: CnSearchPlatform[] }[] = [
  {
    scope: '/zh-CN/api-reference/rtc/react-sdk/web-sdk',
    platforms: ['web'],
  },
  {
    scope: '/zh-CN/api-reference/rtc/react-sdk',
    platforms: ['react'],
  },
  {
    scope: '/zh-CN/api-reference/rtc/csharp-windows',
    platforms: ['csharp', 'windows'],
  },
  {
    scope: '/zh-CN/api-reference/rtm/android',
    platforms: ['android'],
  },
  {
    scope: '/zh-CN/api-reference/rtm/cpp',
    platforms: [cnClientCppPlatform],
  },
];

export function getCnSearchSdkPlatforms(path: string) {
  return sdkPlatforms.find(({ scope }) => isSamePathOrDescendant(path, scope))
    ?.platforms;
}

export {
  applyCnSearchGuidePlatforms,
  getCnSearchGuidePlatforms,
} from './cn-guide-platforms.mjs';
export { getCnSearchRoutePlatform } from './cn-route-platform.mjs';
