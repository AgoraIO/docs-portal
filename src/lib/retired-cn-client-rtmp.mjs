// Chinese client RTMP publication is independent of SDK deprecated status.
export const retiredCnClientRtmpRoot = 'zh-CN/api-reference/rtc';

const clientRtmpSunsetCallout = `:::info[客户端旁路推流 API 文档下线]
官网不再公开提供客户端旁路推流 API 的参考文档。新项目推荐使用服务端旁路推流 RESTful API，具体范围和接入文档见[文档下线说明](/zh-CN/realtime-media/rtc/reference/client-rtmp-sunset)。
:::`;

const clientRtmpSunsetCalloutPattern =
  /^:::(?:caution|info)\[(?:客户端 RTMP 推流 API 下架通知|客户端旁路推流 API 文档下线)\]\r?\n[\s\S]*?\r?\n:::[ \t]*$/gm;

const nativePages = new Set([
  'media-push',
  'class-livetranscoding',
  'class-transcodinguser',
  'class-livestreamadvancedfeature',
  'enum-rtmpstreamingevent',
  'enum-rtmpstreamlifecycletype',
  'enum-rtmpstreampublishreason',
  'enum-rtmpstreampublishstate',
]);
const webPages = new Set([
  'livestreamingtranscodingconfig',
  'livestreamingtranscodingimage',
  'livestreamingtranscodinguser',
]);
const nativePlatforms = new Set([
  'android',
  'ios',
  'macos',
  'cpp-all-platforms',
  'csharp-windows',
  'electron',
  'flutter',
  'harmonyos',
  'react-native',
  'unity',
  'unreal-blueprint',
  'unreal-cpp',
]);

