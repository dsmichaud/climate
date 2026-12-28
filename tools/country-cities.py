"""Builds country/map.json: the U.S. cities ranked each night, where they sit on the map, and the state outlines.
Run it when NOAA's regional climate centers add or drop a city, then read the diff before committing.
    python3 tools/country-cities.py
Every city is a ThreadEx area series (IDs ending in "thr"), which joins the city's official sites into one record."""
import json, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
REGIONS = {
    'Northeast': 'ME NH VT MA RI CT NY NJ PA DE MD DC',
    'Southeast': 'VA WV KY TN NC SC GA FL AL MS',
    'Midwest': 'OH MI IN IL WI MN IA MO',
    'Plains and Texas': 'ND SD NE KS OK TX AR LA',
    'West': 'MT ID WY CO NM AZ UT NV WA OR CA',
    'Alaska': 'AK',
    'Hawaii': 'HI',
}
REGION = {s: r for r, states in REGIONS.items() for s in states.split()}
# Where NOAA's name is an airport's, an abbreviation or out of date.
NAMES = {
    'ANJthr': 'Sault Ste. Marie', 'AUSthr': 'Austin airport', 'AVPthr': 'Scranton', 'BRWthr': 'Utqiaġvik (Barrow)', 'BURthr': 'Burbank', 'CQTthr': 'Los Angeles, downtown',
    'CXMthr': 'Charleston, downtown', 'DEQthr': 'De Queen', 'DMHthr': 'Baltimore, downtown', 'IADthr': 'Dulles Airport',
    'JFKthr': 'New York, Kennedy Airport', 'LAXthr': 'Los Angeles airport', 'LGAthr': 'New York, LaGuardia', 'MCGthr': 'McGrath',
    'MDTthr': 'Harrisburg', 'MQEthr': 'Milton (Blue Hill)', 'MQTthr': 'Marquette', 'MSPthr': 'Minneapolis–St. Paul', 'NYCthr': 'New York, Central Park',
    'OMAthr': 'Omaha', 'PFIP1thr': 'Philadelphia, downtown', 'PGWO3thr': 'Portland, downtown', 'SEAthr': 'Seattle-Tacoma Airport',
    'SEWthr': 'Seattle', 'SFOthr': 'San Francisco airport', 'SNPthr': 'St. Paul Island', 'STCthr': 'St. Cloud', 'STLthr': 'St. Louis',
    'TVRthr': 'Vicksburg-Tallulah', 'UNRS2thr': 'Rapid City, downtown', '55Nthr': 'Atlantic City, marina',
}
EMPTY = {'SMTC1thr'}         # listed for Sacramento downtown, with no data
# Series whose code is not also a station's: the town itself, longitude then latitude.
PLACES = {'AGYthr': [-135.31, 59.46], 'LMTthr': [-121.78, 42.22], 'WDSR1thr': [-82.04, 34.74]}


def ask(body):
    req = urllib.request.Request('https://data.rcc-acis.org/StnMeta', json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req, timeout=60)).get('meta', [])


def albers(lat1, lat2, lat0, lon0):
    a, b, c = (math.radians(x) for x in (lat1, lat2, lat0))
    n = (math.sin(a) + math.sin(b)) / 2
    k = math.cos(a) ** 2 + 2 * n * math.sin(a)
    r0 = math.sqrt(k - 2 * n * math.sin(c)) / n

    def at(lon, lat):
        if lon > 0:
            lon -= 360          # the Aleutians past the date line
        r, t = math.sqrt(k - 2 * n * math.sin(math.radians(lat))) / n, n * math.radians(lon - lon0)
        return r * math.sin(t), r0 - r * math.cos(t)       # y grows upward
    return at


MAIN, ALASKA, HAWAII = albers(29.5, 45.5, 37.5, -96), albers(55, 65, 50, -154), albers(8, 18, 20, -157)


def place(state, lon, lat):
    """Position on a map 1000 wide and 640 high, with Alaska and Hawaii drawn at the lower left."""
    at, scale, x0, y0 = {'AK': (ALASKA, 365, 137, 612), 'HI': (HAWAII, 1250, 305, 595)}.get(state, (MAIN, 1255, 502, 335))
    x, y = at(lon, lat)
    return round(x0 + x * scale, 1), round(y0 - y * scale, 1)


def outlines():
    paths = []
    for f in json.load(open(os.path.join(ROOT, 'atlas', 'states.json')))['features']:
        name, g = f['properties']['name'], f['geometry']
        if name == 'Puerto Rico':
            continue
        state = {'Alaska': 'AK', 'Hawaii': 'HI'}.get(name, '')
        for poly in [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']:
            for ring in poly:
                pts = []
                for lon, lat in ring:
                    p = place(state, lon, lat)
                    if not pts or abs(p[0] - pts[-1][0]) + abs(p[1] - pts[-1][1]) >= .8:
                        pts.append(p)
                if len(pts) > 2:
                    paths.append('M' + 'L'.join(f'{x:g} {y:g}' for x, y in pts) + 'Z')
    return ''.join(paths)


def main():
    with ThreadPoolExecutor(6) as pool:
        found = [m for part in pool.map(lambda s: ask({'state': s, 'meta': ['name', 'state', 'sids']}), REGION) for m in part]
    cities = {}
    for m in found:
        for sid in m['sids']:
            if sid.endswith('thr 9') and sid[:-2] not in EMPTY:
                cities[sid[:-2]] = m
    codes = [sid[:-3] for sid in cities]
    where = {}
    for i in range(0, len(codes), 100):
        for m in ask({'sids': codes[i:i + 100], 'meta': ['ll', 'sids']}):
            for s in m['sids']:
                code, kind = s.split(' ')
                if kind in '37' and m.get('ll'):
                    where.setdefault(code + 'thr', m['ll'])
    rows = []
    for sid, m in cities.items():
        ll = PLACES.get(sid) or where.get(sid)
        if not ll:
            raise SystemExit(f'No position for {sid} {m["name"]}: add it to PLACES')
        rows.append([sid, NAMES.get(sid) or m['name'].removesuffix(' Area'), m['state'], REGION[m['state']], *place(m['state'], *ll)])
    rows.sort(key=lambda r: (r[2], r[1]))
    with open(os.path.join(ROOT, 'country', 'map.json'), 'w', encoding='utf-8') as f:
        f.write('{"width":1000,"height":640,"cities":[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows))
        f.write('\n],\n"outline":' + json.dumps(outlines()) + '}\n')
    print(len(rows), 'cities')


if __name__ == '__main__':
    main()
