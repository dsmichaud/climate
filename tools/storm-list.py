"""Builds storms/storms.json: the U.S. storms on every station's Famous storms page.
    python3 tools/storm-list.py CACHE
Downloads are kept in CACHE (about 800 MB). Run it when NOAA adds storms, and read the printed summary before committing.

- NOAA's list of weather disasters that cost a billion dollars or more, 1980 to 2024: names, dates, deaths, cost, affected states
  and the written accounts (events.pdf). NOAA stopped adding to it after 2024. Droughts, wildfires and anything over 15 days are
  left out, because a region page shows at most a week.
- NOAA's Regional Snowfall Index, every storm rated 3 or more in any of its six regions since 1948. It does not rate the West.
- stories/events.json: the New England events the site already described.
For each state, the airport to open is where the storm did most: NOAA Storm Events (damage and deaths with a position), the hurricane
track (IBTrACS), or the most snow, or rain, measured at a city (regional climate centers)."""
import collections, csv, datetime as D, gzip, io, json, math, os, re, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); CACHE = sys.argv[1]; N = 'https://www.ncei.noaa.gov/'
STATES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR VI GU'.split()
NAMES = dict(zip('ALABAMA,ALASKA,ARIZONA,ARKANSAS,CALIFORNIA,COLORADO,CONNECTICUT,DELAWARE,FLORIDA,GEORGIA,HAWAII,IDAHO,ILLINOIS,INDIANA,IOWA,KANSAS,KENTUCKY,LOUISIANA,MAINE,MARYLAND,MASSACHUSETTS,MICHIGAN,MINNESOTA,MISSISSIPPI,MISSOURI,MONTANA,NEBRASKA,NEVADA,NEW HAMPSHIRE,NEW JERSEY,NEW MEXICO,NEW YORK,NORTH CAROLINA,NORTH DAKOTA,OHIO,OKLAHOMA,OREGON,PENNSYLVANIA,RHODE ISLAND,SOUTH CAROLINA,SOUTH DAKOTA,TENNESSEE,TEXAS,UTAH,VERMONT,VIRGINIA,WASHINGTON,WEST VIRGINIA,WISCONSIN,WYOMING,DISTRICT OF COLUMBIA,PUERTO RICO,VIRGIN ISLANDS'.split(','), STATES))
REGIONS = {'Northeast': 'CT DE ME MD MA NH NJ NY PA RI VT', 'Ohio Valley': 'IL IN KY MO OH TN WV', 'Upper Midwest': 'IA MI MN WI', 'Southeast': 'AL FL GA NC SC VA', 'South': 'AR KS LA MS OK TX', 'Northern Rockies and Plains': 'MT NE ND SD WY'}
# Names in common use for snowstorms the index gives only by date, by a day inside each.
COMMON = {'1978-01-26': 'Great Blizzard of 1978 (Midwest)', '1978-02-06': 'Blizzard of 1978 (Northeast)', '1979-02-18': 'Presidents’ Day snowstorm of 1979', '2003-02-16': 'Presidents’ Day snowstorm of 2003', '2016-01-23': 'January 2016 blizzard', '2010-02-06': 'February 2010 blizzard'}
KINDS = {'Severe Storm': 'Severe', 'Tropical Cyclone': 'Tropical', 'Winter Storm': 'Snow', 'Flooding': 'Flooding', 'Freeze': 'Cold'}
# Dates in NOAA's list that its own text and the hurricane tracks contradict.
FIX = {('Hurricane Lili', '20020801'): ('20021001', '20021005'), ('Tropical Storm Frances', '19980808'): ('19980908', '19980913'), ('Hurricane Sandy', '20121030'): ('20121029', '20121031')}
day = lambda s: D.date(int(s[:4]), int(s[4:6]), int(s[6:8]))
def get(url, name, body=None):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        req = urllib.request.Request(url, body and json.dumps(body).encode(), {'User-Agent': 'climate-site', **({'Content-Type': 'application/json'} if body else {})})
        data = urllib.request.urlopen(req, timeout=240).read(); open(path, 'wb').write(data)
    return path
