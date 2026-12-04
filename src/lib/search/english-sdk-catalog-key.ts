// Publication and lookup must assign a spelling to the same immutable chunk.
export const SDK_CATALOG_BUCKETS = 32;
export function sdkCatalogKey(name: string) {
  return name.normalize('NFKC').replace(/\s+/gu, '').toLowerCase();
}

export function sdkCatalogHash(key: string) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++)
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return hash >>> 0;
}

export type CatalogMemberKind =
  | 'class'
  | 'enum'
  | 'method'
  | 'field'
  | 'enum-value';
export type CatalogMember = [
  kind: CatalogMemberKind,
  name: string,
  fragment: string,
  windows?: boolean,
];
export type CatalogPage = {
  path: string;
  title: string;
  aliases?: string[];
  members: CatalogMember[];
};
