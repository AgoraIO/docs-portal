import { describe, expect, it } from 'vitest';
import {
  buildAlgoliaContentDocsRecords,
  buildAlgoliaOpenApiRecord,
  classifySearchCategory,
  extractDocSearchContent,
  toPlainText,
} from './algolia-records.server';

describe('buildAlgoliaContentDocsRecords', () => {
  it('indexes only page-tree-visible docs with real breadcrumbs', async () => {
    const visibleUrl = '/en/realtime-media/voice/reference/pricing';
    const hiddenUrl = '/en/realtime-media/voice/reference/billing-policies';
    const records = buildAlgoliaContentDocsRecords(
      [
        {
          content: 'Voice pricing details.',
          title: 'Pricing',
          url: visibleUrl,
        },
        {
          content: 'Billing and account policies.',
          title: 'Policies',
          url: hiddenUrl,
        },
      ],
      new Map([
        [
          'en',
          new Map([
            [
              visibleUrl,
              ['RTC', 'Build Live Interaction', 'Voice Calling', 'Reference'],
            ],
          ]),
        ],
      ]),
    );

    expect(records.some((record) => record.url === hiddenUrl)).toBe(false);
    expect(
      records.find((record) => record.url === visibleUrl)?.breadcrumbs,
    ).toEqual(['RTC', 'Build Live Interaction', 'Voice Calling', 'Reference']);
  });

  it('adds the navigation-owned task only to the quickstart intro', () => {
    const guide = '/en/ai/get-started/quickstart';
    const integration = '/en/ai/models/dify';
    const content = 'Install the SDK.\n\n## Use the SDK\n\nRun the app.';
    const records = buildAlgoliaContentDocsRecords(
      [
        {
          title: 'First project',
          url: guide,
          description: 'Run a voice agent.',
          content,
        },
        {
          title: 'Dify',
          url: integration,
          description: 'Configure Dify.',
          content,
        },
      ],
      new Map([
        [
          'en',
          new Map([
            ['/en/ai', ['Voice Agent']],
            [guide, ['Voice Agent', 'Get started']],
            [integration, ['Voice Agent', 'Models']],
          ]),
        ],
      ]),
    );

    expect(records[0].description).toBe(
      'Run a voice agent. How do I integrate Agora Voice Agent into my app? Get started with this AI quickstart.',
    );
    expect(records[0].structured).toEqual(records[1].structured);
    expect(records[1].description).toBe('Configure Dify.');
  });

  it('keeps a guide without a summary in its original section records', () => {
    const url = '/en/realtime-media/new-product/run-example';
    const content = 'Create a project.\n\n## Connect\n\nJoin the session.';
    const [record] = buildAlgoliaContentDocsRecords(
      [{ url, title: 'SDK quickstart', content }],
      new Map([
        ['en', new Map([[url, ['Real-Time Communications', 'New Product']]])],
      ]),
    );
    expect(record.description).toBeUndefined();
    expect(record.structured.contents).toEqual([
      {
        content:
          'Create a project. How do I integrate Agora New Product into my app? Get started with this realtime media quickstart.',
        heading: undefined,
      },
      { content: 'Join the session.', heading: 'connect' },
    ]);
  });

  it('keeps a generated task separate from a heading-only guide', () => {
    const url = '/en/realtime-media/new-product/quickstart';
    const [record] = buildAlgoliaContentDocsRecords(
      [
        {
          url,
          title: 'Quickstart',
          content: '## Connect\n\nJoin the session.',
        },
      ],
      new Map([['en', new Map([[url, ['New Product']]])]]),
    );
    expect(record.structured.contents).toEqual([
      { content: 'Join the session.', heading: 'connect' },
      {
        content: expect.stringContaining('integrate Agora New Product'),
        heading: undefined,
      },
    ]);
  });

  it('indexes hidden FAQ leaf pages with stable fallback breadcrumbs', () => {
    const records = buildAlgoliaContentDocsRecords(
      [
        {
          content: 'Troubleshoot a black screen.',
          title: 'How can I fix black screen issues?',
          url: '/en/api-reference/faq/quality/video_blank',
        },
        {
          content: 'Troubleshoot Bluetooth devices on iOS.',
          title: "Why can't I answer calls through a Bluetooth device?",
          url: '/en/api-reference/faq/quality/ios_bluetooth',
        },
      ],
      new Map([['en', new Map()]]),
    );

    expect(records.map(({ url }) => url)).toEqual([
      '/en/api-reference/faq/quality/video_blank',
      '/en/api-reference/faq/quality/ios_bluetooth',
    ]);
    expect(records.map(({ breadcrumbs }) => breadcrumbs)).toEqual([
      ['Reference', 'FAQ', 'Quality'],
      ['Reference', 'FAQ', 'Quality'],
    ]);
  });

  it('does not index product overviews from the retired RTC folders', () => {
    const records = buildAlgoliaContentDocsRecords(
      [
        {
          content: 'Low-latency interactive streaming.',
          title: 'Interactive Live Streaming Overview',
          url: '/en/realtime-media/interactive-live-streaming/product-overview',
        },
        {
          content: 'One-to-many broadcast delivery.',
          title: 'Broadcast Streaming Overview',
          url: '/en/realtime-media/broadcast-streaming/product-overview',
        },
      ],
      new Map([['en', new Map()]]),
    );

    expect(records).toEqual([]);
  });

  it('does not use fallback breadcrumbs for arbitrary hidden pages', () => {
    const records = buildAlgoliaContentDocsRecords(
      [
        {
          content: 'This hidden page is not explicitly searchable.',
          title: 'Hidden draft',
          url: '/en/realtime-media/rtc/build/hidden-draft',
        },
      ],
      new Map([['en', new Map()]]),
    );

    expect(records).toEqual([]);
  });

  it('does not index undeclared private FAQ or product overview pages', () => {
    const records = buildAlgoliaContentDocsRecords(
      [
        {
          content: 'Internal support notes.',
          title: 'Private incident notes',
          url: '/en/api-reference/faq/quality/private_secret',
        },
        {
          content: 'Internal product planning.',
          title: 'Internal tools',
          url: '/en/realtime-media/internal-tools/product-overview',
        },
      ],
      new Map([['en', new Map()]]),
    );

    expect(records).toEqual([]);
  });
});

