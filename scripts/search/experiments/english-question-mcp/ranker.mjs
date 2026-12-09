import path from 'node:path';
import { existsSync } from 'node:fs';
import {
  env,
  pipeline,
  AutoTokenizer,
  AutoModelForSequenceClassification,
} from '@huggingface/transformers';
const EMBED_BATCH = 12;
const EMBED_MAX_TOKENS = 160;
const RERANK_BATCH = 6;
const RERANK_MAX_TOKENS = 192;
const DENSE_POOL = 70;
const FUSION_EACH = 35;
const FUSION_KEEP = 38;
const RRF_K = 16;
const FUSION_WEIGHT = 32;
const NAMED_PRODUCT_BONUS = 1.8;
const MAX_HITS = 20;
const QUERY_PREFIX =
  'Represent this sentence for searching relevant passages: ';
const terms = (text) =>
  String(text)
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];
const pathWords = (url) =>
  url.split('/').slice(2).join(' ').replaceAll('-', ' ');
const highestFirst = (a, b) =>
  b.score - a.score || a.key.localeCompare(b.key, 'en');

async function loadModels(modelsDir) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = path.resolve(modelsDir) + path.sep;
  for (const name of ['bge-small-en-v1.5', 'ms-marco-MiniLM-L-6-v2']) {
    if (!existsSync(path.join(modelsDir, name)))
      throw new Error(`model folder not found: ${path.join(modelsDir, name)}`);
  }
  const options = {
    local_files_only: true,
    dtype: 'q8',
    session_options: { intraOpNumThreads: 3, interOpNumThreads: 1 },
  };
  const embed = await pipeline(
    'feature-extraction',
    'bge-small-en-v1.5',
    options,
  );
  try {
    const tokenize = await AutoTokenizer.from_pretrained(
      'ms-marco-MiniLM-L-6-v2',
      { local_files_only: true },
    );
    const rerank = await AutoModelForSequenceClassification.from_pretrained(
      'ms-marco-MiniLM-L-6-v2',
      options,
    );
    return { embed, tokenize, rerank };
  } catch (error) {
    await embed.dispose?.().catch(() => {});
    throw error;
  }
}

async function encode(embed, texts) {
  const vectors = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const output = await embed(texts.slice(i, i + EMBED_BATCH), {
      pooling: 'cls',
      normalize: true,
      truncation: true,
      max_length: EMBED_MAX_TOKENS,
    });
    const [rows, dim] = output.dims;
    for (let r = 0; r < rows; r++)
      vectors.push(
        Float32Array.from(output.data.subarray(r * dim, (r + 1) * dim)),
      );
  }
  return vectors;
}

const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