def billions(s): return list(csv.DictReader(open(get(N + f'access/billions/events-{s}-1980-2024.csv', f'st/{s}.csv')).read().split('\n', 2)[2].splitlines()))

# ---- NOAA's disaster list
storms = []
for r in billions('US'):
    a, b = map(day, FIX.get((re.sub(r'\s*\([^()]*\)$', '', r['Name']), r['Begin Date']), (r['Begin Date'], r['End Date']))); kind = KINDS.get(r['Disaster'])
    if not kind or (b - a).days > 14: continue
    name, when = re.fullmatch(r'(.*?)\s*\(([^()]*)\)', r['Name']).groups()
    storms.append({'name': name, 'type': kind, 'from': a, 'to': b, 'key': (name, r['Begin Date']), 'states': [], 'deaths': int(r['Deaths']), 'cost': round(float(r['CPI-Adjusted Cost']) / 1000, 1), 'snow': []})
by = {s['key']: s for s in storms}
for st in STATES:
    for r in billions(st):
        s = by.get((re.sub(r'\s*\([^()]*\)$', '', r['Name']), r['Begin Date']))
        if s: s['states'].append(st)
pdf = subprocess.run(['pdftotext', '-layout', get(N + 'access/billions/events.pdf', 'ev.pdf'), '-'], capture_output=True, text=True).stdout
squash = lambda s: re.sub('[^a-z0-9]', '', s.lower()); text = {}; title = None; lines = []
def close():
    if title and lines: text.setdefault((squash(title), lines[0].split(':')[0].split()[-1]), []).append(re.sub(r'\s+', ' ', ' '.join(lines)).strip())
MONTH = {m: i + 1 for i, m in enumerate('January February March April May June July August September October November December'.split())}
for l in pdf.replace('\f', '\n').splitlines():
    m = re.match(r'^(\S.*?)\s{2,}(Drought|Flooding|Freeze|Severe Storm|Tropical Cyclone|Wildfire|Winter Storm)\s*\$', l)
    if m: close(); title, lines = m[1], []; continue
    if re.match(r'^\s*((19|20)\d\d\s+\d+ Events?|\*Exceeds one-billion|Caveat for economic)', l): close(); title = None; continue
    if title and l.strip() and 'billions/events.pdf' not in l and not re.fullmatch(r'\s*Page \d+\s*', l): lines.append(l.strip())
close()
for s in storms:
    every = text.get((squash(s['name']), str(s['from'].year)), []); said = lambda t: [MONTH[m] for m in re.findall('|'.join(MONTH), t.split(':')[0])]
    hit = [t for t in every if not said(t) or s['from'].month in said(t) or s['to'].month in said(t)]
    if not hit and every: print('Month differs:', s['name'], s['from'], [t[:60] for t in every])
    if len(hit) == 1: s['text'] = re.sub(r'^[^:]{3,40}: ', '', hit[0])

# ---- snowstorms
listing = urllib.request.urlopen(N + 'data/regional-snowfall-index/access/', timeout=60).read().decode() if not os.path.exists(os.path.join(CACHE, 'rsi.csv')) else ''
rsi = collections.defaultdict(list)
us = lambda s: D.date(*[int(x) for x in (s.split('/')[2], *s.split('/')[:2])])
for r in csv.DictReader(open(get(N + 'data/regional-snowfall-index/access/' + (max(re.findall(r'regional-snowfall-index_c\d+\.csv', listing)) if listing else ''), 'rsi.csv'))):
    if r['Region'] != 'National' and float(r['Category']) >= 1 and us(r['Start']).year >= 1948: rsi[(r['Storm_ID'])].append((r['Region'], int(float(r['Category'])), us(r['Start']), us(r['End'])))
