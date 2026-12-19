// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  getCnSearchProductGroups,
  getCnSearchProductNames,
  isCnProductNamePrefixOfAnotherProduct,
} from './cn-product-labels';
import { normalizeCnProduct } from './cn-products';
import { resolveCnSearchTask } from './cn-search-intent';

const options = getCnSearchProductGroups().flatMap((group) => group.options);
const names = getCnSearchProductNames();
const aliases = names.filter(
  ({ product, name }) =>
    !options.some(
      (option) => option.value === product && option.label === name,
    ),
);

// Published product titles, keyed by the canonical product ID.
const root = 'content/docs/zh-CN';
const publishedTitles = new Map(
  [
    ['conversational-ai', 'ai'],
    ['device-kit', 'ai/device-kit'],
    ...['realtime-media', 'solutions'].flatMap((tab) =>
      readdirSync(`${root}/${tab}`)
        .filter((id) => existsSync(`${root}/${tab}/${id}/meta.json`))
        .map((id) => [normalizeCnProduct(id), `${tab}/${id}`]),
    ),
  ].map(([product, directory]) => [
    product,
    JSON.parse(readFileSync(`${root}/${directory}/meta.json`, 'utf8'))
      .title as string,
  ]),
);

describe('Chinese search product names', () => {
  it('names every product by its label', () => {
    for (const { value, label } of options)
      expect(names).toContainEqual({ product: value, name: label });
  });

  it('keeps aliases out of the filter options', () => {
    for (const option of options)
      expect(Object.keys(option)).toEqual(['value', 'label']);
  });

  it('has exactly the acronyms that the published titles append to a label', () => {
    const derived = options.flatMap(({ value, label }) => {
      const acronym = publishedTitles
        .get(value)
        ?.match(/^(.+) ([A-Z][A-Z\d]+)$/);
      return acronym?.[1] === label
        ? [{ product: value, name: acronym[2] }]
        : [];
    });
    expect(derived.map(({ name }) => name)).toEqual(['RTC', 'RTM', 'RTSA']);
    expect(aliases.filter(({ name }) => /^[A-Z\d]+$/.test(name))).toEqual(
      derived,
    );
  });

  it('accepts another alias only when the published title starts with it', () => {
    const other = aliases.filter(({ name }) => !/^[A-Z\d]+$/.test(name));
    expect(other).toEqual([
      { product: 'conversational-ai', name: '对话式 AI' },
    ]);
    for (const { product, name } of other)
      expect(publishedTitles.get(product)?.startsWith(`${name} `)).toBe(true);
  });

  it('does not take a product ID that is an English word for a product name', () => {
    for (const query of ['chatroom 发送消息', 'chatroom 快速开始'])
      expect(resolveCnSearchTask(query)).toEqual({
        query,
        product: undefined,
        quickStart: false,
      });
  });

  it('uses a published acronym as the product of a task', () => {
    expect(resolveCnSearchTask('RTSA 快速开始')).toEqual({
      query: '快速开始',
      product: 'rtsa',
      quickStart: true,
    });
    expect(resolveCnSearchTask('RTSA 怎么集成')).toEqual({
      query: '集成',
      product: 'rtsa',
      quickStart: false,
    });
  });
});

describe('product names that begin a word of another product', () => {
  it.each(['rtm', 'RTM', ' rTm '])('matches %s exactly', (query) => {
    expect(isCnProductNamePrefixOfAnotherProduct(query)).toBe(true);
  });

  // RTC begins no word of another product, so RTC still finds RtcConnection.
  it.each([
    'rtc',
    'RTC',
    'rtsa',
    'rtmp',
    'rt',
    '实时消息',
    '对话式 AI',
    'RTMP 网关',
    'RTM 登录',
    'sdk',
    '',
  ])('keeps prefix matching for %s', (query) => {
    expect(isCnProductNamePrefixOfAnotherProduct(query)).toBe(false);
  });

  it('derives the current overlap from the catalog', () => {
    expect(
      names
        .filter(({ name }) => isCnProductNamePrefixOfAnotherProduct(name))
        .map(({ name }) => name),
    ).toEqual(['RTM']);
  });
});
