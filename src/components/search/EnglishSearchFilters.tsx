import { useMemo } from 'react';
import {
  type FilterGroup,
  SearchFilterDropdown,
} from '@/components/docs-shell/SearchFilterDropdown';
import type { ProductScope } from '@/lib/docs-tree';
import enCommon from '@/lib/i18n/resources/en/common';
import { getPlatformLabel, type PlatformKey } from '@/lib/platforms/registry';

const platforms = [
  'web',
  'react-js',
  'android',
  'ios',
  'flutter',
  'react-native',
  'windows',
  'macos',
  'electron',
  'unity',
  'cpp',
] as const satisfies readonly PlatformKey[];
const platformGroups = [
  {
    options: platforms.map((value) => ({
      value,
      label: getPlatformLabel(value, 'en'),
    })),
  },
];

export function parseEnglishSearchPlatform(value: unknown) {
  if (value === 'javascript') return 'react-js';
  return platforms.find((platform) => platform === value);
}

export type EnglishSearchFiltersProps = {
  productScopes: ProductScope[];
  scopeId: string | null;
  platform: PlatformKey | null;
  onScopeChange: (value: string | null) => void;
  onPlatformChange: (value: string | null) => void;
};

export function EnglishSearchFilters({
  productScopes,
  scopeId,
  platform,
  onScopeChange,
  onPlatformChange,
}: EnglishSearchFiltersProps) {
  const products = useMemo(() => {
    const groups = new Map<string | undefined, FilterGroup>();
    for (const { id, label, description, group } of productScopes) {
      const entry = groups.get(group) ?? { label: group, options: [] };
      entry.options.push({ value: id, label, description });
      groups.set(group, entry);
    }
    return Array.from(groups.values());
  }, [productScopes]);
  const labels = enCommon.docs;
  return (
    <>
      {products.length > 0 && (
        <SearchFilterDropdown
          allLabel={labels.searchAllProducts}
          emptyLabel={labels.searchFilterNoResults}
          groups={products}
          onChange={onScopeChange}
          searchPlaceholder={labels.searchFilterProducts}
          value={scopeId}
        />
      )}
      <SearchFilterDropdown
        allLabel={labels.searchAllPlatforms}
        emptyLabel={labels.searchFilterNoResults}
        groups={platformGroups}
        onChange={onPlatformChange}
        searchPlaceholder={labels.searchFilterPlatforms}
        value={platform}
      />
    </>
  );
}
