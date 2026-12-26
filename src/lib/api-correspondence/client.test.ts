import { describe, expect, it, vi } from 'vitest';
import {
  createApiPartitionLoader,
  parseApiPartition,
  resolveApiAlternatives,
} from './client';
import { correspondenceFixture } from './test-fixtures';

const response = (value: unknown, status = 200, type = 'application/json') =>
  new Response(typeof value === 'string' ? value : JSON.stringify(value), {
    status,
    headers: { 'content-type': type },
  });
describe('lazy revisioned correspondence data', () => {
  it('deduplicates requests and caches data without loading any target body', async () => {
    const f = correspondenceFixture(),
      fetcher = vi.fn().mockImplementation(async () => response(f.partition));
    const loader = createApiPartitionLoader(fetcher);
    await Promise.all([loader.load(f.context), loader.load(f.context)]);
    await loader.load(f.context);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe(f.context.partitionUrl);
  });
  it.each([
    [404, 'application/json', '{}'],
    [200, 'text/html', '<html>SPA fallback</html>'],
    [200, 'application/json', 'invalid'],
  ])(
    'reports asset failures, never an empty API result (%s)',
    async (status, type, body) => {
      const f = correspondenceFixture();
      const loader = createApiPartitionLoader(
        vi
          .fn()
          .mockResolvedValue(response(body, status as number, type as string)),
      );
      await expect(loader.load(f.context)).rejects.toMatchObject({
        kind: 'unavailable',
      });
    },
  );
  it('removes failures from the in-flight cache so a same-key retry works', async () => {
    const f = correspondenceFixture(),
      fetcher = vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(response(f.partition));
    const loader = createApiPartitionLoader(fetcher);
    await expect(loader.load(f.context)).rejects.toMatchObject({
      kind: 'unavailable',
    });
    await expect(loader.load(f.context)).resolves.toEqual(f.partition);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('bounds stalled requests and allows a fresh retry after timeout', async () => {
    const f = correspondenceFixture();
    const fetcher = vi
      .fn()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValueOnce(response(f.partition));
    const loader = createApiPartitionLoader(fetcher, 10);
    await expect(loader.load(f.context)).rejects.toMatchObject({
      kind: 'unavailable',
    });
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
    await expect(loader.load(f.context)).resolves.toEqual(f.partition);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('rejects a newer index used against an older open document, including changed page evidence', async () => {
    const f = correspondenceFixture(),
      loader = createApiPartitionLoader(
        vi.fn().mockImplementation(async () => response(f.partition)),
      );
    await expect(
      loader.load({ ...f.context, fingerprint: '0'.repeat(64) }),
    ).rejects.toMatchObject({ kind: 'incompatible' });
    await expect(
      loader.load({
        ...f.context,
        contentRevision: 'f'.repeat(64),
        partitionUrl: `/__static/api-correspondence/rtc-current.${'f'.repeat(64)}.json`,
      }),
    ).rejects.toMatchObject({ kind: 'incompatible' });
  });
  it('rejects incompatible schemas and malformed or out-of-corpus links', () => {
    const f = correspondenceFixture();
    expect(() =>
      parseApiPartition({ ...f.partition, schemaVersion: 2 }),
    ).toThrow();
    const changed = structuredClone(f.partition);
    Object.values(changed.members)[0].url = 'https://example.com';
    expect(() => parseApiPartition(changed)).toThrow();
  });
  it('returns unconfirmed when only unapproved candidate relationships exist', () => {
    const f = correspondenceFixture('pending');
    expect(
      resolveApiAlternatives(
        f.partition,
        f.context,
        f.context.members[0].anchor,
      ).exact,
    ).toEqual([]);
  });
  it('preserves verified member anchors and separates reviewed related results', () => {
    const f = correspondenceFixture();
    const result = resolveApiAlternatives(
      f.partition,
      f.context,
      f.context.members[0].anchor,
    );
    expect(result.exact[0].href).toBe(
      '/api-reference/rtc/android/network#api_engine_score',
    );
    f.partition.relations[0].relation = 'related';
    f.partition.relations[0].difference = 'Different overload; inspect options';
    const related = resolveApiAlternatives(
      f.partition,
      f.context,
      f.context.members[0].anchor,
    );
    expect(related.exact).toEqual([]);
    expect(related.related[0].difference).toContain('overload');
  });
});
