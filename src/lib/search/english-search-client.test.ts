import { expect, it } from 'vitest';
import { createEnglishSearchClient } from './english-search-client';

const pages = [
  {
    title: 'Release notes',
    content: 'Run an encrypted backup and restart the server.',
    url: '/notes',
  },
  {
    title: 'Encrypted backups',
    description: 'Back up a server',
    url: '/backups',
    product: 'storage',
    platform: ['linux'],
  },
  { title: 'Restore a snapshot', url: '/restore' },
  { title: 'Costs', url: '/costs' },
  { title: 'Coats', url: '/coats' },
];

function local(platform?: string) {
  return createEnglishSearchClient({
    config: null,
    locale: 'en',
    platform,
    loadPages: () => pages,
  });
}

it('prefers the task title and can correct different words within a query', async () => {
  for (const query of [
    'encrypted backup',
    'encryped backups',
    'encrypted bakcups',
    'snaphot',
  ]) {
    const hits = await local().search(query);
    expect(hits[0]?.url).toBe(query === 'snaphot' ? '/restore' : '/backups');
  }
  expect(await local('ios').search('bakcups')).toEqual([]);
});

it('abstains on incidental terms, ambiguous edits and invalid identifier lookalikes', async () => {
  for (const query of [
    'How do I restore a bicycle tire?',
    'cots',
    'getSnapshott()',
    'unknown planet',
  ]) {
    expect(await local().search(query)).toEqual([]);
  }
});

it('propagates transport errors', async () => {
  const client = createEnglishSearchClient({
    config: null,
    locale: 'en',
    loadPages: async () => {
      throw new Error('offline');
    },
  });
  await expect(client.search('backup')).rejects.toThrow('offline');
});

it('requires more than a single shared word for a multi-word subject', async () => {
  expect(await local().search('encrypted planets')).toEqual([]);
});

it('keeps the requested release and platform when several pages discuss the task', async () => {
  const client = createEnglishSearchClient({
    config: null,
    locale: 'en',
    platform: 'ios',
    loadPages: () => [
      {
        title: 'Widget v1.2.30',
        content: 'Widget updates',
        url: '/later',
        platform: ['ios'],
      },
      {
        title: 'Widget v1.2.3',
        content: 'Widget updates',
        url: '/other',
        platform: ['android'],
      },
      {
        title: 'Widget updates',
        content: 'Widget v1.2.3',
        url: '/matching',
        platform: ['ios'],
      },
    ],
  });
  expect((await client.search('widget v1.2.3')).map((hit) => hit.url)).toEqual([
    '/matching',
  ]);
});
