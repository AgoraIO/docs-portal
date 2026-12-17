import { readFileSync } from 'node:fs';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { describe, expect, it } from 'vitest';
import {
  getLLMText,
  getPagePlatformKeys,
  getPlatformLLMText,
  renderMarkdownExport,
  source,
} from './source.server';

const rtc = '/en/realtime-media/rtc';
function voiceQuickstart() {
  const page = source.getPage(
    ['realtime-media', 'rtc', 'voice-quickstart'],
    'en',
  );
  if (page?.type !== 'docs') throw new Error('Missing RTC voice quickstart');
  return page;
}

describe('English Markdown links', () => {
  it('keeps the intended guides in the default and every Voice Quickstart export', async () => {
    const page = voiceQuickstart();
    const platforms = await getPagePlatformKeys(page);
    expect(platforms).toHaveLength(13);
    for (const platform of [undefined, ...platforms]) {
      const body = platform
        ? await getPlatformLLMText(page, platform)
        : await getLLMText(page);
      const variant = platform ? `/${platform}` : '';
      const guide = (label: string, path: string, suffix = variant) => {
        expect(body, platform ?? 'default').toContain(
          `[${label}](${rtc}/${path}${suffix}.md)`,
        );
      };
      const auth = 'build/authenticate-users';
      const connection = 'build/manage-connection-and-quality';
      const noProxyTab = platform === 'python' || platform === 'javascript';
      guide(
        'Connect with Cloud Proxy',
        `${connection}/cloud-proxy`,
        noProxyTab ? '' : variant,
      );
      guide(
        'Secure authentication with tokens',
        `${auth}/authentication-workflow`,
        platform === 'python' ? '' : variant,
      );
      if (platform !== 'python') {
        guide('Error codes', 'reference/error-codes', '');
        if (platform !== 'blueprint')
          guide('token server', `${auth}/deploy-token-server`, '');
        if (platform !== 'javascript')
          guide(
            'Connection status management',
            `${connection}/connection-status-management`,
          );
      }
      if (platform === 'ios' || platform === 'macos')
        guide('release notes', 'reference/release-notes');
      if (platform === 'web')
        guide(
          'Using tree shaking',
          'build/optimize-and-operate/app-size-optimization',
        );
      if (platform === 'web' || platform === 'javascript')
        guide('supported browser', 'reference/supported-platforms');
      if (platform === 'flutter')
        guide('target platform', 'reference/supported-platforms');
    }
  }, 30_000);

  it('opens the Chat messaging quickstart from Translate messages on every platform', async () => {
    const chat = ['realtime-media', 'im'];
    const page = source.getPage(
      [
        ...chat,
        'build',
        'build-core-messaging',
        'messages',
        'translate-messages',
      ],
      'en',
    );
    const guide = source.getPage([...chat, 'get-started-sdk'], 'en');
    if (!page || !guide) throw new Error('Missing Chat pages');
    const platforms = await getPagePlatformKeys(page);
    expect(platforms).toHaveLength(7);
    for (const platform of [undefined, ...platforms]) {
      const [body, target] = await Promise.all(
        [page, guide].map((doc) =>
          platform ? getPlatformLLMText(doc, platform) : getLLMText(doc),
        ),
      );
      const variant = platform ? `/${platform}` : '';
      const path = `/en/realtime-media/im/get-started-sdk${variant}`;
      expect(body, platform ?? 'default').toContain(
        `[real-time chat functionalities](${path}.md)`,
      );
      expect(target).toContain(`(${path})`);
      expect(target).toContain(
        'peer-to-peer messaging into your app using the Chat SDK',
      );
    }
  }, 30_000);

  it('keeps the Google Play warning and Android size guide in both Chat exports', async () => {
    const page = source.getPage(
      ['realtime-media', 'im', 'get-started-sdk'],
      'en',
    );
    if (!page) throw new Error('Missing Chat SDK quickstart');
    for (const body of [
      await getLLMText(page),
      await getPlatformLLMText(page, 'android'),
    ]) {
      expect(body).toContain('no longer meets the requirements of Google Play');
      expect(body).toContain(
        '[Developer Program Policies](https://support.google.com/googleplay/android-developer/',
      );
      expect(body).toContain(
        '[Reduce your app size](https://developer.android.com/topic/performance/reduce-apk-size)',
      );
      expect(body).not.toContain('#dynamically-load-so-files');
    }
  });

  it('opens Chat sections in the source platform and uses standalone Markdown heading IDs', async () => {
    const root = 'realtime-media/im/build';
    const thread = 'build-groups-rooms-and-threads/threading/thread-messages';
    const display =
      'notifications-and-event-handling/offline-push/set-display-content';
    const messages = 'build-core-messaging/messages/send-receive-messages';
    const attributes = 'build-core-messaging/user-attributes';
    const page = (name: string) => {
      const doc = source.getPage(`${root}/${name}`.split('/'), 'en');
      if (!doc) throw new Error(name);
      return doc;
    };

    for (const [from, to, label, heading, platforms] of [
      [
        thread,
        messages,
        'Send Messages',
        'Send a message',
        ['flutter', 'react-native'],
      ],
      [
        thread,
        messages,
        'Receive Messages',
        'Receive the message',
        ['flutter', 'react-native'],
      ],
      [
        display,
        attributes,
        'Set user attributes',
        'Set user attributes',
        ['android', 'ios', 'flutter', 'react-native'],
      ],
    ] as const) {
      const raw = readFileSync(`content/docs/en/${root}/${from}.mdx`, 'utf8');
      const id = heading.toLowerCase().replaceAll(' ', '-');
      for (const [index, platform] of platforms.entries()) {
        const panel = raw
          .split(`<PlatformStructured platform="${platform}">`)[1]
          .split('</PlatformStructured>')[0];
        const fragment = index ? `${id}-${index}` : id;
        expect(panel).toContain(`/${platform}#${fragment})`);
        const href = `[${label}](/en/${root}/${to}/${platform}.md#${id})`;
        expect(await getPlatformLLMText(page(from), platform)).toContain(href);
        if (platform === 'android')
          expect(await getLLMText(page(from))).toContain(href);
        expect(await getPlatformLLMText(page(to), platform)).toContain(
          `### ${heading}\n`,
        );
      }
    }
  }, 30_000);

  it('links Marketplace music downloads to the dated release for each SDK', async () => {
    const page = source.getPage(
      ['realtime-media', 'marketplace', 'reference', 'downloads'],
      'en',
    );
    if (!page) throw new Error('Missing Marketplace downloads');
    const releases = readFileSync(
      'content/docs/en/realtime-media/rtc/reference/release-notes.mdx',
      'utf8',
    );
    const platforms = [
      'android',
      'ios',
      'macos',
      'windows',
      'electron',
      'react-native',
      'unity',
    ] as const;
    for (const platform of [undefined, ...platforms]) {
      const body = platform
        ? await getPlatformLLMText(page, platform)
        : await getLLMText(page);
      const sdk = platform ?? 'android';
      const href = body?.match(
        /copyrighted music extension .*?\[v4\.1\.0 release notes\]\(([^)]+)\)/,
      )?.[1];
      const [path, id] = href?.split('#') ?? [];
      expect(path, platform ?? 'default').toBe(
        `${rtc}/reference/release-notes/${sdk}`,
      );
      const section = releases
        .split(`<PlatformStructured platform="${sdk}">`)[1]
        ?.split('</PlatformStructured>')[0];
      const entry = section
        ?.split(`<Accordion title="v4.1.0" id="${id}"`)[1]
        ?.split('</Accordion>')[0];
      expect(entry, sdk).toMatch(
        /v4\.1\.0 was released on December (15|20), 2022/,
      );
      if (sdk === 'android')
        expect(entry).toContain('IAgoraMusicContentCenter');
      if (sdk === 'electron' || sdk === 'react-native')
        expect(entry).toContain('getMusicContentCenter');
    }

    expect(await getPlatformLLMText(page, 'flutter')).toContain(
      '[Flutter v6.1.0 changelog](https://pub.dev/packages/agora_rtc_engine/changelog#610-2022-12-20)',
    );
    expect(await getPlatformLLMText(page, 'web')).not.toContain(
      'v4.1.0 release notes',
    );
  }, 30_000);

  it('leaves Chinese source text untouched', async () => {
    const page = {
      ...voiceQuickstart(),
      url: '/zh-CN/realtime-media/rtc/voice-quickstart',
    };
    const raw = '<Card title="Notes" href="reference/release-notes.mdx" />';
    expect(await renderMarkdownExport(page, raw, 'ios')).toBe(raw);
  });

  it('keeps valid URLs, non-links and code intact and respects explicit platforms', async () => {
    const unchanged = [
      '[External](https://example.org/guide.mdx)',
      '[Protocol relative](//example.org/guide.mdx)',
      '[Anchor](#next)',
      '[Query](?platform=web#next)',
      '[Contact](mailto:test@example.org)',
      '[Asset](/en/files/sdk.zip?version=1#download)',
      '[Website](/en/introduction/account)',
      '[Published](/en/realtime-media/rtc/reference/release-notes.md)',
      '[Download](../file.zip)',
      '![Image](reference/error-codes.mdx)',
      '[Unknown](missing.mdx)',
      '`[Sample](reference/error-codes.mdx)`',
      '```md\n[Sample](reference/error-codes.mdx)\n```',
    ];
    const body = await renderMarkdownExport(
      voiceQuickstart(),
      [
        ...unchanged,
        '[Guide](reference/release-notes.mdx?platform=web&x=1#notes)',
        '[Codes][codes]',
        '[codes]: reference/error-codes.mdx "API codes"',
        '<Card title="Notes" href="reference/release-notes.mdx" />',
        '[Sibling](../rtm/quickstart)',
      ].join('\n\n'),
      'ios',
    );
    for (const line of unchanged) expect(body).toContain(line);
    const links: string[] = [];
    visit(unified().use(remarkParse).parse(body), 'link', (node) => {
      links.push(node.url);
    });
    expect(links).toContain(
      '/en/realtime-media/rtc/reference/release-notes/web.md?platform=web&x=1#notes',
    );
    expect(body).toContain(
      '[codes]: /en/realtime-media/rtc/reference/error-codes.md "API codes"',
    );
    expect(body).toContain(
      '[Notes](/en/realtime-media/rtc/reference/release-notes/ios.md)',
    );
    expect(body).toContain(
      '[Sibling](/en/realtime-media/rtm/quickstart/ios.md)',
    );
  }, 30_000);

  it('keeps working relative and redirected links and resolves links from index pages', async () => {
    const page = voiceQuickstart();
    const existing = [
      '[Website](reference/error-codes)',
      '[Guide](reference/error-codes.md#codes)',
      '[Legacy](/help/integration-issues/token_cohost)',
    ];
    expect(await renderMarkdownExport(page, existing.join('\n\n'))).toEqual(
      `${existing.join('\n\n')}\n`,
    );
    const index = source.getPage(['ai', 'device-kit'], 'en');
    if (!index) throw new Error('Missing Device Kit');
    expect(
      await renderMarkdownExport(index, '[Pricing](reference/pricing)'),
    ).toContain('(/en/ai/device-kit/reference/pricing.md)');
  });

  it('takes Unreal developers to the Blueprint voice guide', async () => {
    const page = voiceQuickstart();
    const unreal = await getPlatformLLMText(page, 'unreal');
    expect(unreal).toContain(
      '[Unreal (Blueprint) Quickstart](/en/realtime-media/rtc/voice-quickstart/blueprint.md)',
    );
    expect(await getPlatformLLMText(page, 'blueprint')).toContain(
      'My Blueprint',
    );
  }, 30_000);
});
