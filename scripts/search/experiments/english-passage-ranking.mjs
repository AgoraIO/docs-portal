// Offline comparison only. Models and their runtime are supplied by the caller.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    input: { type: 'string' },
    out: { type: 'string' },
    models: { type: 'string' },
    transformers: { type: 'string', default: '@huggingface/transformers' },
  },
});
const { pipeline, AutoTokenizer, AutoModelForSequenceClassification } =
  await import(values.transformers);
const { pages, questions } = JSON.parse(await readFile(values.input, 'utf8'));
const options = {
  local_files_only: true,
  dtype: 'q8',
  session_options: { intraOpNumThreads: 3, interOpNumThreads: 1 },
};
const embed = await pipeline(
  'feature-extraction',
  path.join(values.models, 'bge-small-en-v1.5'),
  options,
);
const model = path.join(values.models, 'ms-marco-MiniLM-L-6-v2');
const tokenize = await AutoTokenizer.from_pretrained(model, {
  local_files_only: true,
});
const rerank = await AutoModelForSequenceClassification.from_pretrained(
  model,
  options,
);
const terms = (text) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
const pathWords = (url) =>
  url.split('/').slice(2).join(' ').replaceAll('-', ' ');
const keys = Object.keys(pages);

async function encode(texts) {
  const vectors = [];
  for (let i = 0; i < texts.length; i += 12) {
    vectors.push(
      ...(
        await embed(texts.slice(i, i + 12), {
          pooling: 'cls',
          normalize: true,
          truncation: true,
          max_length: 160,
        })
      ).tolist(),
    );
  }
  return vectors;
}
const pageVectors = await encode(
  keys.map((key) => {
    const p = pages[key];
    return [
      p.title,
      p.description,
      pathWords(p.url),
      ...p.headings.slice(0, 10),
    ].join('. ');
  }),
);
const queryVectors = await encode(
  questions.map(
    (row) =>
      'Represent this sentence for searching relevant passages: ' + row.query,
  ),
);
const highestFirst = (a, b) =>
  b.score - a.score || a.key.localeCompare(b.key, 'en');
const output = [];
for (const [i, row] of questions.entries()) {
  const { query, facets, lexical } = row;
  const passages = new Map();
  for (const hit of lexical)
    if (!passages.has(hit.page)) passages.set(hit.page, hit);
  const lexicalKeys = [...passages.keys()];
  const dense = keys
    .map((key, j) => ({
      key,
      score: queryVectors[i].reduce((s, v, k) => s + v * pageVectors[j][k], 0),
    }))
    .filter(
      ({ key }) =>
        ['product', 'tab'].every(
          (f) => !facets[f]?.length || facets[f].includes(pages[key][f]),
        ) &&
        (!facets.platform?.length ||
          Object.values(pages[key].routes).some((platforms) =>
            platforms.some((v) => facets.platform.includes(v)),
          )),
    )
    .sort(highestFirst)
    .slice(0, 70)
    .map((r) => r.key);
  function reciprocalRank(list, key) {
    const ix = list.indexOf(key);
    return ix < 0 ? 0 : 1 / (16 + ix);
  }
  const merged = [
    ...new Set([...dense.slice(0, 35), ...lexicalKeys.slice(0, 35)]),
  ]
    .map((key) => ({
      key,
      score: reciprocalRank(dense, key) + reciprocalRank(lexicalKeys, key),
    }))
    .sort(highestFirst)
    .slice(0, 38);
  const inputs = [];
  const words = new Set(terms(query));
  const phrase = ' ' + terms(query).join(' ') + ' ';
  const namedProducts = new Set(
    Object.values(pages)
      .filter((p) =>
        p.names.some(
          (name) =>
            name.length >= 3 &&
            phrase.includes(' ' + terms(name).join(' ') + ' '),
        ),
      )
      .map((p) => p.product),
  );
  for (const { key, score } of merged) {
    const page = pages[key],
      hit = passages.get(key);
    const scoped = Object.entries(page.routes).filter(
      ([url, platforms]) =>
        url !== page.url &&
        (facets.platform?.length
          ? platforms.some((p) => facets.platform.includes(p))
          : words.has(url.split('/').at(-1))),
    );
    const url = scoped.length === 1 ? scoped[0][0] : page.url;
    if (
      facets.platform?.length &&
      !page.routes[url]?.some((p) => facets.platform.includes(p))
    )
      continue;
    const prefix = [page.title, pathWords(url), page.description];
    const texts = [
      [
        ...prefix,
        ...page.headings.slice(0, 10),
        page.intro.join(' ').slice(0, 350),
      ].join('. '),
    ];
    if (hit) texts.push([...prefix, hit.heading, hit.body].join('. '));
    for (const text of texts) inputs.push({ text, key, url, fusion: score });
  }
  const ranked = new Map();
  for (let j = 0; j < inputs.length; j += 6) {
    const batch = inputs.slice(j, j + 6);
    const { logits } = await rerank(
      tokenize(
        batch.map(() => query),
        {
          text_pair: batch.map((b) => b.text),
          padding: true,
          truncation: true,
          max_length: 192,
        },
      ),
    );
    for (const [k, hit] of batch.entries()) {
      const relevance = Number(logits.data[k]);
      if (relevance < 0) continue;
      const p = pages[hit.key];
      const score =
        relevance + 32 * hit.fusion + (namedProducts.has(p.product) ? 1.8 : 0);
      if (ranked.has(hit.url) && ranked.get(hit.url).score >= score) continue;
      ranked.set(hit.url, {
        key: hit.key,
        url: hit.url,
        title: p.title,
        product: p.product,
        platform: p.routes[hit.url] ?? [],
        tab: p.tab,
        score,
      });
    }
  }
  output.push({
    id: row.id,
    query,
    hits: [...ranked.values()].sort(highestFirst).slice(0, 20),
  });
}
await writeFile(values.out, JSON.stringify(output));
