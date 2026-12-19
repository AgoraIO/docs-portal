import { expect, it } from 'vitest';
import {
  createEnglishGuideLookup,
  namedPlatform,
} from '../../src/lib/search/english-guide-lookup';
import { publishedGuide } from './generate-english-guide-lookup';

it('uses the published platform section, keeping shared and unknown headings intact', () => {
  const page = publishedGuide(
    {
      _id: 'docs:/en/tools',
      url: '/en/tools',
      title: 'Tools',
      extra_data: {
        locale: 'en',
        objectType: 'docs',
        tab: 'tools',
        category: 'default',
        platform: ['web', 'ios'],
      },
      structured: {
        headings: [{ id: 'configure-1', content: 'Configure' }],
        contents: [
          { heading: 'configure-1', content: 'Turn it on.' },
          { heading: 'overview', content: 'Overview.' },
          { heading: 'legacy', content: 'Legacy notes.' },
        ],
      },
      sectionPlatforms: { 'configure-1': 'ios', legacy: 'android' },
    },
    new Map([['ios', '/en/tools/ios']]),
  );
  const guide = createEnglishGuideLookup([page]);
  expect(guide.terms().has('tool')).toBe(true);
  expect(guide.destination('/en/tools#configure-1')).toBe(
    '/en/tools/ios#configure-1',
  );
  expect(guide.destination('/en/tools#legacy')).toBe('/en/tools#legacy');
  expect(guide.destination('/en/tools#overview')).toBe('/en/tools#overview');
  expect(guide.destination('/en/tools#configure-2')).toBe(
    '/en/tools#configure-2',
  );
  expect(guide.destination('/en/tools/web#configure-1')).toBe(
    '/en/tools/web#configure-1',
  );
  expect(guide.exact('tools', undefined, 'android')).toEqual([]);
});
it('recognizes a compound platform name without choosing between different platforms', () => {
  expect(namedPlatform('Connect React Native')).toBe('react-native');
  expect(namedPlatform('Connect Android and iOS')).toBeUndefined();
});

it('opens a full guide title at the page even if an incidental heading is dynamic', () => {
  const guides = createEnglishGuideLookup([
    { url: '/en/browser', title: 'Browser', tab: 'guides', platform: ['web'] },
  ]);
  expect(guides.destination('/en/browser#tab', 'web', true)).toBe(
    '/en/browser',
  );
  expect(guides.destination('/en/browser#tab', 'web')).toBe('/en/browser#tab');
  expect(guides.destination('/en/other#tab', 'web', true)).toBe(
    '/en/other#tab',
  );
});
