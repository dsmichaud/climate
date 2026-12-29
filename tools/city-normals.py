"""Builds city/normals.json.gz: NOAA's official 1991-2020 normals for the U.S. cities in country/map.json.

    python3 tools/city-normals.py

By month: average high and low (F), precipitation and snowfall (inches). By day, February 29 included: the normal high and
low. They change once in ten years, so run this only when the list of cities does. A missing value is null.
"""
import gzip, json, os, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def ask(sids, start, end, elems):
    body = json.dumps({'sids': sids, 'sdate': start, 'edate': end, 'elems': elems, 'meta': ['sids']}).encode()
    req = urllib.request.Request('https://data.rcc-acis.org/MultiStnData', body, {'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        out = {}
        for s in json.load(r)['data']:
            for sid in (x.split()[0] for x in s['meta']['sids']):
                if sid in sids:
                    out[sid] = s['data']
        return out


def number(v):
    if v == 'T':
        return 0
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return int(x) if x == int(x) else x


def columns(rows):
    return [[number(v) for v in c] for c in zip(*rows)]


def main():
    with open(os.path.join(ROOT, 'country', 'map.json'), encoding='utf-8') as f:
        ids = [c[0] for c in json.load(f)['cities']]
    by_month = [{'name': n, 'interval': 'mly', 'duration': 'mly', 'reduce': r, 'normal': '1'}
                for n, r in (('maxt', 'mean'), ('mint', 'mean'), ('pcpn', 'sum'), ('snow', 'sum'))]
    by_day = [{'name': n, 'normal': '1'} for n in ('maxt', 'mint')]
    out = {}
    for i in range(0, len(ids), 100):
        group = ids[i:i + 100]
        months, days = ask(group, '2020-01', '2020-12', by_month), ask(group, '2020-01-01', '2020-12-31', by_day)
        for sid in group:
            if sid in months and sid in days:
                m, d = columns(months[sid]), columns(days[sid])
                assert len(m[0]) == 12 and len(d[0]) == 366, sid
                if any(v is not None for c in m + d for v in c):
                    out[sid] = {'months': m, 'days': d}
    assert len(out) > len(ids) * .9, 'too few cities in the reply'
    with open(os.path.join(ROOT, 'city', 'normals.json.gz'), 'wb') as f:
        f.write(gzip.compress(json.dumps({'version': 1, 'from': 1991, 'to': 2020, 'cities': out}, separators=(',', ':')).encode(), 9, mtime=0))
    print(len(out), 'of', len(ids), 'cities. None for', ', '.join(s for s in ids if s not in out))


if __name__ == '__main__':
    main()
