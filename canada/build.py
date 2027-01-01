"""Environment Canada's hourly precipitation and daily record for each Canadian airport on the site.

    python3 canada/build.py STATE OUT [CYYZ,CYUL,...]

canada/stations.json says which stations may serve each airport. STATE keeps every gauge's hours between runs, so only the
first run is long (over an hour). OUT gets ID.json.gz for each airport, index.json for the pages and report.json for people.
Rules and evidence: canada/README.md. Needs numpy.
"""
import gzip, hashlib, io, json, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import numpy as np

API = 'https://api.weather.gc.ca/collections/'
NOAA = 'https://noaa-ghcn-pds.s3.amazonaws.com/csv.gz/by_station/CAN0%s.csv.gz'
FIRST = 2003                                            # no gauge here reports by the hour before it
T0 = np.datetime64(f'{FIRST}-01-01T00', 'h')            # hour 0 of every gauge
NONE = -1                                               # hours hold tenths of a millimeter
PROVINCES = 'AB BC MB NB NL NS NT NU ON PE QC SK YT'.split()
THREADS = 6
ELEMENTS = ['tmax', 'tmin', 'prcp', 'snow', 'snwd']     # tenths of a degree C, tenths of a mm, mm, mm
TRACE = -1                                              # in prcp and snow
AT = 3                                                  # km: a gauge this close is at the airport


def get(url, tries=5):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept-Encoding': 'gzip', 'User-Agent': 'station-climate'}), timeout=120) as r:
                b = r.read()
                return gzip.decompress(b) if r.headers.get('Content-Encoding') == 'gzip' else b
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if k == tries - 1:
                raise
        except Exception:
            if k == tries - 1:
                raise
        time.sleep(3 * 2 ** k)


def items(collection, **q):
    """Every record that matches. Ask for few enough: the service gives 10,000 at most, and its pages have no fixed order."""
    d = json.loads(get(API + collection + '/items?' + urllib.parse.urlencode(dict(q, f='json', skipGeometry='true', limit=10000))))
    if d['numberMatched'] > len(d['features']):
        raise RuntimeError(f'{len(d["features"])} of {d["numberMatched"]} records came for {q}')
    return [f['properties'] for f in d['features']]


def lately(collection, today, days, step, properties):
    """The last days from every province, as lists of records."""
    jobs = [(p, today - timedelta(days=k + step - 1), today - timedelta(days=k)) for p in PROVINCES for k in range(0, days, step)]
    with ThreadPoolExecutor(THREADS) as ex:
        yield from ex.map(lambda j: items(collection, PROVINCE_CODE=j[0], datetime=f'{j[1]}/{j[2]}', properties=properties), jobs)


def at_hour(h):
    return T0 + np.timedelta64(int(h), 'h')


def index_of(utc):
    return int((np.datetime64(utc[:13], 'h') - T0).astype(int))


# ---------- gauges ----------
class Gauge:
    def __init__(self, sid, home):
        self.sid, self.path = sid, home / f'{sid}.npz'
        self.years, self.mm = {}, np.full(0, NONE, 'i2')
        if self.path.exists():
            with np.load(self.path) as z:
                self.mm, self.years = z['mm'], json.loads(str(z['years']))

    def put(self, rows):
        for r in rows:
            v, h = r.get('PRECIP_AMOUNT'), index_of(r['UTC_DATE'])
            if v is None or h < 0 or v < 0:
                continue
            if h >= len(self.mm):
                self.mm = np.concatenate([self.mm, np.full(h + 1 - len(self.mm), NONE, 'i2')])
            self.mm[h] = min(32000, round(v * 10))

    def save(self):
        np.savez_compressed(self.path, mm=self.mm, years=json.dumps(self.years))


def due(sid, year, read, today):
    """Whether a year has to be read: never read, or not final (March of the next year) and last read a week ago."""
    if not read:
        return True
    at = date.fromisoformat(read)
    if at >= date(year + 1, 3, 1):
        return False
    return (today - at).days >= 7 + int(hashlib.md5(sid.encode()).hexdigest(), 16) % 3      # spread over days


