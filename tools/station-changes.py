#!/usr/bin/env python3
"""Write then/stations.json: when each station's readings began at the present site, and NOAA's adjustment for later shifts.

NOAA compares every station with its neighbors and removes shifts the neighbors did not share (GHCN-Monthly version 4, about
90 MB to download). The adjustment is the adjusted minus the measured monthly mean, averaged over each year, in °F. NOAA
revises it as new months arrive, so run this again each January:  python3 tools/station-changes.py [folder with the two files]

Also writes then/network.json: the same adjustment for the NOAA record of every other U.S. airport, by NOAA's station number, as
{first year, [[years, value], ...], shifts}. No years are left out there, because moves before the airport are not known one by one.
"""
import datetime, io, json, pathlib, sys, tarfile, urllib.request

SOURCE = 'https://www.ncei.noaa.gov/pub/data/ghcn/v4/ghcnm.tavg.latest.%s.tar.gz'
NOAA = {'KALB': 'USW00014735', 'KBOI': 'USW00024131', 'KBOS': 'USW00014739', 'KBTV': 'USW00014742', 'KBVY': 'USW00054733',
        'KCON': 'USW00014745', 'KDAW': 'USW00054791', 'KDEN': 'USW00003017', 'KGSP': 'USW00003870', 'KLEB': 'USW00094765',
        'KMDW': 'USW00014819', 'KMHT': 'USW00014710', 'KMIA': 'USW00012839', 'KMLB': 'USW00012838', 'KPHX': 'USW00023183',
        'KORH': 'USW00094746', 'KPWM': 'USW00014764'}
# First day the city record used here is the station's own, found by matching the two day by day. `hi` and `lo` are the airport
# minus the earlier site over the days both reported.
MOVES = {'KALB': ['1938-06-01', 'the city office'], 'KBOI': ['1940-01-01', 'the city office'],
         'KBOS': ['1936-01-01', 'the city office'], 'KBTV': ['1943-06-04', 'the city office', 1.9, -1.7],
         'KCON': ['1941-05-01', 'the city office', .6, -4.2], 'KDEN': ['1995-03-01', 'Stapleton Airport'],
         'KGSP': ['1962-10-15', 'earlier sites in the area'], 'KMIA': ['1937-03-01', 'the city office'],
         'KMLB': ['2000-07-01', 'the Weather Service office 1.5 miles away', None, None, 'lows'],
         'KORH': ['1948-06-01', 'the city station', -2.6, .7],
         'KPHX': ['1953-10-01', 'the city office', .6, -3.2]}
# Midway's own readings begin here. NOAA's monthly record for it opens with the city office.
FIRST = {'KMDW': 1929}
# Pease has no adjusted record after 1970, so the average of its nearest long ones stands beside it.
REGION = {'KPSM': ['KBOS', 'KCON', 'KPWM']}
# Where to look instead when the record here is short, and the first full year on file there.
NEAR = {'KDAW': ['KPSM', 1957], 'KSFM': ['KPSM', 1957], 'KBVY': ['KBOS', 1936], 'K1P1': ['KLEB', 1949], 'KMHT': ['KCON', 1942]}
# Years left out without a documented move, and what a comparison with neighboring stations showed.
START = {'KMHT': 1998}
NOTES = {'KMHT': 'Readings before 1998 are left out. They have long gaps, and from 1990 to 1997 they ran 1 to 2°F warm against Concord.',
         'KPSM': 'No move is on record since 1957. Against nine neighboring stations, lows ran about 1°F warm from 1976 to 1990, '
                 'so those years look milder than they were.'}


def months(kind, folder, more=()):
    name = f'ghcnm.tavg.latest.{kind}.tar.gz'
    data = (pathlib.Path(folder) / name).read_bytes() if folder else urllib.request.urlopen(SOURCE % kind, timeout=300).read()
    ids, out = {**{v: v for v in more}, **{v: k for k, v in NOAA.items()}}, {}
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        file = next(m for m in tar if m.name.endswith('.dat'))
        for line in tar.extractfile(file):
            station = ids.get(line[:11].decode())
            if not station:
                continue
            line = line.decode()
            for m in range(12):
                value, flag = int(line[19 + 8 * m:24 + 8 * m]), line[25 + 8 * m]
                if value != -9999 and (kind == 'qcf' or flag == ' '):
                    out.setdefault(station, {})[int(line[11:15]) * 12 + m] = value / 100
    return out


