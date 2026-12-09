import { platformRegistry } from '../platforms/registry';
import { parseHttpEndpointQuery } from './api-identities';
import { joinCnApiSymbolWords, normalizeCnApiSymbol } from './cn-api-symbol';
import { diagnosticQuery, matchesDiagnosticTitle } from './cn-diagnostic-codes';
import {
  getCnSearchProductGroups,
  getCnSearchProductNames,
} from './cn-product-labels';
import { type CnSearchFamily, cnSearchFamilies } from './cn-search-family';
import { normalizeCnSearchPlatform } from './cn-search-platforms';
import {
  getCnSearchNavigationLanguage,
  normalizeCnSearchLanguageTerms,
} from './cn-search-terms';
import { normalizeSearchText } from './search-normalization';

// Language names such as Swift/C++ do not identify one documentation runtime.
const runtimePlatforms = new Set([
  'web',
  'javascript',
  'android',
  'ios',
  'macos',
  'windows',
  'harmonyos',
  'electron',
  'unity',
  'flutter',
  'react-native',
]);
const platformPhrases = Object.entries(platformRegistry)
  .filter(([id]) => runtimePlatforms.has(id))
  .flatMap(([id, entry]) =>
    [...new Set([id, entry.label.en, entry.label['zh-CN']])].map((phrase) => {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return {
        platform: normalizeCnSearchPlatform(id),
        pattern: new RegExp(`(^|\\s)${escaped}(?=$|\\s)`, 'gi'),
        questionPattern: new RegExp(
          `(^|\\s|如何|怎么|怎样)在\\s*${escaped}\\s*(?:平台|端)?上(?=$|\\s|[\\u3400-\\u9fff])`,
          'gi',
        ),
      };
    }),
  )
  .sort((a, b) => b.pattern.source.length - a.pattern.source.length);

/**
 * Maintained Chinese vocabulary: a term of the documents and the other
 * wordings customers use for it. No code names an entry. For every entry:
 * - A complete query that equals an alias is searched as `term`. Explicit
 *   qualifiers retain their meaning ("bps 混淆", "云录制常见问题"). The UI
 *   keeps the original input.
 * - Without `evidence`, the engine also receives the synonym alias → term for
 *   queries with other words.
 * - With `evidence`, the alias has another ordinary meaning in the documents.
 *   The index labels the sections whose text matches the evidence with `term`,
 *   and a query for the term searches the alias inside the labeled sections.
 * `source` says where the wording is attested.
 */
export type CnVocabularyEntry = {
  term: string;
  aliases: string[];
  evidence?: RegExp[];
  source: string;
};
export const cnVocabulary: CnVocabularyEntry[] = [
  {
    term: '代码混淆',
    aliases: ['混淆'],
    // The object that is obfuscated, or the tool the documents name.
    // Sentences such as "bps 不要和 kbps 混淆" match neither.
    evidence: [
      /(?:代码|字段|属性名|类名|变量名|方法名|标识符)(?:被|的)?混淆/,
      /\b(?:R8|ProGuard|uglify(?:-js)?)\b[^\n。]{0,80}混淆|混淆[^\n。]{0,80}\b(?:R8|ProGuard|uglify(?:-js)?)\b/i,
    ],
    source:
      'Section titles "防止代码混淆" in the Android integration guides; R8/ProGuard in the RTC Android release notes; uglify-js in the Whiteboard Web release notes.',
  },
  {
    term: '云端录制',
    aliases: ['云录制'],
    // The synonym alone is not sufficient for the complete query: the engine
    // splits 云录制 into 云 + 录制, which also matches 云容器部署录制.
    source:
      'Synonym list of the legacy site (data/search.ts), see docs/agents/reports/2026-10-09-legacy-search-strategy-research.md.',
  },
  {
    term: 'Token',
    aliases: ['令牌'],
    source: 'The documents call a Token 令牌, for example "动态令牌".',
  },
];

/** The term that a complete query names, or the query itself. */
function resolveCnVocabularyTerm(query: string) {
  return (
    cnVocabulary.find(({ aliases }) => aliases.includes(query))?.term ?? query
  );
}

/** Engine synonyms for the aliases that have one meaning in the documents. */
export function getCnVocabularySynonyms() {
  return Object.fromEntries(
    cnVocabulary
      .filter(({ evidence }) => !evidence)
      .flatMap(({ term, aliases }) => aliases.map((alias) => [alias, [term]])),
  ) as Record<string, string[]>;
}

/** Aliases that need evidence. The engine must keep each one as a whole word. */
export function getCnVocabularyAmbiguousWords() {
  return cnVocabulary
    .filter(({ evidence }) => evidence)
    .flatMap(({ aliases }) => aliases);
}

/** Index side: the terms whose evidence this section text contains. */
export function getCnVocabularyLabels(text: string) {
  return cnVocabulary
    .filter(({ evidence }) => evidence?.some((pattern) => pattern.test(text)))
    .map(({ term }) => term);
}

