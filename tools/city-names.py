#!/usr/bin/env python3
"""Build city-names.js: a city name for every station in the built-in list.

    pip download --no-deps airportsdata geonamescache   (then unzip both)
    python3 tools/city-names.py airports.csv cities500.json

Sources: airportsdata (airport -> city) and GeoNames cities500 (places with
coordinates). A town already in the station's own listing wins when it lies
nearby. Then the airport's city, then the listing with airport words removed.
tools/city-overrides.json holds the cases decided by hand. Run it again after
adding a line to stations.txt.
"""
import csv, json, math, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OVERRIDES = json.load(open(os.path.join(ROOT, 'tools', 'city-overrides.json'), encoding='utf-8'))
WORDS = re.compile(r"\b(international|internationa|internation|internatio|intl|intnl|interntl|int'l|regional|regiona|rgnl|regl|reg|municipal|municipa|municip|muni|mun|"
                   r"memorial|memoria|mem|airport|airpor|airpo|airp|arpt|apt|aprt|airpark|airfield|field|fld|county|cnty|co|executive|exec|metropolitan|metro|"
                   r"afb|aafb|aaf|nas|naf|nolf|mcas|mcaf|ngb|arb|cgas|awos|asos|jetport|jet|heliport|auxiliary|aerodrome|ab|air base|afs|ahp|awrs|cwos|"
                   r"aut|auto|automatic|auto station|cs|climate|composite|agdm|rcs|cda|spc)\b\.?", re.I)
PROV = re.compile(r"\s+(Alta|Alberta|Sask|Man|Ont|Que|Nb|Ns|Nfld|Nf|Nwt|Nu|Yt|Bc|Pei)\b\.?$", re.I)
PART = {'island', 'islands', 'falls', 'pass', 'city', 'bay', 'river', 'lake', 'lakes', 'west', 'range', 'point', 'beach', 'mountain'}
SMALL = {'RAF', 'II', 'A', 'B', 'C'}
LOWER = {'DE', 'DEL', 'DI', 'DA', 'DO', 'DOS', 'DAS', 'LA', 'LE', 'OF', 'AND'}
SHORT = {'st': 'saint', 'ste': 'sainte', 'ft': 'fort', 'mt': 'mount', 'pt': 'point', 'is': 'island'}


def key(s):
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()
    return ''.join(SHORT.get(w, w) for w in re.findall(r'[a-z0-9]+', s))


def km(a, b, c, d):
    r = math.pi / 180
    h = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


class Places:
    def __init__(self, path):
        self.by = {}
        self.grid = {}
        for p in json.load(open(path, encoding='utf-8')).values():
            row = (p['name'], p['latitude'], p['longitude'], p['population'], p['countrycode'])
            self.grid.setdefault((round(row[1]), round(row[2])), []).append(row)
            for i, n in enumerate([p['name'], *p.get('alternatenames', [])]):
                k = key(n)
                if len(k) > 2:
                    self.by.setdefault(k, []).append((row, i == 0))

    def find(self, name, lat, lon, reach):
        """The place with this name nearest the station, if within reach km."""
        hits = [(km(lat, lon, r[1], r[2]), r, main) for r, main in self.by.get(key(name), [])]
        hits = [h for h in hits if h[0] <= reach]
        return min(hits, key=lambda h: (not h[2], h[0])) if hits else None

    def nearest(self, lat, lon, reach):
        out = []
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for r in self.grid.get((round(lat) + a, round(lon) + b), []):
                    d = km(lat, lon, r[1], r[2])
                    if d <= reach:
                        out.append((d - 2 * math.log10(max(r[3], 1)), r))
        return min(out)[1][0] if out else None


def stations():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    i = html.index('id="stn-index">') + len('id="stn-index">')
    us = json.loads(html[i:html.index('</script><!-- /stn-index -->', i)])['nets']
    w = open(os.path.join(ROOT, 'world-stations.js'), encoding='utf-8').read()
    world = json.loads(w[w.index('{'):w.rindex('}') + 1])['nets']
    for net, rows in {**us, **world}.items():
        for r in rows:
            us_net = bool(re.match(r'^[A-Z]{2}_ASOS$', net))
            sid = 'K' + r[0] if len(r[0]) == 3 and us_net else r[0]
            yield sid, r[1], r[2], r[3], r[4], us_net or bool(re.match(r'^CA_.._ASOS$', net))