for rows in rsi.values():
    if max(c for _, c, _, _ in rows) < 3: continue
    a, b = min(x[2] for x in rows), max(x[3] for x in rows); snow = sorted(([r, c] for r, c, _, _ in rows), key=lambda x: -x[1]); states = [s for r, _ in snow for s in REGIONS[r].split()]
    same = [s for s in storms if s['type'] in ('Snow', 'Cold') and s.get('cost') and s['from'] <= b and s['to'] >= a and set(s['states']) & set(states)]
    if same:
        for s in same: s['snow'] += [x for x in snow if x[0] not in [y[0] for y in s['snow']]]
        continue
    common = next((n for d, n in COMMON.items() if a <= D.date.fromisoformat(d) <= b), None)
    storms.append({'name': common or ' and '.join(r for r, c in snow if c == snow[0][1]).replace(' and ', ', ', max(0, sum(c == snow[0][1] for _, c in snow) - 2)) + ' snowstorm', 'type': 'Snow', 'from': a, 'to': b, 'states': states, 'snow': snow})

# ---- the site's own New England accounts
NE = {'ME', 'NH', 'VT', 'MA', 'RI', 'CT'}; AS = {'Wind': ('Severe', 'Snow', 'Tropical'), 'Ice': ('Snow',), 'Cold': ('Cold', 'Snow'), 'Flooding': ('Flooding', 'Severe'), 'Heat': ()}
for e in json.load(open(os.path.join(ROOT, 'stories/events.json'))):
    a, b = D.date.fromisoformat(e['from']), D.date.fromisoformat(e['to']); own = {'id': e['id'], 'text': e['text'], 'source': e['source'], 'credit': e['credit']}
    same = [s for s in storms if s['from'] <= b and s['to'] >= a and NE & set(s['states']) and s['type'] in AS.get(e['category'], (e['category'],)) and 'ne' not in s]
    print('New England:', e['name'], e['from'], '=', [s['name'] for s in same])
    if same:
        same[0]['ne'] = own
        if e['category'] == 'Snow' and not same[0].get('cost') and same[0]['name'].endswith(' snowstorm'): same[0]['name'] = re.sub('^The ', '', e['name'])
    else: storms.append({'name': re.sub('^The ', '', e['name']), 'type': e['category'], 'from': a, 'to': b, 'states': sorted(NE), 'snow': [], 'ne': own})

# ---- the airport to open in each state
cities = {c[0]: c for c in json.load(open(os.path.join(ROOT, 'country/map.json')))['cities']}
def network(st):
    return json.load(open(get(f'https://iem.weather.im/geojson/network/{st}_ASOS.geojson', f'net/{st}.json')))['features']
with ThreadPoolExecutor(6) as ex: nets = dict(zip(STATES[:52], ex.map(lambda s: network({'DC': 'VA', 'PR': 'PR'}.get(s, s)), STATES[:52])))
air = {}
for st, fs in nets.items():
    if st == 'DC': continue
    for f in fs:
        sid = f['id']; thr = (sid[1:] if len(sid) == 4 else sid) + 'thr'
        if st == 'PR' and sid not in ('TJSJ',) or st != 'PR' and thr not in cities: continue
        lon, lat = f['geometry']['coordinates'][:2]; y0 = int((f['properties'].get('archive_begin') or '2100')[:4])
        air[sid if len(sid) == 4 else 'K' + sid] = (st, lat, lon, y0, thr)
MAIN = dict(zip(STATES, 'KBHM PANC KPHX KLIT KSAC KDEN KBDL KILG KMCO KATL PHNL KBOI KORD KIND KDSM KICT KSDF KMSY KPWM KBWI KBOS KDTW KMSP KJAN KSTL KBIL KOMA KRNO KCON KEWR KABQ KALB KRDU KBIS KCMH KOKC KPDX KPIT KPVD KCAE KFSD KBNA KDFW KSLC KBTV KRIC KSEA KCRW KMKE KCYS KDCA TJSJ TJSJ PGUM'.split()))
def km(a, b, c, d):
    x = math.radians(d - b) * math.cos(math.radians((a + c) / 2)); return 6371 * math.hypot(x, math.radians(c - a))
