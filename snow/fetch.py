"""Every U.S. and Canadian observer's daily snowfall (or snow depth) since July 1930, from NOAA's GHCN-Daily on Amazon.

    python3 snow/fetch.py STORE [SNOW|SNWD]

Writes STORE/stations.json, STORE/value.i16 and STORE/dry.i8 for snow/pick.cjs. Values that failed NOAA's quality checks
are left out. NOAA rebuilds the files each day. Years already in STORE/years are read again only when NOAA's copy has
changed size, so a repeat run is quick. Needs pyarrow.
"""
import io, json, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path
import numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq

HOST = 'https://noaa-ghcn-pds.s3.amazonaws.com/'
FIRST = 1930                                   # July 1 of this year is day 0
DAY0 = np.datetime64(f'{FIRST}-07-01')
MISSING, TRACE = -1, -2                        # value.i16 holds millimeters otherwise


def get(url):
    for k in range(5):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read()
        except Exception:
            if k == 4:
                raise
            time.sleep(2 ** k)


def listing(year, element):
    x = get(f'{HOST}?list-type=2&prefix=' + urllib.parse.quote(f'parquet/by_year/YEAR={year}/ELEMENT={element}/')).decode()
    if '<IsTruncated>true' in x:
        raise RuntimeError('More files than one listing holds')
    return re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', x)


def rows(year, element, keep):
    """Station, day number, value and trace mark, for the readings that passed NOAA's checks."""
    home, files = keep / f'{element}-{year}.npz', listing(year, element)
    mark = str(sum(int(s) for _, s in files)) + ':' + str(len(files))
    if home.exists():
        with np.load(home) as z:
            if str(z['mark']) == mark:
                return
    ids, days, vals, trace = [], [], [], []
    for key, _ in files:
        t = pq.read_table(io.BytesIO(get(HOST + urllib.parse.quote(key))), columns=['ID', 'DATE', 'DATA_VALUE', 'M_FLAG', 'Q_FLAG'])
        t = t.filter(pc.and_(pc.is_in(pc.utf8_slice_codeunits(t['ID'], 0, 2), value_set=pa.array(['US', 'CA'])), pc.is_null(t['Q_FLAG'])))
        ids.append(t['ID'].to_numpy().astype('S11'))
        d = t['DATE'].to_numpy().astype('i4')                          # 19900131
        days.append(((d // 10000 - 1970).astype('datetime64[Y]').astype('datetime64[M]') + (d // 100 % 100 - 1)).astype('datetime64[D]') + (d % 100 - 1))
        vals.append(t['DATA_VALUE'].to_numpy().astype('i4'))
        trace.append(pc.fill_null(pc.equal(t['M_FLAG'], 'T'), False).to_numpy().astype(bool))
    # A total for several days (MDSF, number of days in DASF) sits on the last of them. The days before it count as 0.
    if element == 'SNOW':
        part = {}
        for e in ('MDSF', 'DASF'):
            for key, _ in listing(year, e):
                for r in pq.read_table(io.BytesIO(get(HOST + urllib.parse.quote(key))), columns=['ID', 'DATE', 'DATA_VALUE', 'Q_FLAG']).to_pylist():
                    if r['ID'][:2] in ('US', 'CA') and not r['Q_FLAG']:
                        part.setdefault((r['ID'], str(r['DATE'])), {})[e] = r['DATA_VALUE']
        for (sid, d), r in part.items():
            if 'MDSF' in r:
                end = np.datetime64(f'{d[:4]}-{d[4:6]}-{d[6:]}')
                n = min(max(r.get('DASF', 1), 1), 30)
                ids.append(np.full(n, sid, 'S11')), days.append(end - np.arange(n)), vals.append(np.array([r['MDSF']] + [0] * (n - 1), 'i4')), trace.append(np.zeros(n, bool))
    if ids:
        i, d, v, tr = map(np.concatenate, (ids, days, vals, trace))
    else:
        i, d, v, tr = np.array([], 'S11'), np.array([], 'datetime64[D]'), np.array([], 'i4'), np.array([], bool)
    n = (d - DAY0).astype('i4')
    ok = (n >= 0) & (v >= 0)
    who, k = np.unique(i[ok], return_inverse=True)
    np.savez(home, mark=np.array(mark), who=who, k=k.astype('i4'), day=n[ok], v=np.minimum(v[ok], 32000).astype('i2'), t=tr[ok])


def job(a):
    try:
        rows(*a)
    except Exception as e:
        return f'{a[1]} {a[0]}: {e}'


def main(store, element='SNOW'):
    store = Path(store)
    keep = store / 'years'
    keep.mkdir(parents=True, exist_ok=True)
    years = range(FIRST, date.today().year + 1)
    with ProcessPoolExecutor(4) as pool:
        bad = [e for e in pool.map(job, [(y, e, keep) for y in years for e in (element, 'PRCP')]) if e]
    if bad:
        raise SystemExit('Not read: ' + '; '.join(bad))
    load = lambda e, y: np.load(keep / f'{e}-{y}.npz')
    names = np.unique(np.concatenate([load(element, y)['who'] for y in years]))
    lo, hi = np.full(len(names), 10 ** 6), np.full(len(names), -1)
    for y in years:
        z = load(element, y)
        k = np.searchsorted(names, z['who'])[z['k']]
        np.minimum.at(lo, k, z['day'])
        np.maximum.at(hi, k, z['day'])
    size = hi - lo + 1
    at = np.concatenate([[0], np.cumsum(size)])
    value, dry = np.full(at[-1], MISSING, 'i2'), np.full(at[-1], -1, 'i1')
    for y in years:
        z = load(element, y)
        k = np.searchsorted(names, z['who'])[z['k']]
        value[at[k] + z['day'] - lo[k]] = np.where(z['t'], TRACE, z['v'])
        z = load('PRCP', y)
        w = np.minimum(np.searchsorted(names, z['who']), len(names) - 1)
        k = w[z['k']]
        o = z['day'] - lo[k]
        ok = (names[w] == z['who'])[z['k']] & (o >= 0) & (o < size[k])
        dry[(at[k] + o)[ok]] = ((z['v'] == 0) & ~z['t'])[ok]          # 1 no precipitation, 0 some, -1 not reported
    place = {}
    for line in get(HOST + 'ghcnd-stations.txt').decode('latin-1').splitlines():
        if line[:2] in ('US', 'CA'):
            m = float(line[31:37])
            place[line[:11]] = [float(line[12:20]), float(line[21:30]), None if m < -900 else round(m * 3.28084), line[41:71].strip(), line[38:40]]
    out = [[n.decode(), *place.get(n.decode(), [None, None, None, '', '']), int(lo[i]), int(size[i]), int(at[i])] for i, n in enumerate(names)]
    value.tofile(store / 'value.i16')
    dry.tofile(store / 'dry.i8')
    (store / 'stations.json').write_text(json.dumps({'element': element, 'first': f'{FIRST}-07-01', 'last': str(DAY0 + int(hi.max())), 'stations': out}))
    print(len(names), 'observers,', at[-1], 'days, through', DAY0 + int(hi.max()))


if __name__ == '__main__':
    main(*sys.argv[1:])
