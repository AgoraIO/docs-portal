"""Build an offline passage experiment from English release records and original questions."""
import argparse
import json
import re
import sqlite3
from collections import defaultdict
from pathlib import Path

STOP = set("a an and are as at be been but by can could do does for from had has have how i if in into is it its may me my of on or our should so than that the their them then there these they this those to use using was we what when where which while who why will with would you your".split())


def words(text):
    return re.findall(r"[a-z0-9]+", text.lower())


def prepare(records, questions):
    pages = {}
    sections = defaultdict(dict)
    for record in records:
        if record["locale"] != "en":
            continue
        page_id = record["page_id"]
        if record.get("page_title"):
            pages[page_id] = dict(
                url=record["url"], title=record["title"], product=record["product"],
                platform=record.get("platform", []), tab=record["tab"],
                description=record.get("description") or "", headings=[], intro=[],
                routes={},
                names=[record["product"], *record.get("declared_product_names", [])]
                if record.get("is_overview") else [],
            )
        section = record.get("section") or ""
        key = (page_id, record["url"], section, tuple(record.get("platform", [])))
        pieces = sections[key]
        body = record.get("content")
        if body and body != section:
            pieces[body] = None
    db = sqlite3.connect(":memory:")
    db.execute("CREATE VIRTUAL TABLE passages USING fts5(title, heading, path, description, context, body, tokenize='porter unicode61')")
    passages = []
    for (page_id, url, heading, platforms), pieces in sections.items():
        page = pages[page_id]
        page["routes"][url] = sorted(set(page["routes"].get(url, [])).union(platforms))
        if heading and heading not in page["headings"]:
            page["headings"].append(heading)
        tokens = " ".join(pieces).split()
        for offset in range(0, max(len(tokens), 1), 105):
            body = " ".join(tokens[offset:offset + 130])
            if len(page["intro"]) < 2 and len(body.split()) > 12 and body not in page["intro"]:
                page["intro"].append(body)
            path = " ".join(url.replace("-", " ").split("/")[-2:])
            db.execute("INSERT INTO passages VALUES (?, ?, ?, ?, ?, ?)",
                       (page["title"], heading, path, page["description"], page["product"], body))
            passages.append(dict(page=page_id, url=url, platform=platforms, heading=heading, body=body))

    output = []
    for row in questions:
        query, facets = row["query"], row.get("facets", {})
        terms = list(dict.fromkeys(w for w in words(query) if w not in STOP))[:40]
        candidates = []
        seen = defaultdict(int)
        eligible = 0
        if terms:
            match = " OR ".join('"' + term + '"' for term in terms)
            results = db.execute("SELECT rowid FROM passages WHERE passages MATCH ? AND rank MATCH 'bm25(6,4,2,3,1,1)' ORDER BY rank", (match,))
            for (row_id,) in results:
                hit = passages[row_id - 1]
                page = pages[hit["page"]]
                if any(page[key] not in facets[key] for key in ("product", "tab") if facets.get(key)):
                    continue
                if facets.get("platform") and not set(facets["platform"]).intersection(hit["platform"]):
                    continue
                if seen[hit["url"]] < 2:
                    candidates.append(hit)
                seen[hit["url"]] += 1
                eligible += 1
                if eligible >= 150:
                    break
        output.append(dict(id=row["id"], query=query, facets=facets, lexical=candidates))
    db.close()
    return dict(pages=pages, questions=output, passages=len(passages))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("records", type=Path)
    parser.add_argument("questions", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    result = prepare(json.loads(args.records.read_text()), json.loads(args.questions.read_text()))
    args.out.write_text(json.dumps(result, ensure_ascii=False))
    print(len(result["pages"]), "published pages,", result["passages"], "passages")