export async function createRanker(corpus, modelsDir) {
  const { pages } = corpus;
  const keys = Object.keys(pages);
  const models = await loadModels(modelsDir);
  const close = () =>
    Promise.allSettled([models.embed.dispose(), models.rerank.dispose()]);
  let pageVectors;
  try {
    pageVectors = await encode(
      models.embed,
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
  } catch (error) {
    await close();
    throw error;
  }
  const productNames = keys.flatMap((key) =>
    pages[key].names
      .filter((name) => name?.length >= 3)
      .map((name) => ({
        product: pages[key].product,
        phrase: ' ' + terms(name).join(' ') + ' ',
      })),
  );
  const pageAllowed = (page, facets) =>
    ['product', 'tab'].every(
      (f) => !facets[f] || facets[f].includes(page[f]),
    ) &&
    (!facets.platform ||
      Object.values(page.routes).some((platforms) =>
        platforms.some((v) => facets.platform.includes(v)),
      ));

  async function rank(query, facets) {
    const [lexical, [queryVector]] = await Promise.all([
      corpus.query(query, facets),
      encode(models.embed, [QUERY_PREFIX + query]),
    ]);

    // Lexical passages grouped by page, in FTS rank order.
    const passagesByPage = new Map();
    for (const hit of lexical) {
      if (!pages[hit.page]) continue;
      if (!passagesByPage.has(hit.page)) passagesByPage.set(hit.page, []);
      passagesByPage.get(hit.page).push(hit);
    }
    const lexicalKeys = [...passagesByPage.keys()];
    const dense = keys
      .map((key, j) => ({ key, score: dot(queryVector, pageVectors[j]) }))
      .filter(({ key }) => pageAllowed(pages[key], facets))
      .sort(highestFirst)
      .slice(0, DENSE_POOL)
      .map((r) => r.key);
    const reciprocalRank = (list, key) => {
      const ix = list.indexOf(key);
      return ix < 0 ? 0 : 1 / (RRF_K + ix);
    };
    const merged = [
      ...new Set([
        ...dense.slice(0, FUSION_EACH),
        ...lexicalKeys.slice(0, FUSION_EACH),
      ]),
    ]
      .map((key) => ({
        key,
        score: reciprocalRank(dense, key) + reciprocalRank(lexicalKeys, key),
      }))
      .sort(highestFirst)
      .slice(0, FUSION_KEEP);

    const queryTerms = terms(query);
    const words = new Set(queryTerms);
    const phrase = ' ' + queryTerms.join(' ') + ' ';
    const namedProducts = new Set(
      productNames
        .filter(({ phrase: name }) => phrase.includes(name))
        .map(({ product }) => product),
    );

    const inScope = (platforms) =>
      !facets.platform ||
      (platforms ?? []).some((p) => facets.platform.includes(p));

    // Fallback evidence for one reported URL. Without a platform filter the
    // page-level aggregate is kept unchanged. With a platform filter only
    // sections published under this URL for an allowed platform are used.
    const fallbackEvidence = (page, url) => {
      const own = page.sections.filter(
        (s) => s.url === url && inScope(s.platform),
      );
      if (!facets.platform && url === page.url)
        return {
          headings: page.headings,
          intro: page.intro.join(' '),
        };
      const headings = [...new Set(own.map((s) => s.heading).filter(Boolean))];
      const intro = own
        .map((s) => s.lead)
        .filter(Boolean)
        .join(' ');
      return { headings, intro };
    };

    const inputs = [];
    for (const { key, score } of merged) {
      const page = pages[key];
      const scoped = Object.entries(page.routes).filter(
        ([url, platforms]) =>
          url !== page.url &&
          (facets.platform
            ? platforms.some((p) => facets.platform.includes(p))
            : words.has(url.split('/').at(-1))),
      );
      let urls = [scoped.length === 1 ? scoped[0][0] : page.url];
      if (facets.platform && !inScope(page.routes[urls[0]])) {
        // Canonical URL is outside the filter but several scoped routes match:
        // rank each scoped route on its own evidence instead of dropping the page.
        if (scoped.length > 1) urls = scoped.map(([url]) => url);
        else continue;
      }
      for (const url of urls) {
        // Route integrity: only a passage published under the reported URL (and,
        // with a platform filter, for an allowed platform) may stand as evidence.
        const hit = passagesByPage
          .get(key)
          ?.find((h) => h.url === url && inScope(h.platform));
        const fallback = fallbackEvidence(page, url);
        const prefix = [page.title, pathWords(url), page.description];
        inputs.push({
          text: [
            ...prefix,
            ...fallback.headings.slice(0, 10),
            fallback.intro.slice(0, 350),
          ].join('. '),
          key,
          url,
          fusion: score,
        });
        if (hit)
          inputs.push({
            text: [...prefix, hit.heading, hit.body].join('. '),
            key,
            url,
            fusion: score,
          });
      }
    }

    const ranked = new Map();
    for (let j = 0; j < inputs.length; j += RERANK_BATCH) {
      const batch = inputs.slice(j, j + RERANK_BATCH);
      const { logits } = await models.rerank(
        models.tokenize(
          batch.map(() => query),
          {
            text_pair: batch.map((b) => b.text),
            padding: true,
            truncation: true,
            max_length: RERANK_MAX_TOKENS,
          },
        ),
      );
      for (const [k, hit] of batch.entries()) {
        const relevance = Number(logits.data[k]);
        if (relevance < 0) continue;
        const p = pages[hit.key];
        const score =
          relevance +
          FUSION_WEIGHT * hit.fusion +
          (namedProducts.has(p.product) ? NAMED_PRODUCT_BONUS : 0);
        if (ranked.has(hit.url) && ranked.get(hit.url).score >= score) continue;
        ranked.set(hit.url, {
          key: hit.url,
          score,
          page: p,
          url: hit.url,
        });
      }
    }
    return [...ranked.values()]
      .sort(highestFirst)
      .slice(0, MAX_HITS)
      .map(({ url, page }) => ({
        url,
        title: page.title,
        product: page.product,
        tab: page.tab,
        platform: [...(page.routes[url] ?? [])],
      }));
  }

  return { rank, close };
}
