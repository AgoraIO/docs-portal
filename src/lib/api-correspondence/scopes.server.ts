import android from '../../../content/docs/zh-CN/api-reference/rtc/android/meta.json';
import cpp from '../../../content/docs/zh-CN/api-reference/rtc/cpp-all-platforms/meta.json';
import ios from '../../../content/docs/zh-CN/api-reference/rtc/ios/meta.json';
import { createCnSdkPublicationPolicy } from '../search/cn-sdk-publication';
import type { ApiScope, RtcApiScope } from './types';

const definitions = [
  { id: 'cpp-all-platforms', label: 'C++（全平台）', icon: 'cpp', meta: cpp },
  { id: 'android', label: 'Android', icon: 'android', meta: android },
  { id: 'ios', label: 'iOS', icon: 'ios', meta: ios },
] as const;

export const rtcApiScopes: ApiScope[] = definitions.map(
  ({ id, label, icon, meta }) => {
    const scope = meta.navScope;
    const current = scope.versions.find(
      (version) => version.id === scope.defaultVersion,
    );
    if (!current) throw new Error(`Missing declared current RTC scope: ${id}`);
    return {
      id,
      label,
      icon,
      version: current.label,
      overview: `/api-reference/rtc/${id}/rtc-api-overview`,
    };
  },
);
const publication = createCnSdkPublicationPolicy(
  definitions.map(({ id, meta }) => ({
    scopeUrl: `/zh-CN/api-reference/rtc/${id}`,
    navScope: meta.navScope,
  })),
);

/** This gates current versions only; callers must separately establish publication. */
export function resolveCurrentRtcApiScope(url: string, sourcePath?: string) {
  const definition = definitions.find(({ id }) =>
    url.startsWith(`/zh-CN/api-reference/rtc/${id}/`),
  );
  if (!definition) return undefined;
  const state = publication(url);
  if (!state.searchable || !state.version) return undefined;
  const current = definition.meta.navScope.versions.find(
    (v) => v.id === definition.meta.navScope.defaultVersion,
  );
  if (sourcePath && current) {
    const normalized = sourcePath.replaceAll('\\', '/');
    const prefix =
      `zh-CN/api-reference/rtc/${definition.id}/${current.path}/`.replace(
        '/./',
        '/',
      );
    if (!normalized.includes(prefix)) return undefined;
  }
  return { scope: definition.id as RtcApiScope, version: `v${state.version}` };
}

export function isCurrentRtcApiSource(filename: string) {
  const normalized = filename.replaceAll('\\', '/');
  return definitions.some(({ id, meta }) => {
    const current = meta.navScope.versions.find(
      (v) => v.id === meta.navScope.defaultVersion,
    );
    return (
      current &&
      normalized.includes(
        `zh-CN/api-reference/rtc/${id}/${current.path}/`.replace('/./', '/'),
      )
    );
  });
}
