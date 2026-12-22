import type { ProductScope } from '../docs-tree';
import { isExcludedCnProduct, normalizeCnProduct } from './cn-products';

type ProductOption = { value: string; label: string; aliases?: string[] };

// Preserve the legacy site's product/solution catalog while using this site's
// canonical IDs. Guides and API references belong to the same product option.
// `aliases` are other names customers type for the product.
// - Acronym: the published product title in content/docs/zh-CN/**/meta.json is
//   this label followed by the acronym ("实时消息 RTM"). The test derives the
//   acronyms from every published title and fails when this list differs.
//   This module also runs in the browser and in Bun scripts, so it cannot
//   read the titles itself.
// - 对话式 AI: the leading words of the published title "对话式 AI 引擎". It
//   is a choice, not a derivation: "对话式 AI 开发套件" starts the same way.
const productGroups: { label: string; options: ProductOption[] }[] = [
  {
    label: '产品',
    options: [
      {
        value: 'conversational-ai',
        label: '对话式 AI 引擎',
        aliases: ['对话式 AI'],
      },
      { value: 'rtc', label: '实时互动', aliases: ['RTC'] },
      { value: 'rtm', label: '实时消息', aliases: ['RTM'] },
      { value: 'fusion-cdn', label: '融合 CDN' },
      { value: 'rtsa', label: '媒体流加速', aliases: ['RTSA'] },
      { value: 'flexible-classroom', label: '灵动课堂' },
      { value: 'local-server-recording', label: '本地服务端录制' },
      { value: 'rtc-server-sdk', label: 'RTC 服务端 SDK' },
      { value: 'media-push', label: '旁路推流' },
      { value: 'media-pull', label: '输入在线媒体流' },
      { value: 'rtmp-gateway', label: 'RTMP 网关' },
      { value: 'whiteboard', label: '互动白板' },
      { value: 'analytics', label: '水晶球' },
      { value: 'speech-to-text', label: '实时转录翻译' },
      { value: 'status-page', label: '健康看板' },
      { value: 'ppt-transcoding', label: 'PPT 转码服务' },
      { value: 'console', label: '控制台' },
      { value: 'cloud-recording', label: '云端录制' },
      { value: 'meeting', label: '智能云会议引擎' },
      { value: 'transcoding', label: '云端转码' },
      { value: 'marketplace', label: '云市场' },
      { value: 'sdk-extensions', label: 'SDK 拓展插件' },
      { value: 'voip-call', label: '微呼叫' },
    ],
  },
  {
    label: '解决方案',
    options: [
      { value: 'chatroom', label: '声动语聊' },
      { value: 'showroom', label: '秀场直播' },
      { value: 'one-to-one-live', label: '1v1 私密房' },
      { value: 'game-voice', label: '游戏语音' },
      { value: 'smart-hardware', label: '智能硬件接入' },
      { value: 'smart-doorbell', label: '智能门铃' },
      { value: 'smart-watch', label: '智能手表' },
      { value: 'online-ktv', label: '在线 K 歌房' },
      { value: 'smart-camera', label: '智能摄像头' },
      { value: 'teleoperation', label: '平行操控' },
      { value: 'device-kit', label: '对话式 AI 开发套件' },
      { value: 'art-class', label: '在线美术教学' },
      { value: 'online-music-class', label: '在线音乐教学' },
      { value: 'one-to-one-classroom', label: '一对一互动教学' },
      { value: 'small-classroom', label: '一对 N 小班课' },
      { value: 'breakout-classroom', label: '超级小班课' },
      { value: 'digital-learning', label: '教育信息化' },
    ],
  },
];
const productLabels = new Map(
  productGroups.flatMap((group) =>
    group.options.map(({ value, label }) => [value, label] as const),
  ),
);

export function getCnSearchProductGroups(
  selected?: string,
  scopes: ProductScope[] = [],
) {
  const groups = productGroups.map((group) => ({
    ...group,
    options: group.options
      .filter(({ value }) => !isExcludedCnProduct(value))
      .map(({ value, label }) => ({ value, label })),
  }));
  if (
    selected &&
    !isExcludedCnProduct(selected) &&
    !groups.some((group) =>
      group.options.some((option) => option.value === selected),
    )
  ) {
    groups[0].options.push({
      value: selected,
      label: getCnProductLabel(selected, scopes),
    });
  }
  return groups;
}

function searchableProductOptions() {
  return productGroups.flatMap(({ options }) =>
    options.filter(({ value }) => !isExcludedCnProduct(value)),
  );
}

/** Every name that identifies a product in a query: its label and aliases. */
export function getCnSearchProductNames() {
  return searchableProductOptions().flatMap(({ value, label, aliases = [] }) =>
    [label, ...aliases].map((name) => ({ product: value, name })),
  );
}

/**
 * The engine also matches words that begin with the last query word. A query
 * that is one product's complete name therefore needs an exact match when the
 * same letters begin a word of another product: RTM begins RTMP (RTMP 网关).
 * A name that begins no other product's word keeps prefix discovery, so RTC
 * still finds RtcConnection.
 */
export function isCnProductNamePrefixOfAnotherProduct(query: string) {
  const name = query.trim().toLowerCase();
  const options = searchableProductOptions();
  const owners = options.filter(({ label, aliases = [] }) =>
    [label, ...aliases].some((owned) => owned.toLowerCase() === name),
  );
  return (
    owners.length > 0 &&
    options.some(
      (option) =>
        !owners.includes(option) &&
        [option.value, option.label, ...(option.aliases ?? [])].some((text) =>
          (text.toLowerCase().match(/[a-z][a-z\d]*/g) ?? []).some(
            (word) => word !== name && word.startsWith(name),
          ),
        ),
    )
  );
}

export function resolveCnSearchProduct(
  value: string | null | undefined,
  scopes: ProductScope[] = [],
) {
  if (!value) return undefined;
  const scope = scopes.find((scope) => scope.id === value)?.scope;
  if (scope && scope.field !== 'product') return undefined;
  const product = normalizeCnProduct(
    scope?.value ?? value.replace(/^product:/, ''),
  );
  return productLabels.has(product) && !isExcludedCnProduct(product)
    ? product
    : undefined;
}

export function getCnProductOptionLabel(
  product: string,
  _products: string[],
  scopes: ProductScope[],
) {
  return getCnProductLabel(product, scopes);
}

export function getCnProductLabel(
  product: string | undefined,
  scopes: ProductScope[],
) {
  if (!product) return '';
  const canonical = normalizeCnProduct(product);
  const otherLabels: Record<string, string> = {
    introduction: '介绍',
    reference: '参考文档',
    overview: '产品概览',
  };
  return (
    productLabels.get(canonical) ??
    otherLabels[canonical] ??
    scopes.find(
      ({ scope }) =>
        scope.field === 'product' &&
        normalizeCnProduct(scope.value) === canonical,
    )?.label ??
    product
  );
}
