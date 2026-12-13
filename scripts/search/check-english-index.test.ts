import { describe, expect, it } from 'vitest';
import { auditEnglishIndex } from './check-english-index';

const source = [
  {
    objectID: 'page-1',
    section: 'Introduction',
    product: 'media',
    scope: undefined,
  },
];
const copy = { product: 'media', section: 'Introduction', objectID: 'page-1' };

function hosted(records: (typeof copy)[]) {
  return {
    count: async () => records.length,
    read: async (ids: string[]) =>
      ids.map((id) => records.find((r) => r.objectID === id) ?? null),
  };
}

describe('English index publication', () => {
  it('compares the wire representation regardless of property order', async () => {
    expect(await auditEnglishIndex(source, hosted([copy]))).toBe(1);
  });
  it('detects removed pages still searchable in the hosted index', async () => {
    await expect(
      auditEnglishIndex(
        source,
        hosted([copy, { ...copy, objectID: 'retired' }]),
      ),
    ).rejects.toThrow('2 objects, expected 1');
  });
  it('detects changed ranking fields, removed properties and missing IDs', async () => {
    await expect(
      auditEnglishIndex(
        source,
        hosted([{ ...copy, section: 'Retired', product: 'other' }]),
      ),
    ).rejects.toThrow(/section, product/);
    await expect(
      auditEnglishIndex(source, hosted([{ ...copy, objectID: 'retired' }])),
    ).rejects.toThrow('object missing');
  });
});
