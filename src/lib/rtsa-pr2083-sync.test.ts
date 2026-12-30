import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd(), 'content/docs/zh-CN');
const api = 'api-reference/rtsa/c/(current)/';
const guides = 'realtime-media/rtsa/';
const retiredCallbacks = new Set([
  'on_local_user_registered',
  'on_remote_user_registered',
]);
const evidence = JSON.parse(
  readFileSync(
    resolve(
      process.cwd(),
      'docs/agents/reports/2026-10-20-hotfix-pr2083-evidence.json',
    ),
    'utf8',
  ),
) as {
  counts: Record<string, number>;
  sources: { path: string; hunks: string[]; hunkResults: string[] }[];
  memberHashes: {
    source: string;
    name: string;
    old: string | null;
    current: string;
  }[];
  renamedMethodHashes: { name: string; old: string; current: string }[];
  indexContracts: {
    source: string;
    target: string;
    entries: { symbol: string; hrefs: string[] }[];
  }[];
  parameterContracts: {
    source: string;
    target: string;
    name: string;
    parameters: string[];
  }[];
  protectedTargets: { path: string; sha256: string }[];
  sourceInlineLinkDeltas: {
    source: string;
    target: string;
    before: string;
    after: string;
  }[];
};

function read(path: string) {
  const absolute = resolve(root, path);
  expect(existsSync(absolute), path).toBe(true);
  return existsSync(absolute) ? readFileSync(absolute, 'utf8') : '';
}

// Fail loudly on renamed, absent, or duplicated section boundaries.
function section(body: string, start: string, end: string) {
  expect(body.split(start), start).toHaveLength(2);
  expect(body.split(end), end).toHaveLength(2);
  const a = body.indexOf(start);
  const b = body.indexOf(end);
  expect(b, `${start} precedes ${end}`).toBeGreaterThan(a);
  return body.slice(a, b);
}

function member(body: string, heading: string) {
  const start = `### ${heading}\n`;
  expect(body.split(start), heading).toHaveLength(2);
  const a = body.indexOf(start);
  const b = body.indexOf('\n### ', a + start.length);
  return body.slice(a, b < 0 ? undefined : b);
}