/** Query side: restrict a query for an evidence-backed term to its sections. */
export function getCnVocabularyRestriction(query: string) {
  const entry = cnVocabulary.find(
    ({ term, evidence }) => evidence && term === query,
  );
  return entry && { label: entry.term, word: entry.aliases[0] };
}

// Names customers use for a first-use tutorial. The first name is the query
// sent to the engine; the index gives every name to maintained tutorials.
export const cnQuickStartNames = ['快速开始', '快速入门', '接入教程'];

function normalizeTopicQuery(query: string): string {
  // Remove question grammar, never arbitrary query words. Quoted searches keep
  // their literal meaning; negation, versions and unknown qualifiers survive.
  if (/["`]/.test(query)) return query;
  const start = /^(?:请问[，,\s]*)?(?:如何|怎么样|怎么|怎样|为什么|为何)/;
  const end =
    /(?:应该|该)?(?:怎么办|怎么解决|如何解决|怎么处理|如何处理|怎么排查|如何排查|是什么原因|是怎么回事)[？?。!！]*$/;
  const question = start.test(query.trim()) || end.test(query.trim());
  let core = query.trim();
  if (question) {
    core = core
      .replace(start, '')
      .replace(end, '')
      .replace(/^才能/, '')
      .replace(/[？?。!！]+$/, '')
      .trim();
    if (
      /^(?:请问[，,\s]*)?(?:如何|怎么样|怎么|怎样)/.test(query.trim()) &&
      /^(?:处理(?!器)|解决(?!方案)|排查)/.test(core)
    )
      core = core
        .replace(/^(?:处理|解决|排查)/, '')
        .replace(/(?:的)?问题$/, '')
        .trim();
    if (!core) return query;
  }
  const compact = core.replace(/\s+/g, '');
  if (
    /^(?:(?:加入频道|加入房间|入会|通话)(?:之后|后|时|中))?(?:听不到(?:对方)?声音|听不见(?:对方)?声音|没有声音|没声音|无声)$/.test(
      compact,
    )
  )
    return '无声';
  if (question) {
    if (/^(?:视频|画面)?(?:会)?(?:出现|发生)?黑屏$/.test(compact))
      return '黑屏';
    if (/^(?:视频|画面)(?:会)?(?:出现|发生)?卡顿$/.test(compact))
      return '视频卡顿';
    if (/^(?:音频|声音)(?:会)?(?:出现|发生)?卡顿$/.test(compact))
      return '音频卡顿';
    if (/^(?:有|出现|产生)?回声$/.test(compact)) return '回声 排查';
  }
  // These are domain expressions, not a list of favored documents or URLs.
  if (/^(?:开启|启用|使用)虚拟背景$/.test(compact)) return '虚拟背景';
  if (/^(?:开启|启用|使用)?共享屏幕$/.test(compact)) return '屏幕共享';
  if (compact === '切换摄像头') return '"切换摄像头"';
  if (/^(?:开启|启用|开始|开通|关闭|停止)云录制(?:服务)?$/.test(compact))
    return compact.replace('云录制', '云端录制');
  // A trailing “怎么办” alone is not enough evidence to reinterpret an
  // unrecognized description. Retain it rather than creating incidental hits.
  if (question && !start.test(query.trim())) return query;
  return resolveCnVocabularyTerm(core);
}

// Only consume a product prefix when the remainder is a known task. A query
// comparing products, or an explicit conflicting filter, retains every word.
export function resolveCnSearchTask(query: string, selectedProduct?: string) {
  const productNames = getCnSearchProductNames().sort(
    (a, b) => b.name.length - a.name.length,
  );
  const quickStart = new RegExp(`^(?:${cnQuickStartNames.join('|')})$`);
  const action = /^(?:登录|登录服务|发送消息|发布消息|收发消息)$/;
  const standalone = query.trim();
  if (quickStart.test(standalone))
    return {
      query: cnQuickStartNames[0],
      product: selectedProduct,
      quickStart: true,
    };
  for (const { product, name } of productNames) {
    const prefix = standalone.toLowerCase().startsWith(name.toLowerCase());
    const suffix = standalone.toLowerCase().endsWith(name.toLowerCase());
    if (!prefix && !suffix) continue;
    if (selectedProduct && selectedProduct !== product) continue;
    const remainder = prefix
      ? standalone.slice(name.length).trim()
      : standalone.slice(0, -name.length).trim();
    const rest = normalizeTopicQuery(remainder);
    if (quickStart.test(rest))
      return { query: cnQuickStartNames[0], product, quickStart: true };
    if (action.test(rest))
      return {
        query: /登录/.test(rest) ? '登录' : '发送消息',
        product,
        quickStart: false,
      };
    if (prefix && rest !== remainder && !/对比|区别|相比/.test(rest))
      return {
        query: rest,
        product,
        quickStart: false,
      };
  }
  return {
    query,
    product: selectedProduct,
    quickStart: false,
  };
}

export function resolveCnSearchQuery(
  query: string,
  platform?: string,
  family: CnSearchFamily | 'all' = 'all',
) {
  if (platform) platform = normalizeCnSearchPlatform(platform);
  // In guides and FAQs, REST is part of the topic (for example authentication),
  // rather than an instruction to broaden the query to a platform catalog.
  const apiSyntax = family === 'api' || family === 'all';
  if (
    apiSyntax &&
    (!platform || platform === 'restful') &&
    parseHttpEndpointQuery(query)
  )
    return { query: query.trim(), platform: 'restful' };
  const rest = /\b(?:restful(?:\s+api)?|rest\s+api)\b/gi;
  if (apiSyntax && (!platform || platform === 'restful') && rest.test(query)) {
    return {
      query: normalizeTopicQuery(
        query.replace(rest, ' ').replace(/\s+/g, ' ').trim(),
      ),
      platform: 'restful',
    };
  }
  const original = normalizeCnSearchLanguageTerms(query);
  query = normalizeTopicQuery(original);
  let remaining = query;
  const platforms = new Set<string>();
  for (const phrase of platformPhrases) {
    for (const pattern of [
      ...(!/["`]/.test(query) &&
      (query !== original || /(?:如何|怎么|怎样)在/.test(query))
        ? [phrase.questionPattern]
        : []),
      phrase.pattern,
    ]) {
      pattern.lastIndex = 0;
      if (!pattern.test(remaining)) continue;
      platforms.add(phrase.platform);
      remaining = remaining.replace(pattern, '$1');
    }
  }
  if (platforms.size !== 1) return { query, platform };
  const inferred = [...platforms][0];
  if (platform && platform !== inferred) return { query, platform };
  remaining = remaining.replace(/\s+/g, ' ').trim();
  // A platform name on its own is still a search term, not a request for its entire catalog.
  return remaining
    ? { query: normalizeTopicQuery(remaining), platform: platform ?? inferred }
    : { query, platform };
}

export function getCnSearchFamilyOrder(
  query: string,
  matches: ReadonlyArray<{
    family: CnSearchFamily;
    title: string;
    url?: string;
    languageEntryTerms?: string[];
    languageEntryRank?: number;
  }>,
  platform?: string,
): readonly CnSearchFamily[] {
  const resolved = resolveCnSearchQuery(query, platform).query;
  const diagnostic = diagnosticQuery(resolved);
  const faqEvidence = matches.some(
    ({ family, title }) =>
      family === 'faq' &&
      (diagnostic
        ? matchesDiagnosticTitle(title, diagnostic)
        : /[\p{Script=Han}]/u.test(resolved) &&
          normalizeTopicQuery(title) === resolved),
  );
  if (faqEvidence) return ['faq', 'docs', 'api'];
  const language = getCnSearchNavigationLanguage(query);
  if (language) {
    const rank = (family: CnSearchFamily) =>
      Math.min(
        1000,
        ...matches
          .filter(
            (match) =>
              match.family === family &&
              match.languageEntryTerms?.includes(language),
          )
          .map((match) => match.languageEntryRank ?? 1000),
      );
    return [...cnSearchFamilies].sort((a, b) => rank(a) - rank(b));
  }
  // Joining separate words is an inference. Preserve a leading guide heading
  // that already matches the user's spelling before trying an API symbol.
  const joined = joinCnApiSymbolWords(resolved);
  let identifier = joined ?? normalizeCnApiSymbol(resolved);
  if (joined) {
    // The first match in each category is its leading hit. Promote an
    // inferred symbol only when the API's first result is that symbol.
    const guide = matches.find(({ family }) => family === 'docs');
    const api = matches.find(({ family }) => family === 'api');
    const leading = api && normalizeCnApiSymbol(api.title, api.url);
    if (
      (guide &&
        normalizeSearchText(guide.title) === normalizeSearchText(resolved)) ||
      !leading ||
      (leading !== joined && leading !== joinCnApiSymbolWords(query))
    )
      return cnSearchFamilies;
    identifier = leading;
  }
  const productTerm = getCnSearchProductGroups().some(({ options }) =>
    options.some(({ value, label }) =>
      [value, ...(label.match(/[A-Za-z][A-Za-z\d_-]*/g) ?? [])].some(
        (term) => term.toLowerCase() === identifier,
      ),
    ),
  );
  if (
    identifier &&
    !productTerm &&
    // A maintained topic such as Token remains guide discovery even when an
    // API happens to have a property with that name.
    !cnVocabulary.some(({ term }) => term.toLowerCase() === identifier) &&
    matches.some(
      ({ family, title, url }) =>
        family === 'api' && normalizeCnApiSymbol(title, url) === identifier,
    )
  )
    return ['api', 'docs', 'faq'];
  return cnSearchFamilies;
}

export function getCnGuideIdentifier(query: string) {
  const identifier = query.trim().replace(/\(\)$/, '');
  return /^(?:(?=.*[a-z][A-Z])[A-Za-z\d]+|[A-Za-z\d]+(?:_[A-Za-z\d]+)+)$/.test(
    identifier,
  )
    ? identifier
    : undefined;
}
