import {
  API_CORRESPONDENCE_SCHEMA,
  type ApiPageContext,
  type ApiPartition,
  apiInstanceId,
  isRtcApiScope,
  toPublicApiUrl,
} from './types';

export class ApiLookupError extends Error {
  constructor(
    public readonly kind: 'unavailable' | 'incompatible',
    message: string,
  ) {
    super(message);
    this.name = 'ApiLookupError';
  }
}
const digest = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const internalUrl = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\/zh-CN\/api-reference\/rtc\/(cpp-all-platforms|android|ios)\/[^?#]+$/.test(
    value,
  ) &&
  !value.split('/').some((part) => part === '..' || part === '.');
const string = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;
const fail = () => {
  throw new ApiLookupError('unavailable', 'Invalid API correspondence asset');
};

export function parseApiPartition(value: unknown): ApiPartition {
  if (object(value) && value.schemaVersion !== API_CORRESPONDENCE_SCHEMA)
    throw new ApiLookupError(
      'incompatible',
      'Correspondence schema is incompatible',
    );
  if (
    !object(value) ||
    value.schemaVersion !== API_CORRESPONDENCE_SCHEMA ||
    !digest(value.contentRevision) ||
    !Array.isArray(value.scopes) ||
    !object(value.pages) ||
    !object(value.members) ||
    !Array.isArray(value.relations)
  )
    return fail();
  for (const scope of value.scopes) {
    if (
      !object(scope) ||
      !isRtcApiScope(scope.id) ||
      !string(scope.label) ||
      !string(scope.icon) ||
      !string(scope.version) ||
      typeof scope.overview !== 'string' ||
      !internalUrl(`/zh-CN${scope.overview}`)
    )
      return fail();
  }
  if (
    new Set(value.scopes.map((scope) => scope.id)).size !== value.scopes.length
  )
    return fail();
  for (const [url, page] of Object.entries(value.pages)) {
    if (
      !internalUrl(url) ||
      !object(page) ||
      !isRtcApiScope(page.scope) ||
      !string(page.version) ||
      !digest(page.fingerprint) ||
      !value.scopes.some(
        (scope) => scope.id === page.scope && scope.version === page.version,
      )
    )
      return fail();
  }
  for (const [id, member] of Object.entries(value.members)) {
    if (
      !object(member) ||
      member.id !== id ||
      !isRtcApiScope(member.scope) ||
      !string(member.version) ||
      !internalUrl(member.url) ||
      !string(member.anchor) ||
      /[\s#/?]/.test(member.anchor) ||
      !string(member.name) ||
      !['method', 'callback'].includes(String(member.kind)) ||
      id !== apiInstanceId(member.url, member.anchor)
    )
      return fail();
    const page = value.pages[member.url];
    if (
      !object(page) ||
      page.scope !== member.scope ||
      page.version !== member.version
    )
      return fail();
  }
  const edges = new Set<string>();
  for (const relation of value.relations) {
    if (
      !object(relation) ||
      relation.state !== 'reviewed' ||
      !string(relation.source) ||
      !string(relation.target) ||
      !['exact', 'related'].includes(String(relation.relation)) ||
      !string(relation.reviewId) ||
      typeof relation.difference !== 'string'
    )
      return fail();
    const source = value.members[relation.source];
    const target = value.members[relation.target];
    if (
      !object(source) ||
      !object(target) ||
      source.scope === target.scope ||
      (relation.relation === 'related' && !relation.difference)
    )
      return fail();
    const edge = `${relation.source}\n${relation.target}`;
    if (edges.has(edge)) return fail();
    edges.add(edge);
  }
  return value as unknown as ApiPartition;
}
export function assertApiCompatibility(
  partition: ApiPartition,
  context: ApiPageContext,
) {
  const page = partition.pages[context.url];
  if (
    context.schemaVersion !== API_CORRESPONDENCE_SCHEMA ||
    partition.contentRevision !== context.contentRevision ||
    !page ||
    page.fingerprint !== context.fingerprint ||
    page.scope !== context.scope ||
    page.version !== context.version
  ) {
    throw new ApiLookupError(
      'incompatible',
      'Page and API correspondence revisions do not match',
    );
  }
}

/** Cached asset data is independent of a particular panel's open/request state. */
export function createApiPartitionLoader(
  fetcher: typeof fetch = (...args) => fetch(...args),
  timeoutMs = 8000,
) {
  const cache = new Map<string, Promise<ApiPartition>>();
  function clear(context: ApiPageContext) {
    cache.delete(context.partitionUrl);
  }
  async function load(context: ApiPageContext) {
    const expected = `/__static/api-correspondence/rtc-current.${context.contentRevision}.json`;
    if (!digest(context.contentRevision) || context.partitionUrl !== expected)
      throw new ApiLookupError(
        'incompatible',
        'Invalid correspondence revision address',
      );
    let promise = cache.get(context.partitionUrl);
    if (!promise) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const request = (async () => {
        let response: Response;
        try {
          response = await fetcher(context.partitionUrl, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
        } catch {
          throw new ApiLookupError(
            'unavailable',
            'Correspondence request failed',
          );
        }
        if (
          !response.ok ||
          !response.headers
            .get('content-type')
            ?.toLowerCase()
            .includes('application/json')
        )
          throw new ApiLookupError(
            'unavailable',
            'Correspondence asset unavailable',
          );
        try {
          return parseApiPartition(await response.json());
        } catch (error) {
          if (error instanceof ApiLookupError) throw error;
          throw new ApiLookupError(
            'unavailable',
            'Correspondence asset is not valid JSON',
          );
        }
      })();
      const current = Promise.race([
        request,
        new Promise<ApiPartition>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(
              new ApiLookupError(
                'unavailable',
                'Correspondence request timed out',
              ),
            );
          }, timeoutMs);
        }),
      ]).finally(() => clearTimeout(timer));
      promise = current;
      cache.set(context.partitionUrl, current);
      current.catch(() => {
        if (cache.get(context.partitionUrl) === current)
          cache.delete(context.partitionUrl);
      });
    }
    const partition = await promise;
    assertApiCompatibility(partition, context);
    return partition;
  }
  return { load, clear };
}
export const apiPartitionLoader = createApiPartitionLoader();

export function resolveApiAlternatives(
  partition: ApiPartition,
  context: ApiPageContext,
  anchor: string,
) {
  assertApiCompatibility(partition, context);
  const member = context.members.find((member) => member.anchor === anchor);
  if (!member)
    throw new ApiLookupError(
      'incompatible',
      'Member is not part of the source page',
    );
  const source = apiInstanceId(context.url, anchor);
  const scopeOrder = new Map(
    partition.scopes.map((scope, index) => [scope.id, index]),
  );
  const targets = partition.relations
    .filter((relation) => relation.source === source)
    .map((relation) => ({
      ...relation,
      member: partition.members[relation.target],
      href: `${toPublicApiUrl(partition.members[relation.target].url)}#${encodeURIComponent(partition.members[relation.target].anchor)}`,
    }))
    .sort(
      (a, b) =>
        (scopeOrder.get(a.member.scope) ?? 0) -
          (scopeOrder.get(b.member.scope) ?? 0) ||
        a.member.name.localeCompare(b.member.name),
    );
  return {
    source: member,
    exact: targets.filter((target) => target.relation === 'exact'),
    related: targets.filter((target) => target.relation === 'related'),
    scopes: partition.scopes,
    unconfirmed: partition.scopes.filter(
      (scope) =>
        scope.id !== context.scope &&
        !targets.some((target) => target.member.scope === scope.id),
    ),
  };
}