function contentPath(value) {
  try {
    return decodeURIComponent(value.split(/[?#]/, 1)[0])
      .replace(/^content\/docs\//, '')
      .replace(/^\/+|\/+$/g, '')
      .replace(/\.(?:mdx?|html)$/, '')
      .replace(/\/\(current\)(?=\/)/g, '');
  } catch {
    return '';
  }
}

export function isRetiredCnClientRtmpPage(value) {
  const path = contentPath(value);
  if (!path.startsWith(`${retiredCnClientRtmpRoot}/`)) return false;
  const rest = path.slice(retiredCnClientRtmpRoot.length + 1);
  const platform = rest.split('/')[0];
  const leaf = rest.split('/').at(-1);
  return (
    (nativePlatforms.has(platform) &&
      (nativePages.has(leaf) || leaf.startsWith('api-livetranscoding-'))) ||
    (/^(?:web|react-sdk\/web-sdk)\/(?:[^/]+\/)*interfaces\//.test(rest) &&
      webPages.has(leaf))
  );
}

// Kept as a regex source so Vercel, Nginx, redirects, and local routing share it.
export const retiredCnClientRtmpLegacyPattern =
  'api-ref/rtc/[^/]+/(?:[^/]+/)*(?:toc_media_push|class_livetranscoding|class_transcodinguser|class_livestreamadvancedfeature|enum_rtmpstreamingevent|enum_rtmpstreamlifecycletype|enum_rtmpstreampublishreason|enum_rtmpstreampublishstate|api_livetranscoding_[a-z0-9_]+|livestreamingtranscoding(?:config|image|user))';

export const retiredCnClientRtmpPublicPattern = `api-reference/rtc/(?:(?:${[...nativePlatforms].join('|')})/(?:[^/]+/)*(?:${[...nativePages].join('|')}|api-livetranscoding-[a-z0-9-]+)|(?:web|react-sdk/web-sdk)/(?:[^/]+/)*interfaces/livestreamingtranscoding(?:config|image|user))`;

const retiredMember =
  /^(?:startRtmpStream(?:With|Without)Transcoding(?:Ex)?|stopRtmpStream(?:Ex)?|updateRtmpTranscoding(?:Ex)?|onRtmpStreaming(?:Event|StateChanged)|onTranscodingUpdated|setLiveTranscoding|startLiveStreaming|stopLiveStreaming|live-streaming-(?:error|warning))$/i;

export function isRetiredCnClientRtmpLink(href) {
  let url;
  try {
    url = new URL(href, 'https://docs.shengwang.cn');
  } catch {
    return false;
  }
  if (!['docs.shengwang.cn', 'doc.shengwang.cn'].includes(url.hostname))
    return false;
  const path = url.pathname.startsWith('/api-reference/')
    ? `/zh-CN${url.pathname}`
    : url.pathname;
  if (
    new RegExp(`^/${retiredCnClientRtmpLegacyPattern}(?:\\.html)?/?$`).test(
      path,
    )
  )
    return true;
  if (isRetiredCnClientRtmpPage(path)) return true;
  if (
    !/^\/zh-CN\/api-reference\/rtc\/(?:web|react-sdk\/web-sdk)\/(?:[^/]+\/)*interfaces\/iagorartcclient\/?$/.test(
      path,
    )
  )
    return false;
  const fragment = url.hash
    .slice(1)
    .replace(/^event_/, '')
    .replace(/_/g, '-');
  return /^(?:setlivetranscoding|startlivestreaming|stoplivestreaming|live-streaming-(?:error|warning))$/i.test(
    fragment,
  );
}

/** Apply the same scope to generated page groups, labels and catalog links. */
export function filterRetiredCnClientRtmpMetadata(value, sourcePath) {
  const base = sourcePath
    .replace(/^content\/docs\//, '')
    .replace(/\/[^/]+$/, '');
  function retiredEntry(entry) {
    if (typeof entry !== 'string') return false;
    if (isRetiredCnClientRtmpLink(entry)) return true;
    if (/^(?:---|\.\.\.|!|https?:)/.test(entry)) return false;
    return isRetiredCnClientRtmpPage(`${base}/${entry}`);
  }
  function walk(node, key = '') {
    if (Array.isArray(node))
      return node.flatMap((entry) => {
        if (key === 'pages' && retiredEntry(entry)) return [];
        if (
          entry &&
          typeof entry === 'object' &&
          [entry.href, entry.url].some(
            (href) =>
              typeof href === 'string' && isRetiredCnClientRtmpLink(href),
          )
        )
          return [];
        const result = walk(entry);
        return result?.type === 'group' && !result.pages?.length
          ? []
          : [result];
      });
    if (!node || typeof node !== 'object') return node;
    return Object.fromEntries(
      Object.entries(node)
        .filter(([name]) => !isRetiredCnClientRtmpLink(name))
        .map(([name, entry]) => [name, walk(entry, name)]),
    );
  }
  return walk(value);
}

/** Remove only approved client RTMP sections and references. Restored legacy
 * standalone sources are excluded separately from every publication lane.
 * The removed sections are also used to build the private support archive.
 */
export function stripRetiredCnClientRtmpMarkdown(source, sourcePath) {
  const path = contentPath(sourcePath);
  if (!path.startsWith('zh-CN/')) return { body: source, removed: [] };
  const clientReference = path.startsWith(`${retiredCnClientRtmpRoot}/`);
  const clientGuide = [
    'zh-CN/realtime-media/rtc/build/optimize-and-operate/tree-shaking',
    'zh-CN/reference/demo/rtc-sdk-api-example',
  ].includes(path);
  const historical =
    !(clientReference || clientGuide) ||
    /(?:release-notes|rtc-api-sunset|migration-guide|after-migrate)$/.test(
      path,
    );
  const removed = [];
  let input = source;
  if (
    path === 'zh-CN/realtime-media/rtc/build/optimize-and-operate/tree-shaking'
  ) {
    input = input.replaceAll(
      '例如实时审核、跨频道连麦、旁路推流等',
      '例如实时审核、跨频道连麦等',
    );
  }
  if (clientGuide) {
    // These authored guides contain mixed-capability tabs. Retire only the
    // streaming panel and its trigger, preserving relay and other modules.
    input = input.replace(
      /^[ \t]*<Tabs(Trigger|Content)\s+value=["']旁路推流["'][^>]*>[\s\S]*?<\/Tabs\1>[ \t]*\r?\n?/gm,
      (body) => {
        removed.push({ title: '旁路推流', body });
        return '';
      },
    );
  }
  const lines = input.split('\n');
  const headings = [];
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const marker = lines[i].match(/^\s*(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1][0];
      else if (marker[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue;
    const heading = lines[i].match(/^(#{1,6})\s+(.+)$/);
    if (heading)
      headings.push({ line: i, level: heading[1].length, title: heading[2] });
  }
  const excluded = new Set();
  if ((clientReference || clientGuide) && !historical)
    for (let index = 0; index < headings.length; index++) {
      const h = headings[index];
      const next = headings[index + 1]?.line ?? lines.length;
      const ownBody = lines.slice(h.line + 1, next).join('\n');
      const title = h.title
        .replace(/\\:/g, ':')
        .replace(/\s*\[.*$/, '')
        .trim();
      const drop =
        retiredMember.test(title) ||
        /^(?:旁路推流|Live Streaming Methods)$/.test(title) ||
        (/^(?:on|off|once)$/.test(title) &&
          /(?:event:\s*|event["']?\s*(?:type=|:))[^\n]*live-streaming-(?:error|warning)/.test(
            ownBody,
          ));
      if (!drop || excluded.has(h.line)) continue;
      let start = h.line;
      // Stable aliases preceding a heading belong to that member too.
      while (
        start > 0 &&
        (!lines[start - 1].trim() ||
          /^<a\s+(?:id|name)=.*<\/a>$/.test(lines[start - 1]))
      )
        start--;
      let end = lines.length;
      for (let j = index + 1; j < headings.length; j++)
        if (headings[j].level <= h.level) {
          end = headings[j].line;
          break;
        }
      while (
        end > h.line &&
        (!lines[end - 1].trim() ||
          /^<a\s+(?:id|name)=.*<\/a>$/.test(lines[end - 1]))
      )
        end--;
      removed.push({
        title: h.title,
        body: lines.slice(start, end).join('\n'),
      });
      for (let i = start; i < end; i++) excluded.add(i);
    }
  let body = lines.filter((_, i) => !excluded.has(i)).join('\n');
  const link = /(?<!!)\[([^\]\n]+)\]\(([^)\s]+)\)/g;
  if (historical) {
    body = body.replace(link, (match, label, href) =>
      isRetiredCnClientRtmpLink(href) ? label : match,
    );
  } else {
    const watermark = /\/watermark$/.test(path);
    const oldWatermarkApi =
      /\b(?:startRtmpStream(?:With|Without)Transcoding(?:Ex)?|setLiveTranscoding)\b/;
    body = body
      .split('\n')
      .flatMap((line) => {
        const matches = [...line.matchAll(link)].filter((m) =>
          isRetiredCnClientRtmpLink(m[2]),
        );
        if (!matches.length && !(watermark && oldWatermarkApi.test(line)))
          return [line];
        // Index rows only describe a retired entry; keep the surrounding index.
        if (/^\s*(?:[-*] |\|)/.test(line)) return [];
        // For prose, remove only the sentence that recommends/links that API.
        return [
          (line.match(/[^。！？]+[。！？]?/g) ?? [line])
            .filter(
              (sentence) =>
                !(watermark && oldWatermarkApi.test(sentence)) &&
                ![...sentence.matchAll(link)].some((m) =>
                  isRetiredCnClientRtmpLink(m[2]),
                ),
            )
            .join(''),
        ];
      })
      .join('\n');
  }
  if (clientReference && path.endsWith('/rtc-api-sunset')) {
    body = body.replace(clientRtmpSunsetCalloutPattern, '');
    const frontmatter = body.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/);
    const prefix = frontmatter?.[0] ?? '';
    body = `${prefix}\n${clientRtmpSunsetCallout}\n\n${body.slice(prefix.length).trimStart()}`;
  }
  return {
    body: body === source ? source : body.replace(/\n{3,}/g, '\n\n'),
    removed,
  };
}
