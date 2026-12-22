import {
  cnApiSpellingKey,
  getCnApiSymbolSpelling,
  normalizeCnApiSymbol,
} from './cn-api-symbol';
import {
  signedDefinitions,
  signedLiterals,
  titleCodes,
} from './cn-diagnostic-codes';
import { getCnProductLabel } from './cn-product-labels';
import {
  getCnSearchPathProduct,
  isExcludedCnProduct,
  normalizeCnProduct,
  normalizeCnProductList,
} from './cn-products';
import {
  cnReleaseRankKey,
  getCnReleaseHeadingVersion,
  getCnVersionText,
  matchCnVersionMentions,
} from './cn-release-version';
import { getRestDeclarationIndex } from './cn-rest-declaration';
import { getCnSearchFamily } from './cn-search-family';
import {
  cnQuickStartNames,
  getCnVocabularyAmbiguousWords,
  getCnVocabularyLabels,
  getCnVocabularySynonyms,
} from './cn-search-intent';
import { cnClientCppPlatform, cnRtcCppPlatform } from './cn-search-platforms';
import { getCnSearchLanguageTerms } from './cn-search-terms';
import { toCnPublicSearchUrl } from './cn-search-urls.mjs';
import type { SearchSection } from './kb-record';

// 参考旧中文站的顺序，ID 使用本项目规范（cn-product-policy 归一后的 ID）；
// 未定义的产品/平台排在末尾。
const productOrder = [
  'rtc',
  'rtm',
  'flexible-classroom',
  'media-push',
  'media-pull',
  'cloud-recording',
  'local-server-recording',
  'fusion-cdn',
  'whiteboard',
  'analytics',
  'ppt-transcoding',
  'transcoding',
  'chatroom',
  'online-ktv',
  'showroom',
  'meta-world',
  'game-voice',
  'rtsa',
  'smart-hardware',
  'smart-doorbell',
  'smart-watch',
  'smart-camera',
  'teleoperation',
  'rtc-server-sdk',
  'art-class',
  'one-to-one-classroom',
  'small-classroom',
  'breakout-classroom',
  'digital-learning',
];
const platformOrder = [
  'android',
  'ios',
  'macos',
  'web',
  'windows',
  'unity',
  'flutter',
  'electron',
  'react-native',
  'harmonyos',
  'csharp',
  'cpp',
  'java',
  'react',
  'unreal',
  'blueprint',
  'iot',
  'c',
  'device-c',
  'restful',
];
const platformAliases: Record<string, string> = {
  [cnRtcCppPlatform]: 'cpp',
  [cnClientCppPlatform]: 'cpp',
  javascript: 'web',
  'unreal-cpp': 'unreal',
  'unreal-blueprint': 'blueprint',
};

export const cnSearchSynonyms: Record<string, string[]> = {
  simulcast: ['双流模式'],
  发布消息: ['发送消息'],
  云端合流: ['云端转码'],
  云端合图: ['云端转码'],
  画中画: ['人像画中画', '合图'],
  大小流: ['大流', '小流', '双流模式'],
  双流: ['双流模式', '大流', '小流'],
  产品概述: ['概览'],
  产品概览: ['概览'],
  开启: ['开始', '开通', '启用'],
  ...getCnVocabularySynonyms(),
};
export const cnTechnicalWords = [
  'simulcast',
  ...getCnVocabularyAmbiguousWords(),
  '日志',
  '静音',
  '水印',
  '降噪',
  '镜像',
  '变声',
  '码率',
  '订阅',
  '合流',
  '权限',
  '直播',
  '屏幕共享',
  '大小流',
  '大流',
  '小流',
  '双流',
  '双流模式',
  '云信令',
  '开启',
  '开始',
  '开通',
];

function sequence(
  value: string | undefined,
  order: string[],
  aliases: Record<string, string> = {},
) {
  const index = value ? order.indexOf(aliases[value] ?? value) : -1;
  return index < 0 ? 1000 : index + 1;
}

