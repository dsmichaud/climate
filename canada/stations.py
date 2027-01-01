"""Which Environment Canada stations belong to each Canadian airport on the site. Writes canada/stations.json.

    python3 canada/stations.py

Run it when Canadian stations are added to the site, and each summer. It needs only the network.

own     Environment Canada's numbers for the airport's daily record, best first. An airport got a new number when it
        changed hands (mostly 2011 to 2013), and an automatic station often stands beside it.
gauges  stations with hourly reports within REACH km, nearest first. build.py keeps those that measure precipitation.
"""
import json, math, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIST = 'https://api.weather.gc.ca/collections/climate-stations/items?f=json&limit=10000&skipGeometry=true'
REACH = 25          # km to an hourly gauge
OWN, NAMED = 3, 6   # km to the airport's own daily record, and to one with the airport's letters
RISE = 150          # m of height between an airport and its gauge


def degrees(v):
    v, sign = abs(int(v)), -1 if int(v) < 0 else 1      # 510633000 is 51 degrees 06 minutes 33.000 seconds
    return sign * (v // 10 ** 7 + v // 10 ** 5 % 100 / 60 + v % 10 ** 5 / 3.6e6)


def km(a, b):
    return 111.2 * math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0])))


def airports():
    nets = json.loads(re.search(r'id="stn-index">([^<]*)<', (ROOT / 'index.html').read_text()).group(1))['nets']
    text = (ROOT / 'world-stations.js').read_text()
    world = json.loads(text[text.index('{'):text.rindex('}') + 1])['nets']
    out = {}
    for net, rows in list(nets.items()) + list(world.items()):
        if re.fullmatch(r'CA_.._ASOS', net):
            for r in rows:
                out.setdefault(r[0], dict(id=r[0], name=r[1], prov=r[2], at=(r[3], r[4]), elev=r[5], y0=r[6], y1=r[7]))
    return out


def height(s):
    try:
        return float(s['ELEVATION'])
    except (TypeError, ValueError):
        return None


def main():
    with urllib.request.urlopen(LIST, timeout=120) as r:
        d = json.load(r)
    rows = [f['properties'] for f in d['features']]
    if len(rows) < 8000 or len(rows) != d['numberMatched']:
        sys.exit(f'Only {len(rows)} of {d["numberMatched"]} stations came')
    for s in rows:
        s['at'], s['up'] = (degrees(s['LATITUDE']), degrees(s['LONGITUDE'])), height(s)
    out = {}
    for a in airports().values():
        near = sorted(((km(a['at'], s['at']), s) for s in rows if abs(a['at'][0] - s['at'][0]) < .5), key=lambda x: x[0])
        level = lambda s, by: s['up'] is None or a['elev'] is None or abs(s['up'] - a['elev']) <= by
        own = []
        for d, s in near:
            named = a['id'][0] == 'C' and s['TC_IDENTIFIER'] == a['id'][1:]
            if s['DLY_FIRST_DATE'] and d <= (NAMED if named else OWN) and level(s, 60):
                own.append((not named, round(d), -int(s['DLY_LAST_DATE'][:4]), s['CLIMATE_IDENTIFIER'], s['STATION_NAME'], round(d, 1)))
        gauges = [[s['CLIMATE_IDENTIFIER'], s['STATION_NAME'], round(d, 1), int(s['HLY_FIRST_DATE'][:4]), int(s['HLY_LAST_DATE'][:4])]
                  for d, s in near if d <= REACH and s['HLY_FIRST_DATE'] and s['HLY_LAST_DATE'] >= '2003' and level(s, RISE)]
        own = [[i, n, d] for *_, i, n, d in sorted(own)]
        if own or gauges:
            out[a['id']] = dict(name=a['name'], prov=a['prov'], lat=a['at'][0], lon=a['at'][1], elev=a['elev'], y0=a['y0'], own=own, gauges=gauges)
    path = ROOT / 'canada' / 'stations.json'
    path.write_text('{\n' + ',\n'.join(f'{json.dumps(k)}:{json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in sorted(out.items())) + '\n}\n')
    print(len(out), 'of', len(airports()), 'stations;', sum(bool(v['own']) for v in out.values()), 'with a daily record;',
          len({g[0] for v in out.values() for g in v['gauges']}), 'hourly stations to look at')


if __name__ == '__main__':
    main()
