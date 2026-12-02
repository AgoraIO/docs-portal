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

export function getCnSearchRoutePlatform(path: string, platform: string) {
  // RTM guides use cpp in the published URLs for the client SDK.
  return platform === 'cpp' &&
    isSamePathOrDescendant(path, '/zh-CN/realtime-media/rtm')
    ? cnClientCppPlatform
    : platform;
}