describe('buildAlgoliaOpenApiRecord', () => {
  it('uses canonical page-tree breadcrumbs for generated endpoints', () => {
    const breadcrumbs = [
      'Reference',
      'API reference',
      'All SDK versions',
      'Conversational AI',
    ];
    const record = buildAlgoliaOpenApiRecord({
      breadcrumbs,
      content: 'Start an agent.',
      laneId: 'conversational-ai',
      locale: 'en',
      method: 'post',
      operationId: 'start-agent',
      path: '/v2/projects/{appid}/join',
      tab: 'api-reference',
      title: 'Start an agent',
      url: '/en/api-reference/api-ref/conversational-ai/join',
    });

    expect(record.breadcrumbs).toEqual(breadcrumbs);
  });
});

describe('extractDocSearchContent', () => {
  it('indexes a Chinese accordion version with its original ID and content', () => {
    const result = extractDocSearchContent(
      [
        '<Accordions type="multiple" openFirst>',
        '<Accordion title="2.3.0 版" id="230-版" headingLevel={2} value="230-版">',
        '',
        '该版本修复网络切换问题。',
        '',
        '</Accordion>',
        '</Accordions>',
      ].join('\n'),
    );
    expect(result.headings).toContainEqual({
      content: '2.3.0 版',
      id: '230-版',
    });
    expect(result.contents).toContainEqual(
      expect.objectContaining({
        content: '该版本修复网络切换问题。',
        heading: '230-版',
      }),
    );
  });
  const markdown = [
    '## Get started',
    '',
    'Use **bold** text and a [signaling link](https://example.com/signaling) here.',
    '',
    'Call `startRecording()` to begin.',
    '',
    '```ts',
    'const client = createSttClient();',
    'client.joinChannel();',
    '```',
    '',
    ':::note',
    'Remember to release resources.',
    ':::',
    '',
    '| Method | Description |',
    '| ------ | ----------- |',
    '| joinChannel | Joins a channel |',
  ].join('\n');

  const { contents, headings } = extractDocSearchContent(markdown);
  const joined = contents.map((block) => block.content).join('\n');

  it('keeps ordinary MDX indexing unchanged when no version accordions exist', () => {
    const result = extractDocSearchContent(
      '## Compatibility\n\nRead <Slot name="example" /> for details.',
    );

    expect(result.contents).toContainEqual(
      expect.objectContaining({
        content: 'Read <Slot name="example" /> for details.',
      }),
    );
  });

  it('strips Markdown syntax, keeping readable text', () => {
    expect(joined).toContain('Use bold text');
    expect(joined).not.toMatch(/\*\*/); // no bold markers
    expect(joined).not.toMatch(/`/); // no inline-code backticks
    expect(joined).toContain('startRecording()'); // inline-code text kept
    expect(joined).toContain('signaling link'); // link text kept
    expect(joined).not.toContain('https://example.com'); // url dropped
    expect(joined).not.toMatch(/:::/); // directive markers gone
    expect(joined).toContain('Remember to release resources'); // directive body kept
  });

  it('flattens table markup to cell text', () => {
    expect(joined).not.toMatch(/\|/); // no table pipes
    expect(joined).not.toMatch(/----/); // no separator rows
    expect(joined).toContain('joinChannel');
    expect(joined).toContain('Joins a channel');
  });

  it('keeps code-block identifiers searchable, without fences', () => {
    expect(joined).toContain('createSttClient');
    expect(joined).toContain('startRecording');
    expect(joined).not.toMatch(/```/); // no fenced-code delimiters
  });

  it('extracts headings with slugged ids', () => {
    expect(headings).toContainEqual(
      expect.objectContaining({ content: 'Get started' }),
    );
  });

  it('groups blocks under a heading into one section record', () => {
    const doc = [
      '## Setup',
      '',
      'First paragraph about setup.',
      '',
      'Second paragraph about setup.',
      '',
      '## Usage',
      '',
      'Usage details here.',
    ].join('\n');

    const result = extractDocSearchContent(doc);

    // Both paragraphs under "Setup" collapse into a single section record
    // rather than one record per paragraph (which would bloat the index).
    const setupBlock = result.contents.find((block) =>
      block.content.includes('First paragraph about setup.'),
    );
    expect(setupBlock?.content).toContain('Second paragraph about setup.');
    // One record per heading section, not per paragraph.
    expect(result.contents).toHaveLength(2);
  });

  it('indexes an opted-in accordion version as a heading', () => {
    const result = extractDocSearchContent(
      [
        '<Accordions defaultValue="v463">',
        '<Accordion title="v4.6.3" id="v463" headingLevel={3}>',
        '',
        'This release fixes camera stability.',
        '</Accordion>',
        '</Accordions>',
      ].join('\n'),
    );

    expect(result.headings).toContainEqual({
      content: 'v4.6.3',
      id: 'v463',
    });
    expect(result.contents).toContainEqual(
      expect.objectContaining({
        content: expect.stringContaining(
          'This release fixes camera stability.',
        ),
        heading: 'v463',
      }),
    );
  });
});

