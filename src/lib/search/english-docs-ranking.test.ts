import { expect, it } from 'vitest';
import { rankEnglishDocs } from './english-docs-ranking';
import { classifySearchIntent } from './search-intent';

function doc(title: string, section = '', snippet = '') {
  return { recordKind: 'guide', title, url: `/${title}`, section, snippet };
}

it('prefers the named product overview to endpoint guides for a product query', () => {
  const endpoint = doc('Start a cloud recording task');
  const overview = doc('Cloud Recording overview');
  expect(
    rankEnglishDocs(
      [endpoint, overview],
      classifySearchIntent('cloud recording'),
    ),
  ).toEqual([overview, endpoint]);
});

it('prefers an error code table with the exact number over a longer numeric prefix', () => {
  const release = doc('Release notes', 'Version 110');
  const other = doc('Error codes', 'Common error codes', '1100');
  const target = doc('SDK error codes', 'Common error codes', '110');
  expect(
    rankEnglishDocs(
      [release, other, target],
      classifySearchIntent('error code 110'),
    )[0],
  ).toEqual(target);
});

it('prefers a guide whose title covers the task, including singular and plural forms', () => {
  const release = doc('Release notes', 'Send a message');
  const guide = doc('Send and receive messages');
  expect(
    rankEnglishDocs([release, guide], classifySearchIntent('send a message')),
  ).toEqual([guide, release]);
});

it('ranks evidence in the heading over incidental mentions and keeps the section URL', () => {
  const mention = doc(
    'Release notes',
    '',
    'A setting controls secure transfers.',
  );
  const section = {
    ...doc('Migration', 'Secure transfers'),
    url: '/guide#secure',
  };
  expect(
    rankEnglishDocs(
      [mention, section],
      classifySearchIntent('secure transfer'),
    )[0],
  ).toBe(section);
});

it('rejects a partial question answered only by scattered words in the body', () => {
  const other = doc(
    'Export a subscription',
    '',
    'The dashboard includes archive and upload controls.',
  );
  const relevant = doc(
    'Export an archive',
    'Upload an archive',
    'Send the resulting file to your team.',
  );
  expect(
    rankEnglishDocs(
      [other, relevant],
      classifySearchIntent(
        'How can I export an archive and upload it for my team?',
      ),
      { fullText: true, partialPassages: true },
    ),
  ).toEqual([relevant]);
});

it('does not drop an unsupported subject when relaxing the query', () => {
  const guide = doc(
    'Export an archive',
    'Export to another device',
    'Export your archive to a new device.',
  );
  expect(
    rankEnglishDocs(
      [guide],
      classifySearchIntent('How can I export my archive to a windmill?'),
      { fullText: true, partialPassages: true },
    ),
  ).toEqual([]);
});

it('accepts complete page evidence outside the title for local full-text search', () => {
  const page = doc('Utilities', '', 'Export an archive to another device.');
  expect(
    rankEnglishDocs(
      [page],
      classifySearchIntent('How can I export an archive to another device?'),
      { fullText: true },
    ),
  ).toEqual([page]);
});