def find(ids, state, today):
    """The years in which each station reported precipitation by the hour, from four sample days a year."""
    home = state / 'found.json'
    seen = json.loads(home.read_text()) if home.exists() else {}
    jobs = [(p, y) for y in range(FIRST, today.year + 1) for p in PROVINCES if y >= today.year - 1 or f'{p}{y}' not in seen]

    def look(job):
        p, y = job
        got = set()
        days = [date(y, m, 12) for m in (1, 4, 7, 10)]
        if y >= today.year - 1:
            days += [today - timedelta(days=k) for k in (2, 9) if (today - timedelta(days=k)).year == y]
        for d in days:
            if d < today:
                got |= {r['CLIMATE_IDENTIFIER'] for r in items('climate-hourly', PROVINCE_CODE=p, datetime=d.isoformat(), properties='CLIMATE_IDENTIFIER,PRECIP_AMOUNT') if r.get('PRECIP_AMOUNT') is not None}
        return f'{p}{y}', sorted(got)
    with ThreadPoolExecutor(THREADS) as ex:
        seen.update(ex.map(look, jobs))
    home.write_text(json.dumps(seen))
    out = {}
    for k, v in seen.items():
        for i in v:
            if i in ids:
                out.setdefault(i, set()).add(int(k[2:]))
    return out


def read_gauges(ids, state, today):
    home = state / 'gauges'
    home.mkdir(parents=True, exist_ok=True)
    G = {i: Gauge(i, home) for i in ids}
    years = find(ids, state, today)
    # A gauge can start or stop between the sample days, so the years beside a year with reports are read too.
    jobs = [(i, y) for i, ys in years.items() for y in sorted({k for y in ys for k in (y - 1, y, y + 1)}) if FIRST <= y <= today.year and due(i, y, G[i].years.get(str(y)), today)]
    print(len(years), 'gauges;', len(jobs), 'years to read', flush=True)

    def year(job):
        i, y = job
        return i, y, items('climate-hourly', CLIMATE_IDENTIFIER=i, LOCAL_YEAR=y, properties='UTC_DATE,PRECIP_AMOUNT')
    with ThreadPoolExecutor(THREADS) as ex:
        for n, (i, y, rows) in enumerate(ex.map(year, sorted(jobs)), 1):
            G[i].put(rows)
            G[i].years[str(y)] = today.isoformat()
            G[i].save()
            if n % 500 == 0:
                print(n, 'years read', flush=True)
    # the last days, for everyone
    for rows in lately('climate-hourly', today, 8, 2, 'CLIMATE_IDENTIFIER,UTC_DATE,PRECIP_AMOUNT'):
        by = {}
        for r in rows:
            if r['CLIMATE_IDENTIFIER'] in G and r.get('PRECIP_AMOUNT') is not None:
                by.setdefault(r['CLIMATE_IDENTIFIER'], []).append(r)
        for i, x in by.items():
            G[i].put(x)
    for i in years:
        G[i].save()
    return {i: G[i] for i in years if (G[i].mm >= 0).any()}


# ---------- daily records ----------
def noaa(sid):
    """{element: {date: value}} from NOAA's copy, without values that failed its checks."""
    b = get(NOAA % sid)
    out = {e: {} for e in ELEMENTS}
    if b:
        for line in gzip.decompress(b).decode().splitlines():
            f = line.split(',')
            e = f[2].lower()
            if e in out and not f[5]:
                out[e][f'{f[1][:4]}-{f[1][4:6]}-{f[1][6:]}'] = TRACE if f[4] == 'T' and e in ('prcp', 'snow') else int(f[3])
    return out


def newest(ids, today):
    """Environment Canada's last days, which NOAA gets about four days later."""
    names = dict(tmax=('MAX_TEMPERATURE', 10), tmin=('MIN_TEMPERATURE', 10), prcp=('TOTAL_PRECIPITATION', 10), snow=('TOTAL_SNOW', 10), snwd=('SNOW_ON_GROUND', 10))
    out = {}
    ask = ','.join(['CLIMATE_IDENTIFIER', 'LOCAL_DATE'] + [k for n, _ in names.values() for k in (n, n + '_FLAG')])
    for rows in lately('climate-daily', today, 12, 4, ask):
        for r in rows:
            if r['CLIMATE_IDENTIFIER'] in ids:
                for e, (n, k) in names.items():
                    if r.get(n) is not None:
                        out.setdefault(r['CLIMATE_IDENTIFIER'], {}).setdefault(e, {})[r['LOCAL_DATE'][:10]] = TRACE if r.get(n + '_FLAG') == 'T' and e in ('prcp', 'snow') else round(r[n] * k)
    return out


