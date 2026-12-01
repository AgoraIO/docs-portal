// These legacy aggregate pages default to Android, but the audited anchors
// belong to other SDK pages. Keep this compatibility list tied to real anchors.
export const LEGACY_API_HASH_TARGETS: Record<string, Record<string, string>> = {
  'whiteboard/fastboard/fastboard-api': Object.fromEntries([
    ...[
      'roomconfig',
      'region',
      'themeasset',
      'whiteboardassets',
      'controlbarassets',
      'panelitemassets',
    ].map((hash) => [hash, 'whiteboard/fastboard/ios']),
    ...[
      'fastboardoptions',
      'ui',
      'fastboardreplayoptions',
      'replayui',
      'insertdocs1',
      'createfastboard',
      'docseventoptions',
      'createui',
      'mountprops',
      'camera',
      'rectangle',
      'shape',
      'color',
      'docstatic',
      'docdynamic',
      'appintoolbar',
      'fastboarduiconfig',
      'toolbarconfig',
      'uiconfig',
      'fastboardprops',
    ].map((hash) => [hash, 'whiteboard/fastboard/web']),
  ]),
  'rtm/toc-configuration/configuration': {
    tokenevent: 'rtm/harmonyos/configuration',
    agorartmmessageevent: 'rtm/ios/configuration',
    agorartmpresenceevent: 'rtm/ios/configuration',
    agorartmtopicevent: 'rtm/ios/configuration',
    agorartmstorageevent: 'rtm/ios/configuration',
    agorartmlockevent: 'rtm/ios/configuration',
    agorartmlinkstateevent: 'rtm/ios/configuration',
  },
  'rtm/toc-storage/storage': {
    metadataitem: 'rtm/flutter/storage',
    agorartmmetadata: 'rtm/ios/storage',
  },
};

export function resolveLegacyApiHashRedirect(
  locale: string,
  tab: string,
  slugSegments: string[],
  hash: string,
) {
  if (locale === 'en' && tab === 'api-reference') {
    const aliases: Record<string, Record<string, string>> = {
      'api-ref/im/limitations': {
        'call-limit-of-server-sides': 'restful-api-call-limit-of-server-side',
      },
      'api-ref/im/chat-group-management/manage-group-mutelist': {
        'muting-all-chat-group-members': 'muting-all-group-members',
      },
      'api-ref/im/user-system-registration': { unban: 'unbanning-a-user' },
      'api-ref/conversational-ai/think': {
        'request-body-properties-on-listening-action':
          'request-body-on-listening-action',
        'request-body-properties-on-thinking-action':
          'request-body-on-thinking-action',
        'request-body-properties-on-speaking-action':
          'request-body-on-speaking-action',
        'on-listening-action': 'request-body-on-listening-action',
      },
      'api-ref/conversational-ai/join': {
        preset: 'request-body-preset',
        'request-body-properties-turn-detection-config-end-of-speech--mode-config-pause-state-enabled':
          'request-body-properties-turn-detection-config-end-of-speech-mode-config-pause-state-enabled',
      },
      'api-ref/conversational-ai/turns': {
        'query-parameters': 'parameters-query',
        response: 'response-body',
      },
    };
    const path = slugSegments.join('/');
    const fragment = hash.replace(/^#/, '');
    const table = Object.hasOwn(aliases, path) ? aliases[path] : undefined;
    const target =
      table && Object.hasOwn(table, fragment) ? table[fragment] : undefined;
    if (target) return `/en/api-reference/${path}#${target}`;
  }
  if (
    locale === 'en' &&
    tab === 'api-reference' &&
    slugSegments.join('/') === 'api-ref/cloud-recording'
  ) {
    const fragment = hash.replace(/^#/, '').toLowerCase();
    const operations: Record<string, string> = {
      acquire: 'acquire',
      start: 'start',
      query: 'query',
      stop: 'stop',
      update: 'update',
      updatelayout: 'update-layout',
    };
    if (Object.hasOwn(operations, fragment))
      // Clear the obsolete aggregate fragment while retaining origin/query state.
      return `/en/api-reference/api-ref/cloud-recording/${operations[fragment]}#`;
    const fields: Record<string, string> = {
      recordingconfig: 'client-request-recording-config',
      recordingfileconfig: 'client-request-recording-file-config',
      storageconfig: 'client-request-storage-config',
      snapshotconfig: 'client-request-snapshot-config',
      transcodingconfig: 'client-request-recording-config-transcoding-config',
    };
    if (Object.hasOwn(fields, fragment))
      return `/en/api-reference/api-ref/cloud-recording/start#request-body-${fields[fragment]}`;
  }
  if (locale !== 'zh-CN' || tab !== 'api-reference') return null;
  let fragment = hash.replace(/^#/, '');
  try {
    fragment = decodeURIComponent(fragment);
  } catch {
    return null;
  }
  const path = slugSegments.join('/');
  if (!Object.hasOwn(LEGACY_API_HASH_TARGETS, path)) return null;
  const targets = LEGACY_API_HASH_TARGETS[path];
  const target =
    targets && Object.hasOwn(targets, fragment) ? targets[fragment] : undefined;
  return target ? `/zh-CN/api-reference/${target}` : null;
}
