import type { AppLocale } from '@/lib/i18n/i18n-config';

export const PLATFORM_PREFERENCE_STORAGE_KEY = 'docs-portal:platform:v1';

export const platformRegistry = {
  web: {
    label: {
      en: 'Web',
      'zh-CN': 'Web',
    },
    order: 10,
  },
  javascript: {
    label: {
      en: 'JavaScript',
      'zh-CN': 'JavaScript',
    },
    order: 15,
  },
  typescript: {
    label: {
      en: 'TypeScript',
      'zh-CN': 'TypeScript',
    },
    order: 16,
  },
  android: {
    label: {
      en: 'Android',
      'zh-CN': 'Android',
    },
    order: 20,
  },
  ios: {
    label: {
      en: 'iOS',
      'zh-CN': 'iOS',
    },
    order: 30,
  },
  'device-c': {
    label: {
      en: 'Device C',
      'zh-CN': '设备端 C',
    },
    order: 35,
  },
  flutter: {
    label: {
      en: 'Flutter',
      'zh-CN': 'Flutter',
    },
    order: 40,
  },
  'react-native': {
    label: {
      en: 'React Native',
      'zh-CN': 'React Native',
    },
    order: 50,
  },
  'react-js': {
    label: {
      en: 'React.js',
      'zh-CN': 'React.js',
    },
    order: 51,
  },
  windows: {
    label: {
      en: 'Windows',
      'zh-CN': 'Windows',
    },
    order: 60,
  },
  harmonyos: {
    label: {
      en: 'HarmonyOS',
      'zh-CN': 'HarmonyOS',
    },
    order: 62,
  },
  'mini-program': {
    label: {
      en: 'Mini Program',
      'zh-CN': '小程序',
    },
    order: 64,
  },
  cpp: {
    label: {
      en: 'C++',
      'zh-CN': 'C++',
    },
    order: 65,
  },
  'objective-c': {
    label: { en: 'Objective-C', 'zh-CN': 'Objective-C' },
    order: 66,
  },
  'mini-program-beta': {
    label: { en: 'Mini Program (Beta)', 'zh-CN': '小程序（Beta）' },
    order: 67,
  },
  'server-cpp': {
    label: { en: 'Server C++', 'zh-CN': '服务端 C++' },
    order: 68,
  },
  'server-java': {
    label: { en: 'Server Java', 'zh-CN': '服务端 Java' },
    order: 69,
  },
  'unreal-cpp': {
    label: { en: 'Unreal (C++)', 'zh-CN': 'Unreal C++' },
    order: 70,
  },
  'unreal-blueprint': {
    label: { en: 'Unreal (Blueprint)', 'zh-CN': 'Unreal (Blueprint)' },
    order: 71,
  },
  csharp: {
    label: {
      en: 'C#',
      'zh-CN': 'C#',
    },
    order: 66,
  },
  swift: {
    label: {
      en: 'Swift',
      'zh-CN': 'Swift',
    },
    order: 67,
  },
  c: {
    label: {
      en: 'C',
      'zh-CN': 'C',
    },
    order: 68,
  },
  java: {
    label: {
      en: 'Java',
      'zh-CN': 'Java',
    },
    order: 69,
  },
  macos: {
    label: {
      en: 'macOS',
      'zh-CN': 'macOS',
    },
    order: 70,
  },
  electron: {
    label: {
      en: 'Electron',
      'zh-CN': 'Electron',
    },
    order: 80,
  },
  'electron-uos': {
    label: {
      en: 'Electron for UOS',
      'zh-CN': 'Electron for 统信 OS',
    },
    order: 85,
  },
  unity: {
    label: {
      en: 'Unity',
      'zh-CN': 'Unity',
    },
    order: 90,
  },
  unreal: {
    label: {
      en: 'Unreal Engine',
      'zh-CN': 'Unreal C++',
    },
    order: 100,
  },
  blueprint: {
    label: {
      en: 'Unreal Blueprint',
      'zh-CN': 'Unreal Blueprint',
    },
    order: 110,
  },
  react: {
    label: {
      en: 'React',
      'zh-CN': 'React',
    },
    order: 115,
  },
  python: {
    label: {
      en: 'Python',
      'zh-CN': 'Python',
    },
    order: 120,
  },
  go: {
    label: {
      en: 'Go',
      'zh-CN': 'Go',
    },
    order: 122,
  },
  nodejs: {
    label: {
      en: 'Node.js',
      'zh-CN': 'Node.js',
    },
    order: 123,
  },
  'linux-cpp': {
    label: {
      en: 'Linux C++',
      'zh-CN': 'Linux C++',
    },
    order: 125,
  },
  'linux-c': {
    label: {
      en: 'Linux C',
      'zh-CN': 'Linux C',
    },
    order: 130,
  },
  'linux-java': {
    label: {
      en: 'Linux Java',
      'zh-CN': 'Linux Java',
    },
    order: 140,
  },
  restful: {
    label: {
      en: 'RESTful',
      'zh-CN': 'RESTful',
    },
    order: 150,
  },
  'restful-api': {
    label: {
      en: 'RESTful API',
      'zh-CN': 'RESTful API',
    },
    order: 151,
  },
} as const;

export type PlatformKey = keyof typeof platformRegistry;

const platformAliases = {
  cscrip: 'csharp',
  cscript: 'csharp',
} as const;

export type PlatformAlias = keyof typeof platformAliases;

export const PLATFORM_CANONICAL_PRIORITY: PlatformKey[] = [
  'web',
  'android',
  'ios',
  'javascript',
  'react-js',
  'flutter',
  'react-native',
];

export function normalizePlatformKey(value: string): string {
  return platformAliases[value as PlatformAlias] ?? value;
}

// English RTC guides previously published React.js under JavaScript.
export function normalizePlatformForPath(value: string, canonicalPath: string) {
  if (
    value === 'javascript' &&
    (canonicalPath.startsWith('/en/realtime-media/rtc/') ||
      canonicalPath === '/en/api-reference/api-ref/voice/api-sunset')
  ) {
    return 'react-js';
  }
  return normalizePlatformKey(value);
}

export function isKnownPlatform(value: string): value is PlatformKey {
  return normalizePlatformKey(value) in platformRegistry;
}

export function getPlatformLabel(
  platform: PlatformKey,
  locale: AppLocale,
): string {
  return platformRegistry[platform].label[locale];
}

export function getCanonicalPlatform(platforms: string[]): {
  platform: string;
  usedFallback: boolean;
} {
  const match = PLATFORM_CANONICAL_PRIORITY.find((platform) =>
    platforms.includes(platform),
  );

  if (match) {
    return {
      platform: match,
      usedFallback: false,
    };
  }

  const fallback = platforms[0];

  if (!fallback) {
    throw new Error('Cannot resolve canonical platform from an empty group.');
  }

  return {
    platform: fallback,
    usedFallback: true,
  };
}