def nearest(st, lat, lon, year, far=160):
    best = min(((km(lat, lon, v[1], v[2]), k) for k, v in air.items() if (v[0] == st or st == 'DC' and v[0] == 'VA') and v[3] <= year), default=(1e9, None))
    return best[1] if best[0] <= far else None
years = {y for s in storms if s['type'] in ('Severe', 'Flooding') for y in (s['from'].year, s['to'].year) if y >= 1980}
html = urllib.request.urlopen(N + 'pub/data/swdi/stormevents/csvfiles/', timeout=60).read().decode() if not os.path.exists(os.path.join(CACHE, 'se')) else ' '.join(os.listdir(os.path.join(CACHE, 'se')))
files = {}
for f in sorted(re.findall(r'StormEvents_details-ftp_v1\.0_d\d{4}_c\d+\.csv\.gz', html)): files[int(re.search(r'_d(\d{4})_', f)[1])] = f
WANT = {'Severe': {'Tornado', 'Thunderstorm Wind', 'Hail', 'High Wind'}, 'Flooding': {'Flood', 'Flash Flood', 'Debris Flow'}}
def money(s):
    m = re.fullmatch(r'([\d.]+)([KMBT]?)', s or ''); return float(m[1] or 0) * {'': 1, 'K': 1e3, 'M': 1e6, 'B': 1e9, 'T': 1e12}[m[2]] if m and m[1] != '.' else 0
def damage(y):
    path = get(N + 'pub/data/swdi/stormevents/csvfiles/' + files[y], 'se/' + files[y]); mine = [(i, s) for i, s in enumerate(storms) if s['type'] in WANT and s['from'].year <= y <= s['to'].year]; out = []
    with gzip.open(path, 'rt', encoding='utf8', errors='replace') as fh:
        for r in csv.DictReader(fh):
            st = NAMES.get(r['STATE'])
            if not st or not r['BEGIN_LAT'] or not r['BEGIN_LON']: continue
            d = D.date(int(r['BEGIN_YEARMONTH'][:4]), int(r['BEGIN_YEARMONTH'][4:]), int(r['BEGIN_DAY']))
            for i, s in mine:
                if s['from'] <= d <= s['to'] and st in s['states'] and r['EVENT_TYPE'] in WANT[s['type']]:
                    out.append((i, st, float(r['BEGIN_LAT']), float(r['BEGIN_LON']), 1 + money(r['DAMAGE_PROPERTY']) + 1e7 * int(r['DEATHS_DIRECT'] or 0)))
    return out
worst = collections.defaultdict(float)
with ThreadPoolExecutor(4) as ex:
    for rows in ex.map(damage, sorted(years & set(files))):
        for i, st, lat, lon, v in rows:
            a = nearest(st, lat, lon, storms[i]['from'].year)
            if a: worst[i, st, a] += v
at = collections.defaultdict(list)
for (i, st, a), v in worst.items(): at[i, st].append((v, a))
# hurricanes: the airport closest to the track while the storm was strongest nearby
tracks = collections.defaultdict(list)
with open(get(N + 'data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.since1980.list.v04r01.csv', 'ib.csv')) as fh:
    for r in csv.DictReader(fh):
        if r['BASIN'] in ('NA', 'EP', 'CP') and r['USA_WIND'].strip().isdigit(): tracks[r['NAME'].upper(), r['SEASON']].append((r['ISO_TIME'][:10], float(r['LAT']), float(r['LON']), int(r['USA_WIND'])))