describe('RTSA #2083 frozen source delta', () => {
  it('uses Connection IDs in both leave examples and valid C bitrate boundaries', () => {
    const multi = read(`${guides}build/media-transmission/multi-channel.mdx`);
    for (const id of [1, 2, 3]) {
      expect(
        multi.match(new RegExp(`agora_rtc_leave_channel\\(conn${id}\\)`, 'g')),
      ).toHaveLength(2);
    }
    expect(multi).not.toContain('agora_rtc_leave_channel(cname');
    const bitrate = read(
      `${guides}build/media-transmission/bitrate-adaption.mdx`,
    );
    expect(bitrate).toContain('agora_rtc_set_bwe_param(CONNECTION_ID_ALL,');
    expect(bitrate).toContain(
      '__on_target_bitrate_changed(connection_id_t conn_id, uint32_t target_bps)',
    );
    expect(bitrate).toContain('curResolutionLevel = L2;');
    expect(bitrate).toContain(
      'highBitrateL2 < curTargetBitrate && curTargetBitrate <= highBitrateL3',
    );
    expect(bitrate).not.toMatch(/lowBitrateL\d\s*<\s*curTargetBitrate\s*</);
    expect(bitrate).not.toContain('curTargetBitRate');
  });

  it('keeps the binary RTM tutorial gated on successful asynchronous login', () => {
    const body = read(
      `${guides}build/media-and-signaling-transmission/implement-transmission.mdx`,
    );
    const rtm = section(body, '### 3. 传输信令', '### 4. 销毁 SDK 实例');
    for (const text of [
      'agora_rtm_login(',
      'agora_rtm_logout(',
      'on_rtm_send_data_result',
      'rtm_message_type_e msg_type, const char *custom_type',
      'RTM_EVENT_TYPE_LOGIN && err_code == ERR_RTM_OK',
      ':::caution',
      'if (!g_rtm_login_success_flag)',
      'const unsigned char buffer[] = {0x01, 0x02, 0x03};',
      'size_t msg_len = sizeof(buffer);',
      'uint32_t message_id = ++g_message_id;',
      'RTM_MESSAGE_TYPE_BINARY, NULL',
      'successfully\\n", message_id)',
      '%.*s',
      '%zu',
    ]) {
      expect(rtm, text).toContain(text);
    }
    expect(rtm).not.toMatch(/agora_rtc_(?:login_rtm|logout_rtm|send_rtm_data)/);
    expect(body).toContain('conn_id, uid, elapsed_ms);');
  });

  for (const product of ['smart-camera', 'smart-doorbell']) {
    it(`updates the ${product} shared consumer without changing its string payload`, () => {
      const body = read(`solutions/${product}/reference/advanced-feature.mdx`);
      const rtm = section(
        body,
        '### 2. 设备端和客户端登录 RTM 系统',
        '## 开发注意事项',
      );
      for (const text of [
        'agora_rtm_login(',
        'agora_rtm_send_data(',
        'rtm_message_type_e msg_type, const char *custom_type',
        'RTM_EVENT_TYPE_LOGIN && err_code == ERR_RTM_OK',
        'rtm_msg_state_e state',
        ':::caution',
        'if (!p_app->b_rtm_login_success_flag)',
        'static uint32_t message_id = 0;',
        'const char buffer[] = "device control";',
        'sizeof(buffer) - 1',
        '++message_id',
        'RTM_MESSAGE_TYPE_STRING, NULL',
        '%.*s',
        '%zu',
      ]) {
        expect(rtm, text).toContain(text);
      }
      expect(rtm).not.toMatch(/agora_rtc_(?:login_rtm|send_rtm_data)/);
    });
  }

  it('retains all three benchmark tables, measurement scope, and expanded C portability', () => {
    const overview = read(`${guides}index.mdx`);
    expect(overview).not.toContain('400 KB');
    expect(overview).not.toContain('2 MB');
    for (const text of [
      'v1.10.1',
      '单核',
      '不等同于集成 SDK 后的包体积增量',
      '47866.99',
      '84980.64',
      '3138.40',
      '48955.91',
      '86503.97',
      '2012.00',
      '37.95',
      '3871 KB',
      '1097 KB',
      '1590 KB',
    ]) {
      expect(overview, text).toContain(text);
    }
    const platforms = read(`${guides}reference/supported-platforms.mdx`);
    for (const text of [
      'C99',
      'https://github.com/AgoraIO-Community/aosl',
      '裸机 MCU',
      'mips-linux-gnu',
      'riscv32-linux-gnu',
      'riscv32-linux-musl',
      'riscv64-linux-gnu',
      'riscv64-linux-musl',
      'FreeRTOS',
      'ThreadX',
      'RT-Thread',
      'NuttX',
    ]) {
      expect(platforms, text).toContain(text);
    }
  });

  it('publishes the six RTM methods, five error values, and a shared custom_type limit', () => {
    const body = read(`${api}agora-rtc-api-8h.mdx`);
    const send = member(body, 'agora_rtm_send_data()');
    expect(send).toContain('3 秒 180 次');
    expect(send).toContain('RTM_MESSAGE_TYPE_STRING');
    const publish = member(body, 'agora_rtm_publish()');
    const rtm = read(`${api}structagora-rtm-handler-t.mdx`);
    for (const body of [
      send,
      publish,
      member(rtm, 'on_rtm_data'),
      member(rtm, 'on_rtm_subscribe_data'),
    ]) {
      const customType = body.match(
        /<Parameter name="custom_type"[^>]*>([\s\S]*?)<\/Parameter>/,
      )?.[1];
      expect(customType).toContain('必须为字符串，最长 31 字节');
      expect(customType).toContain('末尾的空字符另占 1 字节');
      expect(customType).toContain('NULL');
    }
    expect(publish).toContain('31 KB');
    expect(publish).toContain('on_rtm_publish_result');
    for (const name of [
      'login',
      'logout',
      'subscribe',
      'unsubscribe',
      'publish',
      'send_data',
    ]) {
      expect(body).toContain(`### agora_rtm_${name}()`);
    }
    for (const code of [1007, 1008, 1009, 1010, 1011])
      expect(body).toContain(`${code}:`);
    expect(member(body, 'rtm_message_type_e')).toContain(
      'RTM_MESSAGE_TYPE_BINARY',
    );
    expect(member(body, 'rtm_message_type_e')).toContain(
      'RTM_MESSAGE_TYPE_STRING',
    );
  });

  it('links String UID registration errors from both indices and documents them in the guide', () => {
    const header = read(`${api}agora-rtc-api-8h.mdx`);
    const guide = read(`${guides}reference/error-codes.mdx`);
    for (const [code, name, meaning] of [
      ['124', 'ERR_INVALID_USER_ACCOUNT', '无效'],
      ['125', 'ERR_REGISTER_USER_ACCOUNT', '通用错误'],
    ]) {
      const anchor = header.match(
        new RegExp(`<a id="(\\w+)"></a>${name}\\n`),
      )?.[1];
      expect(anchor, name).toBeDefined();
      const row = header.split(`</a>${name}\n`)[1]?.split('</tr>')[0];
      expect(row).toContain(`${code}: 注册字符串用户 ID`);
      expect(row).toContain(meaning);
      expect(
        guide
          .split('\n')
          .find((line) => line.includes(`| \`${code}\` | \`${name}\` |`)),
      ).toContain(meaning);
      for (const index of ['globals-e', 'globals-eval']) {
        expect(
          read(`${api}${index}.mdx`)
            .split('\n')
            .find((line) => line.startsWith(`- ${name}:`)),
        ).toContain(`/agora-rtc-api-8h#${anchor})`);
      }
    }
  });

  it('routes retired registration callback links to the supported String UID callbacks', () => {
    const rtc = read(`${api}structagora-rtc-event-handler-t.mdx`);
    const intro = rtc.split('## 结构体成员变量说明')[0];
    for (const name of retiredCallbacks) {
      expect(rtc).not.toContain(name);
      expect(read(`${api}overview.mdx`)).not.toContain(name);
      expect(read(`${api}functions.mdx`)).not.toContain(name);
    }
    for (const name of [
      'on_user_joined_with_user_account',
      'on_user_offline_with_user_account',
      'on_user_info_updated',
    ]) {
      const id = intro.match(
        new RegExp(`\\[${name}\\]\\([^)]*#(\\w+)\\)`),
      )?.[1];
      expect(id, name).toBeDefined();
      expect(rtc).toContain(`<a id="${id}"></a>\n\n### ${name}\n`);
    }
  });

  it('binds every current/compatible member fragment to its real member heading', () => {
    const files: Record<string, string> = {
      'structagora__rtc__event__handler__t.html':
        'structagora-rtc-event-handler-t',
      'structagora__rtm__handler__t.html': 'structagora-rtm-handler-t',
      'structlog__config__t.html': 'structlog-config-t',
    };
    for (const hash of evidence.memberHashes) {
      const body = read(
        `${api}${files[hash.source.split('/').at(-1) ?? '']}.mdx`,
      );
      const heading = `### ${hash.name}\n`;
      const retired = retiredCallbacks.has(hash.name);
      expect(body.split(heading), hash.name).toHaveLength(retired ? 1 : 2);
      for (const id of [hash.current, hash.old].filter(
        (id): id is string => !!id,
      )) {
        const anchor = `<a id="${id}"></a>`;
        expect(body.split(anchor), id).toHaveLength(2);
        if (retired) {
          expect(
            body.split('使用字符串用户 ID 时，可通过以下回调')[0],
          ).toContain(anchor);
          continue;
        }
        const tail = body.slice(body.indexOf(anchor) + anchor.length);
        expect(
          tail.match(/^\s*(?:<a id="[^"]+"><\/a>\s*)*(### [^\n]+)/)?.[1],
        ).toBe(`### ${hash.name}`);
      }
    }
  });

  it('keeps RTM current indices and the complete member index linked to actual new contracts', () => {
    expect(read(`${api}classes.mdx`)).toContain('/structvideo-sei-t)');
    const overview = read(`${api}overview.mdx`);
    for (const name of [
      'agora_rtm_login',
      'agora_rtm_send_data',
      'agora_rtm_publish',
      'on_rtm_subscribe_result',
      'on_rtm_subscribe_data',
      'on_rtm_publish_result',
    ])
      expect(overview).toContain(name);
    for (const file of [
      'globals',
      'globals-a',
      'globals-c',
      'globals-e',
      'globals-l',
      'globals-r',
      'globals-s',
      'globals-u',
      'globals-v',
      'globals-w',
    ]) {
      const body = read(`${api}${file}.mdx`);
      expect(body).toContain('/globals-a#index_a)');
      expect(body).toContain('/globals#index__5F)');
      expect(body).not.toContain('globals__.html');
    }
    const functions = read(`${api}functions.mdx`);
    for (const name of [
      'on_rtm_subscribe_result',
      'on_rtm_subscribe_data',
      'on_rtm_publish_result',
      'sei_data',
      'video_sei_t',
    ])
      expect(functions).toContain(name);
  });

  it('covers every frozen source index entry and callback/method parameter, not just audit samples', () => {
    expect(evidence.counts).toEqual({
      all: 84,
      guide: 13,
      versionMeta: 1,
      shared: 1,
      internal: 6,
      html: 40,
      runtimeAsset: 23,
    });
    expect(evidence.sources).toHaveLength(84);
    for (const source of evidence.sources) {
      expect(source.hunkResults, source.path).toHaveLength(source.hunks.length);
      expect(source.hunkResults, source.path).not.toContain('pending');
    }
    for (const contract of evidence.indexContracts) {
      const body = readFileSync(
        resolve(process.cwd(), contract.target),
        'utf8',
      );
      for (const entry of contract.entries) {
        if (retiredCallbacks.has(entry.symbol)) {
          expect(body).not.toContain(entry.symbol);
          continue;
        }
        const symbol =
          entry.symbol === '__agora_api__' ? '`__agora_api__`' : entry.symbol;
        expect(body, `${contract.source}: ${entry.symbol}`).toContain(
          `- ${symbol}:`,
        );
        for (const href of entry.hrefs) {
          // The array declaration changed in 1.10.2. The old fragment remains
          // a working alias, while the index points to the new Doxygen ID.
          const currentHref = href.replace(
            'structuser-info-s#aba3ea144469ebcd9138727ef15c0590a',
            'structuser-info-s#ae8372c190bf721c607566bb7c9e7d63e',
          );
          expect(body, `${contract.source}: ${href}`).toContain(
            `](${currentHref})`,
          );
        }
      }
    }
    for (const contract of evidence.parameterContracts) {
      const body = readFileSync(
        resolve(process.cwd(), contract.target),
        'utf8',
      );
      const heading = contract.name.startsWith('agora_')
        ? `${contract.name}()`
        : contract.name;
      const selected = member(body, heading);
      const names = [...selected.matchAll(/<Parameter name="([^"]+)"/g)].map(
        (match) => match[1],
      );
      expect(names, `${contract.source}: ${contract.name}`).toEqual(
        contract.parameters,
      );
    }
  });

  it('keeps renamed method fragment aliases next to the corresponding current method', () => {
    const body = read(`${api}agora-rtc-api-8h.mdx`);
    for (const pair of evidence.renamedMethodHashes) {
      for (const id of [pair.old, pair.current]) {
        const anchor = `<a id="${id}"></a>`;
        expect(body.split(anchor), id).toHaveLength(2);
        expect(
          body
            .slice(body.indexOf(anchor) + anchor.length)
            .match(/^\s*(?:<a id="[^"]+"><\/a>\s*)*(### [^\n]+)/)?.[1],
        ).toBe(`### ${pair.name}()`);
      }
    }
    expect(read(`${guides}reference/release-notes.mdx`)).not.toContain(
      '/agora-rtc-api-8h#agora_err_code_e)',
    );
  });

  it('preserves the download and SEI pages outside the approved updates', () => {
    for (const file of evidence.protectedTargets) {
      const body = readFileSync(resolve(process.cwd(), file.path), 'utf8');
      // The aPaaS cleanup moved the mislabeled RTSA Linux package into an
      // explicit history section, and platform query links now use published
      // paths. RTSA Java retirement later removed its historical notice;
      // preserve the original migration evidence and freeze the active C page.
      let expectedHash = file.sha256;
      if (file.path.endsWith('/reference/downloads.mdx')) {
        expectedHash =
          '1d75be4cc0b8cdc01532bc4a35f05732f21df338c43b488980f9a4830f9c36b6';
      }
      if (file.path.endsWith('/structvideo-sei-t.mdx')) {
        // v1.10.2 added a payload limit and a link to the new macro.
        expectedHash =
          'ae11a3f6de3120c7a6a9ab50dfb004e43ef6ad46888d44e188bfb7d1f7a2c305';
      }
      expect(createHash('sha256').update(body).digest('hex'), file.path).toBe(
        expectedHash,
      );
    }
  });

  it('links each public RTSA method once from the overview to its own heading', () => {
    const header = read(`${api}agora-rtc-api-8h.mdx`);
    const overview = read(`${api}overview.mdx`);
    // Unescaped double underscores are rendered as emphasis, dropping part of the C identifier.
    const macro = String.raw`\_\_agora_api\_\_`;
    expect(header).toContain(`#define ${macro}`);
    expect(header.split(`[${macro}](`).length - 1).toBe(37);
    const methods = [...header.matchAll(/^### (agora_\w+)\(\)$/gm)].map(
      (match) => match[1],
    );
    const links = [
      ...overview.matchAll(
        /^\| \[(agora_\w+)\]\(\/zh-CN\/api-reference\/rtsa\/c\/agora-rtc-api-8h#(\w+)\) \| (.*) \|$/gm,
      ),
    ];
    expect(methods).toHaveLength(38);
    expect(links.map((link) => link[1]).sort()).toEqual(methods.sort());
    for (const [, name, id, description] of links) {
      const anchor = `<a id="${id}"></a>`;
      expect(header.split(anchor), name).toHaveLength(2);
      const next = header.slice(header.indexOf(anchor) + anchor.length);
      expect(
        next.match(/^\s*(?:<a id="[^"]+"><\/a>\s*)*### (\w+)\(\)/)?.[1],
      ).toBe(name);
      if (/^agora_rtc_license_(gen_credential|verify)$/.test(name)) {
        expect(description).toContain('自 v1.9.0 起已废弃');
      }
    }
  });

  it('documents conn_id in signature order and keeps RTM callback names inside the pointer declarator', () => {
    const header = read(`${api}agora-rtc-api-8h.mdx`);
    for (const [name, params] of Object.entries({
      agora_rtc_send_stream_message: ['conn_id', 'stream_id', 'data', 'length'],
      agora_rtc_set_params: ['conn_id', 'params'],
    })) {
      const body = member(header, `${name}()`);
      expect(
        [...body.matchAll(/<Parameter name="([^"]+)"/g)].map((m) => m[1]),
      ).toEqual(params);
    }
    const rtm = read(`${api}structagora-rtm-handler-t.mdx`);
    const callbacks = [...rtm.matchAll(/^### (on_rtm_\w+)$/gm)];
    expect(callbacks).toHaveLength(6);
    for (const [, name] of callbacks) {
      expect(member(rtm, name)).toMatch(
        new RegExp(
          `<ApiSignature>\\s*void\\s*\\(\\s*\\*\\s*${name}\\s*\\)\\s*\\(`,
        ),
      );
    }
  });

  it('publishes the 1.10.2 limits and preserves both account anchors', () => {
    const header = read(`${api}agora-rtc-api-8h.mdx`);
    expect(member(header, 'AGORA_RTC_USER_ACCOUNT_MAX_LEN')).toContain(
      '#define AGORA_RTC_USER_ACCOUNT_MAX_LEN (255)',
    );
    expect(member(header, 'AGORA_RTC_VIDEO_SEI_MAX_LEN')).toContain(
      '#define AGORA_RTC_VIDEO_SEI_MAX_LEN (1024)',
    );
    expect(member(header, 'agora_rtc_send_media_ctrl_msg()')).toContain(
      '1024 字节提高至 1200 字节',
    );
    expect(header).not.toMatch(/rtc_network_probe_stats_t|rtc_stats_t/);
    expect(read(`${api}structagora-rtc-event-handler-t.mdx`)).not.toContain(
      'on_rtc_stats',
    );
    const user = read(`${api}structuser-info-s.mdx`);
    expect(user).toMatch(
      /<a id="aba3ea144469ebcd9138727ef15c0590a"><\/a>\s*<a id="ae8372c190bf721c607566bb7c9e7d63e"><\/a>\s*### user_account/,
    );
    expect(member(user, 'user_account')).toContain(') + 1]');
  });

  it('preserves changed source xrefs and restores the verified visible Doxygen email', () => {
    for (const delta of evidence.sourceInlineLinkDeltas) {
      const body = readFileSync(resolve(process.cwd(), delta.target), 'utf8');
      // Only the two retired registration callbacks had this uid parameter.
      if (
        delta.target.endsWith('/structagora-rtc-event-handler-t.mdx') &&
        delta.after.startsWith('使用 [agora_rtc_init]') &&
        delta.after.includes('方法初始化时设置的用户 ID（32 位整型）')
      ) {
        expect(body).not.toContain('方法初始化时设置的用户 ID（32 位整型）');
        continue;
      }
      // Keep the frozen migration evidence, while accepting the later repair
      // to visible email text and the v1.10.2 links to actual RDT enum values.
      const expected = delta.after
        .replaceAll(
          'sales.nosp@m.@she.nosp@m.ngwan.nosp@m.g.cn',
          '[sales@shengwang.cn](mailto:sales@shengwang.cn)',
        )
        .replaceAll('232-1', '2³² - 1')
        .replace(
          'RTC_ERR_RDT_USER_NOT_READY(601)',
          '[ERR_RDT_USER_NOT_READY(601)](/zh-CN/api-reference/rtsa/c/agora-rtc-api-8h#aec639f854206054cb48acde88e998abfa5670dc5ba8b5f4f6ed372576b8bd342c)',
        )
        .replace(
          'RTC_ERR_RDT_DATA_BLOCKED(602)',
          '[ERR_RDT_DATA_BLOCKED(602)](/zh-CN/api-reference/rtsa/c/agora-rtc-api-8h#aec639f854206054cb48acde88e998abfa1eb07a0d4f19239c2626e2b956a8bde1)',
        );
      expect(body.includes(expected), `${delta.source}: ${expected}`).toBe(
        true,
      );
      expect(
        body.includes(delta.before),
        `${delta.source}: ${delta.before}`,
      ).toBe(false);
    }
    const crypto = read(`${api}structcrypto-option-t.mdx`);
    expect(crypto).toContain(
      '[AES_128_GCM2](/zh-CN/api-reference/rtsa/c/agora-rtc-api-8h#a1e4f35ba0de825f5576535acfbaeb44ea23d6a46e00004410b9d00b41aba70e0d)',
    );
    expect(crypto).toContain(
      '[AES_256_GCM2](/zh-CN/api-reference/rtsa/c/agora-rtc-api-8h#a1e4f35ba0de825f5576535acfbaeb44ea13555f5e3977644e0fb20ee80e9b841a)',
    );
    expect(read(`${api}structrtc-channel-options-t.mdx`)).toContain(
      '[enable_audio_jitter_buffer](/zh-CN/api-reference/rtsa/c/structrtc-channel-options-t#a8f34d0553bdc017b0c89eeab3d1702e0)',
    );
    const service = read(`${api}structrtc-service-option-t.mdx`);
    expect(service).toContain(
      '联系 [sales@shengwang.cn](mailto:sales@shengwang.cn)',
    );
    expect(service).not.toContain('nosp@m');
    expect(service).not.toMatch(/mai'|javascript:/);
  });

  it('provides a limited conditional cloud proxy declaration and the approved archive entry', () => {
    const body = read(`${api}cloud-proxy-reference.mdx`);
    expect(body).toContain('<h2 id="l00960">cloud_proxy_type_e</h2>');
    expect(body).toContain('<h2 id="l01930">agora_rtc_set_cloud_proxy</h2>');
    expect(body.match(/#ifdef CONFIG_RTC_PROXY/g)).toHaveLength(2);
    expect(body.match(/#endif/g)).toHaveLength(2);
    for (const text of [
      'CLOUD_PROXY_NONE = 0',
      'CLOUD_PROXY_UDP = 1',
      'CLOUD_PROXY_TCP = 3',
      'CLOUD_PROXY_TLS = 4',
      'CLOUD_PROXY_AUTO = 100',
      'extern __agora_api__ int agora_rtc_set_cloud_proxy(cloud_proxy_type_e type);',
      '实际集成 SDK',
    ])
      expect(body).toContain(text);
    expect(
      read(`${guides}build/network-and-region-access/cloud-proxy.mdx`),
    ).toContain('/cloud-proxy-reference#l01930)');
    const meta = JSON.parse(read('api-reference/rtsa/c/meta.json'));
    expect(meta.navScope.versions).toContainEqual({
      id: '1.9.7',
      label: 'v1.9.7',
      path: '1.9.7',
      href: 'https://doc-archive.shengwang.cn/archive/0.0.492/api-ref/rtsa/c/overview',
    });
    expect(meta.pages).not.toContain('1.9.7');
  });
});