def tidy(s):
    s = re.sub(r'\([^)]*\)?', ' ', s)
    s = re.sub(r'\s+', ' ', s).strip(' -/,.')
    s = s.rstrip(' &')
    if s.isupper() and not re.search(r'\d', s):   # a listing typed in capitals
        words = [w if w in SMALL else re.sub(r"[^\W\d_]+", lambda m: m[0].capitalize(), w.lower()) for w in s.split(' ')]
        s = ' '.join(w.lower() if i and w.upper() in LOWER else w for i, w in enumerate(words))
    return s


def bare(s):
    prev = None
    s = PROV.sub('', tidy(s))
    while s != prev:
        prev, s = s, PROV.sub('', tidy(WORDS.sub(' ', s)))
    return re.sub(r'\s+\d$', '', s)


def alias(name, lat, lon, ap, places, home):
    reach = 45 if home else 60
    whole = bare(name)
    parts = [x for x in [whole, *[bare(q) for q in re.split(r'/|\s-\s', name)]] if len(x) > 2 and x.lower() != 'unknown']
    # drop trailing words one at a time: "Chicago Ohare" -> "Chicago"
    trail = []
    for p in parts:
        w = p.split(' ')
        for n in range(len(w) - 1, 0, -1):
            if w[n].lower() in PART:
                break
            trail.append(' '.join(w[:n]))
    town = ap['city'].split('(')[0].split('/')[0].strip() if ap else ''
    for cand in parts:
        hit = places.find(cand, lat, lon, reach)
        if hit:
            town_name = hit[1][0] if hit[2] and home else cand
            return re.sub(r'^Saint (?=[A-Z])', 'St. ', town_name) if home and re.match(r'st\b', cand, re.I) else town_name, 'listing'
    if town:
        for cand in trail:
            if key(cand) == key(town):
                return town, 'listing'
        if places.find(town, lat, lon, reach):
            return town, 'airport'
    for cand in trail:
        if len(cand) > 3 and places.find(cand, lat, lon, 25):
            return cand, 'trail'
    if town and not whole:
        return town, 'airport'
    if whole and whole.lower() != 'unknown':
        return (re.split(r'\s*/\s*', whole)[0] or whole), 'kept'
    return town or places.nearest(lat, lon, 30) or name, 'nearest'


def main(airports, cities):
    ap = {}
    rows = list(csv.DictReader(open(airports, encoding='utf-8')))
    for r in rows:
        ap[r['icao']] = r
    lid = {r['lid']: r for r in rows if r.get('lid')}
    places, out, log = Places(cities), {}, []
    for sid, name, region, lat, lon, home in stations():
        if sid in out:
            continue
        a = ap.get(sid) or (lid.get(sid[1:]) if home and sid[0] == 'K' else None)
        if a and km(lat, lon, float(a['lat']), float(a['lon'])) > 30:
            a = None
        city, how = (OVERRIDES[sid], 'hand') if sid in OVERRIDES else alias(name, lat, lon, a, places, home)
        out[sid] = city
        log.append((how, sid, name, region, city, a['city'] if a else '', a['name'] if a else '', home))
    archived = {x.split()[0] for x in open(os.path.join(ROOT, 'stations.txt')) if x.strip() and x[0] != '#'}
    names = {}
    for how, sid, name, region, city, *_ in log:
        if city != name or sid in archived:   # the side tools know archived stations by this file alone
            names[sid] = city
    text = ('/* City names for stations whose listing shows an airport name. Built by tools/city-names.py from\n'
            '   airportsdata (MIT) and GeoNames (CC BY 4.0). The full listing stays searchable. */\n'
            'globalThis.CityNames=' + json.dumps(names, ensure_ascii=False, separators=(',', ':')) + ';\n')
    open(os.path.join(ROOT, 'city-names.js'), 'w', encoding='utf-8').write(text)
    return log


if __name__ == '__main__':
    result = main(*sys.argv[1:3])
    if len(sys.argv) > 3:
        json.dump(result, open(sys.argv[3], 'w'), ensure_ascii=False)
    print(len(result), 'stations')