for i, s in enumerate(storms):
    if s['type'] != 'Tropical': continue
    found = [t for w in re.findall(r'[A-Z][a-z]+', s['name']) for t in tracks.get((w.upper(), str(s['from'].year)), [])]
    if not found: print('No track:', s['name'], s['from'])
    lo, hi = str(s['from'] - D.timedelta(1)), str(s['to'] + D.timedelta(1))
    for st in s['states']:
        for k, v in air.items():
            if v[0] != st or v[3] > s['from'].year: continue
            score = max((w * math.exp(-km(v[1], v[2], la, lo2) / 80) for d, la, lo2, w in found if lo <= d <= hi), default=0)
            if score > 1: at[i, st].append((score, k))
# the most snow (or rain) a city measured
def measured(i):
    s = storms[i]; out = json.load(open(get('https://data.rcc-acis.org/MultiStnData', f"acis/{s['from']}_{s['to']}.json", {'sids': ','.join(cities), 'sdate': str(s['from']), 'edate': str(s['to'] + D.timedelta(1)), 'elems': [{'name': 'snow'}, {'name': 'pcpn'}], 'meta': 'sids'})))['data']; rows = {}
    num = lambda v: 0.0 if v in ('T', 'M', 'S') or not re.fullmatch(r'[\d.]+', v) else float(v)
    for c in out:
        thr = next((x.split()[0] for x in c['meta']['sids'] if x.split()[0] in cities), None)
        if thr: rows[thr] = [sum(num(d[j]) for d in c['data']) for j in (0, 1)]
    return i, rows
need = [i for i, s in enumerate(storms) if s['type'] in ('Snow', 'Ice', 'Flooding', 'Cold')]
back = {v[4]: k for k, v in air.items()}
with ThreadPoolExecutor(6) as ex:
    for i, rows in ex.map(measured, need):
        s = storms[i]; j = 0 if s['type'] == 'Snow' else 1
        if s['type'] == 'Snow' and max((v[0] for v in rows.values()), default=0) < 4: j = 1
        for st in s['states']:
            if at.get((i, st)) or s['type'] == 'Cold': continue
            at[i, st] = [(v[j], back[t]) for t, v in rows.items() if t in back and air[back[t]][0] == st and air[back[t]][3] <= s['from'].year and v[j] > 0]
        if s['snow'] and not s.get('cost'):  # the index rates regions, so keep the states where a ranked city had 3 inches
            s['states'] = [st for st in s['states'] if any(v[0] >= 3 for t, v in rows.items() if cities[t][2] == st)]
        if s['snow']:
            top = sorted(((v[0], t) for t, v in rows.items() if cities[t][2] in s['states']), reverse=True)[:3]
            s['most'] = [[cities[t][1], cities[t][2], round(v, 1)] for v, t in top if v >= 6]
out = []
for i, s in sorted(enumerate(storms), key=lambda x: (x[1]['from'], x[1]['name']), reverse=True):
    places = [(max(at[i, st])[1] if at.get((i, st)) else MAIN[st], st, max(at[i, st])[0] if at.get((i, st)) else 0) for st in s['states'] if st != 'VI']
    order = {st: -v for _, st, v in places}
    row = {'name': s['name'], 'type': s['type'], 'from': str(s['from']), 'to': str(s['to']), 'at': {st: a for a, st, _ in sorted(places, key=lambda p: (order[p[1]], p[1]))}}
    for k in ('deaths', 'cost', 'text', 'snow', 'most', 'ne'):
        if s.get(k) not in (None, [], ''): row[k] = s[k]
    out.append(row)
os.makedirs(os.path.join(ROOT, 'storms'), exist_ok=True)
with open(os.path.join(ROOT, 'storms/storms.json'), 'w') as f: f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]\n')
print(len(out), 'storms', collections.Counter(r['type'] for r in out), 'without text:', [(r['name'], r['from']) for r in out if r.get('cost') and 'text' not in r], 'main airport used:', sum(a == MAIN[s] for r in out for s, a in r['at'].items()), 'of', sum(len(r['at']) for r in out))
