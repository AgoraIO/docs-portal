import { DatabaseSync } from 'node:sqlite';

const stopWords = new Set(
  'a an and are as at be been but by can could do does for from had has have how i if in into is it its may me my of on or our should so than that the their them then there these they this those to use using was we what when where which while who why will with would you your'.split(
    ' ',
  ),
);
const tokens = (text) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
export function matchesScope(record, filters) {
  return Object.entries(filters).every(
    ([key, values]) =>
      !values?.length ||
      values.some((value) => [record[key]].flat().includes(value)),
  );
}
export function englishPath(value) {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value, 'https://docs.agora.io');
    if (
      url.origin === 'https://docs.agora.io' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname.startsWith('/en/')
    )
      return url.pathname;
  } catch {}
}
export function buildCorpus(records) {
  const pages = Object.create(null);
  const sections = new Map();
  const namedWords = new Map();
  for (const r of records) {
    if (
      r.locale !== 'en' ||
      !englishPath(r.url) ||
      !r.page_id ||
      !r.product ||
      !r.tab ||
      !r.title ||
      !Array.isArray(r.platform)
    )
      throw Error('Expected an English document publication');
    if (r.page_title)
      pages[r.page_id] = {
        url: r.url,
        title: r.title,
        product: r.product,
        tab: r.tab,
        description: r.description ?? '',
        headings: [],
        intro: [],
        sections: [],
        routes: Object.create(null),
        names: r.is_overview
          ? [r.product, ...(r.declared_product_names ?? [])]
          : [],
      };
    const names = namedWords.get(r.product) ?? new Set();
    // Retain published spelling. An upper-case name from a question must be
    // supported by the product material, including its navigation and metadata.
    for (const word of [
      r.title,
      r.section,
      r.description,
      r.content,
      r.product,
      r.tab,
      r.url,
      ...(r.breadcrumbs ?? []),
      ...(r.declared_product_names ?? []),
    ]
      .join(' ')
      .match(/[\p{L}\p{N}]+/gu) ?? []) {
      if (word !== word.toLowerCase()) names.add(word);
    }
    namedWords.set(r.product, names);
    const heading = r.section ?? '',
      platform = r.platform ?? [];
    const key = JSON.stringify([r.page_id, r.url, heading, platform]);
    const group = sections.get(key) ?? {
      page: r.page_id,
      url: r.url,
      heading,
      platform,
      pieces: new Set(),
    };
    if (r.content && r.content !== heading) group.pieces.add(r.content);
    sections.set(key, group);
  }
  if (!Object.keys(pages).length)
    throw Error('The English publication has no page records.');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(
      "CREATE VIRTUAL TABLE passages USING fts5(title,heading,path,description,context,body,tokenize='porter unicode61')",
    );
    const insert = db.prepare('INSERT INTO passages VALUES (?,?,?,?,?,?)');
    const passages = [];
    db.exec('BEGIN');
    for (const {
      page: id,
      url,
      heading,
      platform,
      pieces,
    } of sections.values()) {
      const page = pages[id];
      if (!page) continue;
      page.routes[url] = [
        ...new Set([...(page.routes[url] ?? []), ...platform]),
      ].sort();
      if (heading && !page.headings.includes(heading))
        page.headings.push(heading);
      const section = { url, heading, platform, lead: '' };
      page.sections.push(section);
      const words = [...pieces].join(' ').split(/\s+/).filter(Boolean);
      for (let i = 0; i < Math.max(words.length, 1); i += 105) {
        const body = words.slice(i, i + 130).join(' ');
        if (!section.lead && body) section.lead = body.slice(0, 600);
        if (
          page.intro.length < 2 &&
          words.slice(i, i + 130).length > 12 &&
          !page.intro.includes(body)
        )
          page.intro.push(body);
        insert.run(
          page.title,
          heading,
          url.replaceAll('-', ' ').split('/').slice(-2).join(' '),
          page.description,
          page.product,
          body,
        );
        passages.push({ page: id, url, heading, platform, body });
      }
    }
    db.exec('COMMIT');
    const lookup = db.prepare(
      "SELECT rowid FROM passages WHERE passages MATCH ? AND rank MATCH 'bm25(6,4,2,3,1,1)' ORDER BY rank",
    );
    return {
      pages,
      query(text, filters) {
        const query = [
          ...new Set(tokens(text).filter((w) => !stopWords.has(w))),
        ]
          .slice(0, 40)
          .map((w) => '"' + w + '"')
          .join(' OR ');
        if (!query) return [];
        const hits = [],
          seen = new Map();
        let eligible = 0;
        for (const { rowid } of lookup.iterate(query)) {
          const hit = passages[rowid - 1],
            p = pages[hit.page];
          if (!matchesScope({ ...p, platform: hit.platform }, filters))
            continue;
          const count = seen.get(hit.url) ?? 0;
          if (count < 2) hits.push(hit);
          seen.set(hit.url, count + 1);
          if (++eligible >= 150) break;
        }
        return hits;
      },
      namesMatch(query, product) {
        const vocabulary = namedWords.get(product);
        if (!vocabulary) return false;
        return [...query.matchAll(/[\p{L}][\p{L}\p{N}]*/gu)].every((m) => {
          const word = m[0];
          if (word.length < 2 || !/^[A-Z]/.test(word)) return true;
          const initial = !m.index || /[.!?]\s*$/.test(query.slice(0, m.index));
          return (
            (initial && !/[a-z].*[A-Z]/.test(word)) || vocabulary.has(word)
          );
        });
      },
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
