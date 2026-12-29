import { expect, it } from 'vitest';
import { createDocsRouteSeoHead, createStaticSeoManifest } from './static-seo';

it('keeps the short title and uses the product in both initial and navigated metadata', () => {
  const url = '/en/realtime-media/cloud-recording/reference/pricing';
  const data = { title: 'Pricing', seo: { product: 'Cloud Recording' } };
  const [page] = createStaticSeoManifest({ pages: [{ ...data, url }] });
  const title = 'Cloud Recording pricing | Agora Docs';
  expect(page.title).toBe(title);
  const head = createDocsRouteSeoHead({ ...data, activePath: url });
  expect(head.meta).toContainEqual({ title });
  expect(head.meta).toContainEqual({ property: 'og:title', content: title });
  expect(data.title).toBe('Pricing');
});

it.each([
  [
    'Deepgram ASR',
    { edition: 'Conversational AI Platform' },
    'Deepgram ASR for Conversational AI Platform',
  ],
  [
    'Deepgram ASR',
    { edition: 'Voice Agent API (v2 Engine)' },
    'Deepgram ASR for Voice Agent API (v2 Engine)',
  ],
  ['Release notes', { product: 'RTC' }, 'RTC release notes'],
  [
    'Pricing',
    { product: 'RTC', override: 'Calls | Agora Docs | Agora Docs' },
    'Calls',
  ],
  ['Pricing', { product: 'RTC', override: '  ' }, 'RTC pricing'],
  ['RTC pricing', { product: 'RTC' }, 'RTC pricing'],
  [
    'Voice Agent API (v2 Engine)',
    { edition: 'Voice Agent API (v2 Engine)' },
    'Voice Agent API (v2 Engine)',
  ],
  ['Pricing', { override: 'Agora Docs | Costs' }, 'Costs'],
  [
    'Query the task status',
    {
      product: 'Speech-to-Text',
      apiVersion: 'v5.x (Deprecated)',
      repeated: true,
    },
    'Speech-to-Text v5.x (Deprecated) | Query the task status',
  ],
  ['Custom task', {}, 'Custom task'],
])('resolves %s with %j', (title, seo, expected) => {
  const [page] = createStaticSeoManifest({
    pages: [{ title, seo, url: '/en/example' }],
  });
  expect(page.title).toBe(`${expected} | Agora Docs`);
});

it('uses the explicit platform on static and client routes without changing canonical', () => {
  const activePath = '/en/realtime-media/rtc/quickstart';
  const data = { title: 'Quickstart', seo: { product: 'RTC' } };
  const [page] = createStaticSeoManifest({
    pages: [
      {
        ...data,
        url: `${activePath}/android`,
        canonicalPath: activePath,
        platform: 'android',
      },
    ],
  });
  const head = createDocsRouteSeoHead({
    ...data,
    activePath,
    body: { kind: 'mdx', platformTabs: { initialPlatform: 'android' } },
  });
  expect(page.title).toBe('Android | RTC Quickstart | Agora Docs');
  expect(head.meta).toContainEqual({ title: page.title });
  expect(head.links).toContainEqual({
    rel: 'canonical',
    href: page.canonicalUrl,
  });
});

it('ignores English metadata on Chinese routes', () => {
  const [page] = createStaticSeoManifest({
    pages: [
      {
        title: '计费',
        seo: { override: 'Pricing' },
        url: '/zh-CN/rtc/pricing',
      },
    ],
  });
  expect(page.title).toBe('计费 | 声网文档中心');
});

it.each([
  ['Platform release notes', 'Conversational AI Platform release notes'],
  [
    'Memory for multiple turns',
    'Memory for multiple turns | Conversational AI Platform',
  ],
])('avoids redundant qualifiers in %s', (title, expected) => {
  const [page] = createStaticSeoManifest({
    pages: [
      {
        title,
        seo: { edition: 'Conversational AI Platform' },
        url: '/en/ai/example',
      },
    ],
  });
  expect(page.title).toBe(`${expected} | Agora Docs`);
});

it.each([
  ['How do I publish?', 'How do I publish? | iOS'],
  ['Start a call on iOS', 'Start a call on iOS'],
])('keeps platform labels readable for %s', (title, expected) => {
  const [page] = createStaticSeoManifest({
    pages: [
      {
        title,
        platform: 'ios',
        url: '/en/api-reference/faq/integration/mirror_mode/ios',
      },
    ],
  });
  expect(page.title).toBe(`${expected} | Agora Docs`);
});

it('qualifies repeated task names without replacing the original subject', () => {
  const seo = { product: 'Cloud Recording', repeated: true };
  for (const [title, expected] of [
    ['Glossary', 'Glossary | Cloud Recording'],
    ['Overview', 'Overview | Cloud Recording'],
    ['Cloud Recording SDK', 'Cloud Recording SDK'],
  ]) {
    const [page] = createStaticSeoManifest({
      pages: [{ title, seo, url: '/en/example' }],
    });
    expect(page.title).toBe(`${expected} | Agora Docs`);
  }
});

it.each([
  ['web', 'Build a video app | Agora Docs', 'Web | Build a video app'],
  ['android', 'Build a video app | Agora Docs', 'Android | Build a video app'],
  ['ios', 'Call on iOS', 'Call on iOS'],
  ['web', 'Configure Webhooks', 'Web | Configure Webhooks'],
  ['react-native', 'React Native SDK', 'React Native SDK'],
  ['web', '  ', 'Web | RTC Quickstart'],
] as const)(
  'keeps the explicit platform %s with override %s',
  (platform, override, expected) => {
    const activePath = '/en/realtime-media/rtc/get-started-sdk';
    const data = { title: 'Quickstart', seo: { product: 'RTC', override } };
    const [page] = createStaticSeoManifest({
      pages: [
        {
          ...data,
          platform,
          url: `${activePath}/${platform}`,
          canonicalPath: activePath,
        },
      ],
    });
    const head = createDocsRouteSeoHead({
      ...data,
      activePath,
      body: { kind: 'mdx', platformTabs: { initialPlatform: platform } },
    });
    expect(page.title).toBe(`${expected} | Agora Docs`);
    expect(head.meta).toContainEqual({ title: page.title });
    expect(head.meta).toContainEqual({
      name: 'twitter:title',
      content: page.title,
    });
    expect(head.meta).toContainEqual({
      property: 'og:title',
      content: page.title,
    });
  },
);

it('prefixes a historical version even for a unique API task without repeating its product', () => {
  const [page] = createStaticSeoManifest({
    pages: [
      {
        title: 'Use Speech-to-Text',
        seo: { product: 'Speech-to-Text', apiVersion: 'v6.x (Deprecated)' },
        url: '/en/api-reference/api-ref/stt/task',
      },
    ],
  });
  expect(page.title).toBe(
    'v6.x (Deprecated) | Use Speech-to-Text | Agora Docs',
  );
});