export function splitApiName(value: string) {
  return value
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(
      /([\p{Script=Han}])([A-Za-z])|([A-Za-z])([\p{Script=Han}])/gu,
      '$1$3 $2$4',
    )
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getGuideUsageSymbols(
  content: string,
  apiSymbols: ReadonlySet<string>,
) {
  const symbols = new Set<string>();
  for (const match of content.matchAll(/[A-Za-z_$][\w$]*/g)) {
    const symbol = match[0].toLowerCase();
    if (!apiSymbols.has(symbol)) continue;
    const prefix = content.slice(Math.max(0, match.index - 48), match.index);
    const suffix = content.slice(match.index + match[0].length);
    // A bare mention in a quota table or a warning is not a usage tutorial.
    const negative =
      /(?:无法|不能|不可|不要|不应|避免|未能|不支持)[^。；;，,\n]{0,32}$/.test(
        prefix,
      );
    const instruction =
      /(?:调用|使用|通过|执行|设置|配置|传入|传递|触发)[^。；;，,\n]{0,32}$/.test(
        prefix,
      );
    const code = /^\s*(?:\(|:|=)/.test(suffix);
    const explanation = /^\s*(?:方法|接口|函数|参数|属性|回调)/.test(suffix);
    if (!negative && (instruction || code || explanation)) symbols.add(symbol);
  }
  return [...symbols];
}

/** 每次准备快照重新生成检索字段，避免依赖旧索引里手工补上的数据。 */
export function buildCnSearchDocuments(records: SearchSection[]) {
  const symbols = new Set(
    records.flatMap((record) => {
      if (
        getCnSearchFamily({ pageUrl: record.url, docType: record.docType }) !==
        'api'
      )
        return [];
      const symbol = normalizeCnApiSymbol(record.sectionTitle, record.url);
      return symbol ? [symbol] : [];
    }),
  );
  return records.map((record) => buildCnSearchDocument(record, symbols));
}

export function buildCnSearchDocument(
  record: SearchSection,
  apiSymbols: ReadonlySet<string> = new Set(),
) {
  const publicUrl = toCnPublicSearchUrl(record.url);
  const api = publicUrl.startsWith('/api-reference/');
  const rest = record.docType === 'openapi' && getRestDeclarationIndex(record);
  const sourceProducts = record.products?.length
    ? record.products
    : record.product
      ? [record.product]
      : [];
  const products = normalizeCnProductList(sourceProducts);
  const normalizedProduct = record.product
    ? normalizeCnProduct(record.product)
    : undefined;
  const product =
    normalizedProduct && !isExcludedCnProduct(normalizedProduct)
      ? normalizedProduct
      : products[0];
  const pageEntry =
    !record.url.includes('#') && record.sectionTitle === record.pageTitle;
  // Use maintained tutorial routes, not a list of favored result URLs. Setup,
  // release notes and demo downloads are not complete first-use tutorials.
  const quickStart =
    /\/get-started\//.test(publicUrl) &&
    /^(?:实现|使用|开始|集成|加入|构建|快速|跑通)/.test(record.pageTitle);
  const productEntry =
    /^\/(?:realtime-media|solutions|api-reference\/api-ref)\/[^/]+$/.test(
      publicUrl,
    ) ||
    (!api && publicUrl.endsWith('/overview/product-overview'));
  const entryTitle = productEntry
    ? record.pageTitle.replace(/概览$/, '')
    : record.pageTitle;
  const entryAliases = Object.entries(cnSearchSynonyms)
    .filter(([, titles]) => titles.includes(entryTitle))
    .map(([alias]) => alias);
  // The engine reads "v4" as one word, so a release is also indexed without
  // the prefix. The canonical spelling covers every enclosing release label;
  // only the release published by this heading gets a sort key.
  const releaseVersion = getCnReleaseHeadingVersion(record);
  const versionMentions = new Set(
    Array.from(
      matchCnVersionMentions(
        getCnVersionText(`${record.sectionTitle}\n\n${record.content}`),
      ),
      (match) => match[1].toLowerCase(),
    ),
  );
  if (releaseVersion) versionMentions.add(releaseVersion);

  const versionAliases = [
    ...new Set([
      ...record.headingPath.flatMap(
        (_, index) =>
          getCnReleaseHeadingVersion({
            ...record,
            headingPath: record.headingPath.slice(0, index + 1),
          }) ?? [],
      ),
      ...record.headingPath
        .map((heading) => heading.replace(/\bv(?=\d+\.\d)/gi, ''))
        .filter((heading, index) => heading !== record.headingPath[index]),
    ]),
  ];
  const aliases = [
    ...(record.aliases ?? []),
    ...versionAliases,
    // A vocabulary term can be described without its contiguous wording.
    // The label requires evidence in this section, not a page URL.
    ...getCnVocabularyLabels(`${record.sectionTitle}\n${record.content}`),
    ...(quickStart && pageEntry ? cnQuickStartNames : []),
    ...(record.sectionTitle.includes('收发消息') ? ['发送消息'] : []),
  ];
  const guideHeading =
    getCnSearchFamily({ pageUrl: publicUrl, docType: record.docType }) ===
      'docs' &&
    !/\/release-notes(?:\/|#|$)/.test(publicUrl) &&
    !record.headingPath
      .slice(1)
      .some((title) => /示例|参考|注意事项|前提条件|准备开发环境/.test(title));
  const family = getCnSearchFamily({
    pageUrl: publicUrl,
    docType: record.docType,
  });
  const apiMember =
    api && getCnApiSymbolSpelling(record.sectionTitle, publicUrl);
  const sdkSpelling = apiMember ? cnApiSpellingKey(apiMember) : undefined;
  const memberSpelling = rest
    ? [...rest.spellings, ...(sdkSpelling ? [sdkSpelling] : [])]
    : sdkSpelling;
  const reference = record.headingPath.some((title) =>
    /参考|相关(?:链接|接口|API)|\breferences?\b|\brelated\s+(?:apis?|links?)\b|前提条件|准备开发环境/i.test(
      title,
    ),
  );
  const usageSymbols =
    family === 'docs' &&
    !reference &&
    !/\/release-notes(?:\/|#|$)/.test(publicUrl)
      ? getGuideUsageSymbols(record.content, apiSymbols)
      : [];
  const example = record.headingPath.some((title) =>
    /示例|示范|\b(?:examples?|samples?|demo)\b/i.test(title),
  );
  const languageEntryRank =
    family === 'faq' ||
    /\/release-notes(?:\/|#|$)/.test(publicUrl) ||
    /迁移|升级|下架/.test(record.pageTitle)
      ? 1000
      : /(?:下载|集成)\s*(?:SDK|开发包)|(?:SDK|开发包).*下载|NuGet.*SDK/i.test(
            record.sectionTitle,
          )
        ? 0
        : /快速开始|集成\s*(?:指引|指南)|跑通.*示例/.test(
              record.sectionTitle,
            ) ||
            (pageEntry && /\/get-started\//.test(publicUrl))
          ? 1
          : pageEntry &&
              /概览|概述|API\s*列表|(?:API|SDK).*\bReference\b|(?:API|SDK).*参考/i.test(
                record.sectionTitle,
              )
            ? 2
            : 1000;
  // SDK applicability comes from the maintained title/platform, never a code
  // sample in the body or a product's list of supported languages.
  const languageEntryTerms =
    languageEntryRank < 1000
      ? getCnSearchLanguageTerms(record.sectionTitle, record.platform)
      : [];
  const signedFields: { signedCodes?: string[]; signedLiterals?: string[] } =
    {};
  if (record.content.includes('-')) {
    for (const [field, extract] of [
      ['signedCodes', signedDefinitions],
      ['signedLiterals', signedLiterals],
    ] as const) {
      const values = new Set(
        Array.from(
          extract(record.content, record.headingPath),
          ({ token }) => token,
        ),
      );
      if (values.size) signedFields[field] = [...values];
    }
  }
  return {
    ...record,
    ...signedFields,
    ...(rest && { openApiTerms: rest.terms }),
    ...(memberSpelling && { apiMemberSpelling: memberSpelling }),
    ...(versionMentions.size ? { versionMentions: [...versionMentions] } : {}),
    ...(releaseVersion
      ? {
          releaseHeadingRanks: { [cnReleaseRankKey(releaseVersion)]: 1 },
        }
      : {}),
    ...(family === 'faq'
      ? { diagnosticTitleCodes: titleCodes(record.sectionTitle) }
      : {}),
    taskKinds: [
      ...(quickStart && pageEntry ? ['quick-start'] : []),
      ...(record.platform?.length &&
      languageEntryRank < 1000 &&
      family === 'docs'
        ? ['sdk-entry']
        : []),
    ],
    ...(usageSymbols.length
      ? example
        ? { guideExampleSymbols: usageSymbols }
        : { guideUsageSymbols: usageSymbols }
      : {}),
    ...(aliases.length ? { aliases: [...new Set(aliases)] } : {}),
    languageEntryTerms,
    languageEntryRank: languageEntryTerms.length ? languageEntryRank : 1000,
    languageTerms: getCnSearchLanguageTerms(
      `${record.pageTitle}\n${record.sectionTitle}\n${record.content}`,
      record.platform,
    ),
    searchFamily: getCnSearchFamily({
      pageUrl: record.url,
      docType: record.docType,
    }),
    product,
    products,
    ...(guideHeading ? { guideHeading: record.sectionTitle } : {}),
    ...(pageEntry
      ? {
          entryTitle: [
            ...entryAliases,
            ...(quickStart ? [cnQuickStartNames[0]] : []),
            entryTitle,
            // Authored alternate titles of a guide page rank like its title.
            ...(family === 'docs' ? (record.searchAliases ?? []) : []),
          ],
        }
      : {}),
    // Match maintained product names before similarly named event/reference pages.
    // Separate complete acronyms so RTM and the RTMP prefix share equal word positions.
    ...(pageEntry && productEntry
      ? {
          productTitle: [
            ...new Set([
              entryTitle.trim(),
              ...(product && !api
                ? [getCnProductLabel(getCnSearchPathProduct(publicUrl), [])]
                : []),
            ]),
          ],
          productCode: entryTitle.match(/\b[A-Z][A-Z\d]+\b/g) ?? [],
        }
      : {}),
    // 相关性相同才优先产品说明入口，其次 API 入口，最后普通页/章节。
    entrySeq:
      productEntry && publicUrl.startsWith('/realtime-media/')
        ? 0
        : productEntry
          ? 1
          : pageEntry
            ? 2
            : 3,
    ...(api
      ? {
          ...(apiMember
            ? {
                apiMember: apiMember.toLowerCase(),
                apiMemberLength: apiMember.length,
              }
            : {}),
          nameSplit: splitApiName(record.sectionTitle),
          groupNameSplit: splitApiName(record.pageTitle),
        }
      : {}),
    productSeq: Math.min(
      1000,
      ...products.map((product) => sequence(product, productOrder)),
    ),
    platformSeq: Math.min(
      1000,
      ...(record.platform ?? []).map((platform) =>
        sequence(platform, platformOrder, platformAliases),
      ),
    ),
    // 目前来源没有可靠的 API 类别字段，不能把 OpenAPI 或普通章节猜成方法/类/枚举。
    typeSeq: 1000,
  };
}
