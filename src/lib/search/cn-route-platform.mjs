import { toCnPublicSearchUrl } from './cn-search-urls.mjs';

// RTM publishes client C++ guides under /cpp. The search filter distinguishes
// the client SDK from server C++, while HTML panel IDs keep their route value.
/**
 * @template {string} T
 * @param {string} path
 * @param {T} platform
 * @returns {T | 'client-cpp'}
 */
export function getCnSearchRoutePlatform(path, platform) {
  return platform === 'cpp' &&
    /^\/realtime-media\/rtm(?:\/|$)/.test(toCnPublicSearchUrl(path))
    ? 'client-cpp'
    : platform;
}