def changes(own, measured, start):
    """Adjustment by year from `start`, and the months where it shifts. None when nothing is left to compare."""
    year = lambda t: t // 12
    gap = {t: (v - measured[t]) * 1.8 for t, v in own.items() if t in measured and year(t) >= start}
    by = {}
    for t, v in gap.items():
        by.setdefault(year(t), []).append(v)
    # A year needs half its months. NOAA leaves out stretches it could not settle.
    by = {y: round(sum(v) / len(v), 2) for y, v in by.items() if len(v) >= 6}
    if not by:
        return None
    # A shift starts where the adjustment first departs from the last value for the same calendar month.
    seen, moves = {}, []
    for t in sorted(gap):
        if t % 12 in seen and abs(gap[t] - seen[t % 12]) > .17:
            moves.append(t)
        seen[t % 12] = gap[t]
    shifts = [t for i, t in enumerate(moves) if not i or t - moves[i - 1] > 3]
    return {'adj': [by.get(y) for y in range(min(by), max(by) + 1)], 'first': min(by), 'shifts': [f'{year(t)}-{t % 12 + 1:02d}' for t in shifts]}


def network(adjusted, measured):
    """Every record that is not one of the named stations, with equal years in a row written once."""
    out = {}
    for station, own in adjusted.items():
        found = None if station in NOAA else changes(own, measured.get(station, {}), 1850)
        if found:
            runs = []
            for v in found['adj']:
                if runs and runs[-1][1] == v:
                    runs[-1][0] += 1
                else:
                    runs.append([1, v])
            out[station] = [found['first'], runs, found['shifts']]
    return dict(sorted(out.items()))


def airports():
    """NOAA station numbers of the U.S. airports in IEM's networks."""
    from concurrent.futures import ThreadPoolExecutor
    states = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR GU'.split()
    get = lambda st: json.load(urllib.request.urlopen(f'https://iem.weather.im/geojson/network/{st}_ASOS.geojson', timeout=120))['features']
    with ThreadPoolExecutor(6) as pool:
        found = {f['properties'].get(k) for fs in pool.map(get, states) for f in fs for k in ('ncei91', 'ncdc81')}
    stored = json.loads((pathlib.Path(__file__).resolve().parent.parent / 'airports' / 'index.json').read_text())['stations']
    return {i for i in found | {s['meta'].get('ghcn') for s in stored.values()} if i}


def build(adjusted, measured, today):
    stations, year = {}, lambda t: t // 12
    for station, own in adjusted.items():
        if station not in NOAA:
            continue
        moved = MOVES.get(station, [f'{FIRST.get(station, 1900)}-01-01'])[0]
        stations[station] = changes(own, measured[station], int(moved[:4]) + (moved[5:] != '01-01'))
    for station, move in MOVES.items():
        stations.setdefault(station, {})['moved'] = move
    for station, others in REGION.items():
        parts = []
        for other in others:
            full = {y: sum(adjusted[other][y * 12 + m] for m in range(12)) / 12 * 1.8 for y in range(1936, today.year + 1)
                    if all(y * 12 + m in adjusted[other] for m in range(12))}
            base = [v for y, v in full.items() if 1991 <= y <= 2020]
            parts.append({y: v - sum(base) / len(base) for y, v in full.items()})
        years = [y for y in range(1936, today.year + 1) if sum(y in p for p in parts) >= 2]
        mean = {y: [p[y] for p in parts if y in p] for y in years}
        stations.setdefault(station, {})['region'] = {
            'of': others, 'first': years[0],
            'anom': [round(sum(mean[y]) / len(mean[y]), 2) if y in mean else None for y in range(years[0], years[-1] + 1)]}
    for field, values in (('near', NEAR), ('start', START), ('note', NOTES)):
        for station, value in values.items():
            stations.setdefault(station, {})[field] = value
    last = max(max(v) for k, v in adjusted.items() if k in NOAA)
    return {'made': str(today), 'through': f'{year(last)}-{last % 12 + 1:02d}', 'stations': dict(sorted(stations.items()))}


if __name__ == '__main__':
    folder = sys.argv[1] if len(sys.argv) > 1 else None
    more = airports()
    adjusted, measured = months('qcf', folder, more), months('qcu', folder, more)
    result = build(adjusted, measured, datetime.date.today())
    target = pathlib.Path(__file__).resolve().parent.parent / 'then' / 'stations.json'
    target.write_text(json.dumps(result, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf-8')
    print(target, target.stat().st_size, 'bytes;', len(result['stations']), 'stations through', result['through'])
    wide = network(adjusted, measured)
    target = target.with_name('network.json')
    target.write_text('{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in wide.items()) + '\n}\n', encoding='utf-8')
    print(target, target.stat().st_size, 'bytes;', len(wide), 'of', len(more), 'airport records')
