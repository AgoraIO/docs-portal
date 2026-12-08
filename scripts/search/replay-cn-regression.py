# Read-only replay. Query/filter/target definitions are supplied by the frozen fixture.
import argparse, json, pathlib, urllib.request, urllib.parse, concurrent.futures, hashlib, datetime
parser = argparse.ArgumentParser(description='Replay a frozen Chinese search matrix without changing its cases or index.')
parser.add_argument('--origin', required=True)
parser.add_argument('--label', required=True)
parser.add_argument('--out', default='.agent/artifacts/search-rca-20261208')
parser.add_argument('--cases', default='scripts/search/fixtures/cn-rca-queries-20261208.json')
args = parser.parse_args()
p = pathlib.Path(args.out)
p.mkdir(parents=True, exist_ok=True)
manifest = pathlib.Path(args.cases)
base = args.origin.rstrip('/')
label = args.label
cs = json.loads(manifest.read_text())['cases']
raw = p / label
raw.mkdir(exist_ok=True)

def matches(hit, c):
    url = hit['url']
    canonical = hit.get('canonicalUrl', url.split('#')[0]).replace('/zh-CN/', '/')
    if c.get('origin') == 'observed-keyword':
        return canonical in c['targets'] or url.split('#')[0] in c['targets']
    u = url.replace('/zh-CN/', '/').replace('/react-native', '/rn')
    return any((u == t or u.startswith(t + '#') or u.startswith(t + '/') for t in c['targets']))

def run(c):
    responses = []
    groups = []
    hits = []
    last = 1
    for page in range(1, 501):
        params = {**c['params'], 'page': page}
        url = base + '/api/search?' + urllib.parse.urlencode(params)
        with urllib.request.urlopen(url, timeout=60) as r:
            d = json.load(r)
        responses.append(dict(url=url, status=r.status, data=d))
        groups.extend(d['groups'])
        hits.extend((s for g in d['groups'] for s in g['sections']))
        last = d['totalPages']
        if page >= last:
            break
    unique = []
    seen = {}
    for g in groups:
        if g['pageUrl'] not in seen:
            entry = {**g, 'sections': list(g['sections'])}
            seen[g['pageUrl']] = entry
            unique.append(entry)
        else:
            seen[g['pageUrl']]['sections'].extend(g['sections'])
    matched = [dict(url=s['url'], pageRank=i + 1, sectionRank=s.get('resultRank'), product=s.get('product'), products=s.get('products'), platform=s.get('platform'), docType=s.get('docType'), title=s.get('sectionTitle')) for (i, g) in enumerate(unique) for s in g['sections'] if matches(s, c)]
    violations = []
    for s in hits:
        if any((s['url'].startswith(f) for f in c.get('forbiddenPrefixes', []))):
            violations.append(dict(kind='forbidden-route', url=s['url']))
        if c['params'].get('product') and c['params']['product'] not in s.get('products', [s.get('product')]):
            violations.append(dict(kind='product', url=s['url']))
        if c['params']['type'] == 'api' and (not s['url'].startswith('/api-reference/')):
            violations.append(dict(kind='family', url=s['url']))
        if c['params']['type'] == 'docs' and s['url'].startswith(('/api-reference/', '/reference/faq/')):
            violations.append(dict(kind='family', url=s['url']))
        if c.get('forbiddenMatch') and c['forbiddenMatch'].lower() in s['sectionTitle'].lower():
            violations.append(dict(kind='forbidden-symbol', url=s['url']))
    (raw / (c['id'] + '.json')).write_text(json.dumps(responses, ensure_ascii=False))
    out = dict(status='ok', id=c['id'], params=c['params'], expected=c['targets'], totalHits=responses[0]['data']['totalHits'], indexRevision=responses[0]['data'].get('indexRevision'), matched=matched, rank=matched[0]['pageRank'] if matched else None, top=[dict(pageUrl=g['pageUrl'], sections=[dict(url=s['url'], title=s['sectionTitle'], rank=s.get('resultRank'), product=s.get('product'), products=s.get('products'), platform=s.get('platform')) for s in g['sections']]) for g in unique[:5]], violations=violations, truncated=last > 500, observedPages=len(responses), allReturnedUrls=list(dict.fromkeys((s['url'] for s in hits))))
    print(c['id'], out['rank'], out['totalHits'], len(violations), flush=True)
    return out
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
    out = list(ex.map(run, cs))
(p / (label + '.json')).write_text(json.dumps(dict(base=base, generatedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(), querySHA256=hashlib.sha256(manifest.read_bytes()).hexdigest(), results=out), ensure_ascii=False, indent=2))