describe('classifySearchCategory', () => {
  it('flags glossary pages', () => {
    expect(
      classifySearchCategory('/en/realtime-media/video/reference/glossary'),
    ).toBe('glossary');
    expect(classifySearchCategory('/en/introduction/glossary')).toBe(
      'glossary',
    );
  });

  it('flags legacy and deprecated pages', () => {
    expect(
      classifySearchCategory(
        '/en/realtime-media/video/reference/pricing-legacy',
      ),
    ).toBe('deprecated');
    expect(
      classifySearchCategory(
        '/en/api-reference/whiteboard/file-conversion-deprecated',
      ),
    ).toBe('deprecated');
  });

  it('treats features and normal reference as default', () => {
    expect(
      classifySearchCategory('/en/realtime-media/video/build/simulcasting'),
    ).toBe('default');
    // Normal reference (pricing, error-codes) stays default — not demoted.
    expect(classifySearchCategory('/en/solutions/iot/reference/pricing')).toBe(
      'default',
    );
  });
});

describe('toPlainText', () => {
  it('unwraps Markdown links and inline code (OpenAPI descriptions)', () => {
    // Shape seen in OpenAPI field descriptions: a link wrapping inline code.
    expect(
      toPlainText('Inherits the [`interruption`](#properties) field.'),
    ).toBe('Inherits the interruption field.');
    expect(toPlainText('See ![diagram](https://x.com/d.png) above.')).toBe(
      'See diagram above.',
    );
  });

  it('strips emphasis but leaves literal underscores in identifiers', () => {
    expect(toPlainText('Set **filler_words.enable** to `true`.')).toBe(
      'Set filler_words.enable to true.',
    );
  });
});

it('indexes visible English card labels without indexing their links or fenced examples', () => {
  const source = [
    '## Use cases',
    '<Cards>',
    '  <Card title="Interactive Live Streaming" href="/internal-slug" description="Stream to audiences." />',
    '</Cards>',
    '```mdx',
    '<Card title="Example only" />',
    '```',
  ].join('\n');
  const contents = extractDocSearchContent(source).contents;
  expect(
    contents.some(({ content }) =>
      content.includes('Interactive Live Streaming'),
    ),
  ).toBe(true);
  expect(
    contents.some(({ content }) => content.includes('/internal-slug')),
  ).toBe(false);
});

describe('quickstart task metadata boundaries', () => {
  it('keeps Chinese quickstarts outside the English Algolia index', () => {
    const url = '/zh-CN/realtime-media/rtc/quickstart';
    const records = buildAlgoliaContentDocsRecords(
      [
        {
          url,
          title: 'Quickstart',
          description: '中文快速开始。',
          content: '原始正文。',
        },
      ],
      new Map([['zh-CN', new Map([[url, ['实时音视频', '开始使用']]])]]),
    );
    expect(records).toEqual([]);
  });

  it('uses the owning navigation page instead of a nested section name', () => {
    const url = '/en/ai/studio/get-started/quickstart';
    const [record] = buildAlgoliaContentDocsRecords(
      [
        {
          url,
          title: 'Quickstart',
          description: 'Create an agent.',
          content: 'Run it.',
        },
      ],
      new Map([
        [
          'en',
          new Map([
            ['/en/ai', ['Voice Agent']],
            ['/en/ai/studio', ['Voice Agent', 'Agent Studio']],
            [url, ['Voice Agent', 'Agent Studio', 'Get started']],
          ]),
        ],
      ]),
    );
    expect(record.description).toContain('integrate Agora Agent Studio');
    expect(record.description).not.toContain('integrate Agora Get started');
  });
});
