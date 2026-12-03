import type { ApiPartition } from './types';

/** A server hint derived only from published, reviewed edges. */
export function reviewedApiSourcePages(
  partition: Pick<ApiPartition, 'members' | 'relations'>,
) {
  return [
    ...new Set(
      partition.relations.map(
        (relation) => partition.members[relation.source].url,
      ),
    ),
  ].sort();
}