def join(records, since, until):
    """One daily record from several. Each month of each element comes from the first that has nine days in ten, or else the
    fullest, so a month is never a mixture."""
    out = {}
    for e in ELEMENTS:
        by = []
        for rec in records:
            m = {}
            for d, v in rec.get(e, {}).items():
                if since <= d <= until:
                    m.setdefault(d[:7], {})[d] = v
            by.append(m)
        out[e] = {}
        for month in set().union(*by) if by else ():
            y, k = int(month[:4]), int(month[5:])
            days = ((date(y + k // 12, k % 12 + 1, 1)) - date(y, k, 1)).days
            if month == until[:7]:
                days = int(until[8:])
            have = [m.get(month, {}) for m in by]
            out[e].update(next((h for h in have if len(h) >= .9 * days), max(have, key=len)))
    return out


# ---------- checks ----------
def screen(mm, ref):
    """Hours that the day's total contradicts are taken out. Days end at 06 UTC, as Environment Canada's do.
    ref: {date: tenths of mm}. Returns the cleaned hours and [[date, hour's or day's amount, total, why]]."""
    mm, out = mm.copy(), []
    lost = mm > 1500                                    # nobody in Canada has measured 150 mm in an hour at a gauge like these
    for h in np.flatnonzero(lost):
        out.append([str(at_hour(h - 7).astype('M8[D]')), mm[h] / 10, None, 'hour'])
    mm[lost] = NONE
    n = (len(mm) - 7) // 24                             # the hour ending 07 UTC is the first of a day
    if n <= 0:
        return mm, out
    day = mm[7:7 + n * 24].reshape(n, 24)               # a view, so changes reach mm
    good = day >= 0
    start = T0.astype('M8[D]')
    for d in range(n):
        key, row, ok = str(start + np.timedelta64(int(d), 'D')), day[d], good[d]
        if not ok.any():
            continue
        r, total, top = ref.get(key), int(row[ok].sum()), int(row.max())
        r = None if r is None else max(0, r)
        for h in np.flatnonzero(row >= 250):
            if (r is None and row[h] > (500 if '05' <= key[5:7] <= '10' else 250)) or (r is not None and r < .6 * row[h]):
                out.append([key, row[h] / 10, None if r is None else r / 10, 'hour'])
                row[h] = NONE
        ok = row >= 0
        total = int(row[ok].sum())
        if r is None:
            if total > 2000:
                out.append([key, total / 10, None, 'day too wet'])
                row[:] = NONE
            continue
        if total > 3 * r + 150:
            out.append([key, total / 10, r / 10, 'day too wet'])
            row[:] = NONE
        elif ok.sum() >= 18 and r >= 150 and total < r / 4:
            out.append([key, total / 10, r / 10, 'day too dry'])
            row[:] = NONE
    # A month is left out when the gauge kept failing, or when its days add up to far more or less than the official ones.
    # So is a year, which catches gauges that read half of the rain, or nothing at all in a dry place.
    bad, has, want = {}, {}, {}
    for key, *_, why in out:
        if why == 'hour':
            bad[key[:7]] = bad.get(key[:7], 0) + 1
    for d in range(n):
        key = str(start + np.timedelta64(d, 'D'))
        if key in ref and (day[d] >= 0).sum() >= 22:
            m = key[:7]
            has.setdefault(m, []).append(int(day[d][day[d] >= 0].sum()))
            want.setdefault(m, []).append(max(0, ref[key]))
    def drop(first, months, a, b, why):
        out.append([first, a / 10, b / 10, why])
        i, j = (int((np.datetime64(f'{first[:4]}-{first[5:7] or "01"}', 'M') + np.timedelta64(k, 'M')).astype('M8[D]').astype(int) - start.astype(int)) for k in (0, months))
        mm[max(0, i * 24 + 7):j * 24 + 7] = NONE

    years = {}
    for m in sorted(set(bad) | set(has)):
        a, b, n = sum(has.get(m, [])), sum(want.get(m, [])), len(has.get(m, []))
        if bad.get(m, 0) > 10 or n >= 15 and (abs(a - b) > 250 and not .5 <= a / max(b, 1) <= 1.6 or not a and b >= 100):
            drop(m, 1, a, b, 'month')
        else:
            years.setdefault(m[:4], []).append((a, b, n))
    for y, x in sorted(years.items()):
        a, b, n = map(sum, zip(*x))
        if n >= 60 and abs(a - b) > 300 and not .6 <= a / max(b, 1) <= 1.6:
            drop(y, 12, a, b, 'year')
    return mm, out


def low(mm, other):
    """Years in which the gauge caught under 0.6 of what another record at the airport has. Its own daily totals cannot show
    that. Nothing is taken out when it has more, because the usual fault is to miss some. Changes mm."""
    n, out, start = (len(mm) - 7) // 24, [], T0.astype('M8[D]')
    day = mm[7:7 + n * 24].reshape(n, 24)
    full, total, years = (day >= 0).sum(1) >= 22, np.where(day > 0, day, 0).sum(1), {}
    for d in np.flatnonzero(full):
        key = str(start + np.timedelta64(int(d), 'D'))
        if key in other:
            years.setdefault(key[:4], []).append((int(total[d]), max(0, other[key])))
    years = {y: x for y, x in years.items() if len(x) >= 60}
    short = []
    for y, x in years.items():
        a, b = map(sum, zip(*x))
        short.append(b - a > 300 and a < .6 * b)
        if short[-1]:
            out.append([y, a / 10, b / 10, 'year'])
            i, j = (int((np.datetime64(f'{int(y) + k}-01-01') - start).astype(int)) for k in (0, 1))
            mm[max(0, i * 24 + 7):j * 24 + 7] = NONE
    if short[-2:] == [True, True]:                      # still short when the other record ended, so not to be trusted since
        mm[max(0, i * 24 + 7):] = NONE
        out.append([y, None, None, 'since'])
    return out


# ---------- airports ----------
def months(today):
    y, m = FIRST, 1
    while (y, m) <= (today.year, today.month):
        a = np.datetime64(f'{y}-{m:02}-01T00', 'h')
        y, m = (y, m + 1) if m < 12 else (y + 1, 1)
        yield int((a - T0).astype(int)), int((np.datetime64(f'{y}-{m:02}-01T00', 'h') - T0).astype(int))


def splice(gauges, now):
    """The nearest gauge that worked, month by month. gauges: [hours], nearest first. Returns the hours and [[from, to, which]].
    Needs four hours in five, or half when nobody nearer or farther does better."""
    out, spans = np.full(now, NONE, 'i2'), []
    for a, b in months(at_hour(now - 1).astype('M8[D]').astype(object)):
        b = min(b, now)
        if b <= a:
            break
        share = [float((g[a:b] >= 0).sum()) / (b - a) for g in gauges]
        if b == now and b - a < 240 and spans:           # a new month: whoever served the last one, while it still reports
            last = spans[-1][2]
            k = last if (gauges[last][now - 72:now] >= 0).sum() >= 24 else next((i for i, s in enumerate(share) if s >= .5), None)
        else:
            k = next((i for i, s in enumerate(share) if s >= .8), None)
            if k is None and share and max(share) >= .5:
                k = share.index(max(share))
        if k is None:
            continue
        part = gauges[k][a:b]
        out[a:a + len(part)] = part
        if spans and spans[-1][2] == k and spans[-1][1] == a:
            spans[-1][1] = b
        else:
            spans.append([a, b, k])
    return out, spans


def pack_hours(mm):
    """[first hour with a report, [hours since the last wet hour, amount, ...], [[first, count] of missing hours]]."""
    have = np.flatnonzero(mm >= 0)
    if not len(have):
        return None
    a, b = int(have[0]), int(have[-1]) + 1
    wet, out, last = np.flatnonzero(mm[a:b] > 0), [], 0
    for h in wet:
        out += [int(h - last), int(mm[a + h])]
        last = h
    gap = np.flatnonzero(np.diff(np.concatenate([[0], (mm[a:b] < 0).astype('i1'), [0]])))
    return dict(t0=int(T0.astype('M8[s]').astype(int)) + a * 3600, n=b - a, wet=out, none=[[int(x), int(y - x)] for x, y in zip(gap[::2], gap[1::2])])


def pack_days(rec):
    keys = [k for e in ELEMENTS for k in rec[e]]
    if not keys:
        return None
    a = date.fromisoformat(min(keys))
    days = [(a + timedelta(days=k)).isoformat() for k in range((date.fromisoformat(max(keys)) - a).days + 1)]
    return dict(first=days[0], **{e: [rec[e].get(d) for d in days] for e in ELEMENTS if rec[e]})


NAMES = {"Int'L": "Int'l", 'Rcs': 'RCS', 'Cs': '', 'Cda': 'CDA', '(Aut)': '', 'Ccg': 'CCG', 'Auto': '', 'A': '', 'Aut': '', 'Intl': 'International', "Int'l": 'International', 'Mctavish': 'McTavish', '(Ae)': ''}


def tidy(name):
    words = [NAMES.get(w, w) for w in name.replace('/', ' / ').title().replace("'S", "'s").replace("'L", "'l").split()]
    return ' '.join(w for w in words if w).replace(' / ', '/')


def main(state, out, only=None):
    state, out = Path(state), Path(out)
    for p in (state, out):
        p.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc)
    today = now.date()
    air = json.loads((Path(__file__).parent / 'stations.json').read_text())
    if only:
        air = {k: v for k, v in air.items() if k in only.split(',')}
    G = read_gauges({g[0] for a in air.values() for g in a['gauges']}, state, today)
    print(len(G), 'gauges with hours', flush=True)
    refs = {i: [i] for i in G}                          # whose daily totals check a gauge: its own, then an airport's beside it
    for a in air.values():
        for i, _, far, *_ in a['gauges']:
            if i in G and far <= AT:
                refs[i] += [o[0] for o in a['own'] if o[0] not in refs[i]]
    ids = sorted({o[0] for a in air.values() for o in a['own']} | {i for r in refs.values() for i in r})
    with ThreadPoolExecutor(8) as ex:
        daily = dict(zip(ids, ex.map(noaa, ids)))
    for i, rec in newest(set(ids), today).items():
        for e, x in rec.items():
            daily[i][e] = {**x, **daily[i][e]}
    clean, taken = {}, {}
    for i, g in G.items():
        ref = {}
        for r in reversed(refs[i]):
            ref.update(daily[r]['prcp'])
        clean[i], t = screen(g.mm, ref)
        other = {}
        for r in reversed([r for r in refs[i] if r != i]):
            other.update(daily[r]['prcp'])
        t += low(clean[i], other)
        if t:
            taken[i] = t
    end = int((np.datetime64(now.replace(tzinfo=None), 'h') - T0).astype(int)) + 1
    index, rows = {}, []
    for k, a in air.items():
        near = [g for g in a['gauges'] if g[0] in clean]
        hours, spans = splice([clean[g[0]] for g in near], end) if near else (None, [])
        used = sorted({s[2] for s in spans})
        rec = join([daily[o[0]] for o in a['own']], f"{a['y0'] or 1900}-01-01", today.isoformat())
        h = pack_hours(hours) if spans else None
        d = pack_days(rec)
        if not h and not d:
            continue
        at = lambda x: int(T0.astype('M8[s]').astype(int)) + x * 3600
        f = dict(station=k, through=today.isoformat(), gauges=[[near[u][0], tidy(near[u][1]), near[u][2]] for u in used],
                 spans=[[at(x), at(y), used.index(u)] for x, y, u in spans], hours=h, days=d)
        (out / f'{k}.json.gz').write_bytes(gzip.compress(json.dumps(f, separators=(',', ':')).encode(), 9, mtime=0))
        live = near[spans[-1][2]] if spans and end - spans[-1][1] < 24 * 10 else None
        index[k] = 1
        rows.append(dict(id=k, name=a['name'], prov=a['prov'], now=live and [live[0], tidy(live[1]), live[2]], since=spans and str(at_hour(spans[0][0]))[:7] or None,
                         gauges=f['gauges'], own=[o[0] for o in a['own']], days={e: len(rec[e]) for e in ELEMENTS},
                         last={e: max(rec[e], default=None) for e in ELEMENTS}))
    built = now.strftime('%Y%m%d%H%M')
    (out / 'index.json').write_text(json.dumps(dict(v=built, airports=index), separators=(',', ':')))
    (out / 'report.json').write_text(json.dumps(dict(built=built, airports=rows, taken=taken), separators=(',', ':')))
    live = [r for r in rows if r['now']]
    print(len(rows), 'airports;', len(live), 'with hourly precipitation now,', sum(r['now'][2] <= AT for r in live), 'of them at the airport;', sum(map(len, taken.values())), 'false hours and days at', len(taken), 'gauges')


if __name__ == '__main__':
    main(*sys.argv[1:])
