"""Choose who measures snow depth for every station on the site, worldwide, and write depth/plan-XX.json.

    node snow/airports.cjs AIRPORTS.json
    python3 tools/snow-depth-sources.py STORE AIRPORTS.json

STORE keeps the downloads (about 700 MB) and the arrays made from them. Delete STORE/years to read NOAA's files again.
Run it each summer, or when stations are added. Needs numpy and pyarrow. The rules are in depth/README.md.
"""
import collections, concurrent.futures as cf, glob, json, math, os, re, sys, urllib.parse, urllib.request
from pathlib import Path
import numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parent.parent
HOST = 'https://noaa-ghcn-pds.s3.amazonaws.com/'
NCEI = 'https://www.ncei.noaa.gov/pub/data/ghcn/daily/'
FIRST = 1930
REACH, PEER = 25, 30           # miles to an observer, and to the ones it is checked against
FEET, STEEP, LIMIT = 50, 1500, 35   # feet that cost a mile; most height difference of a neighbor; most an observer may cost
LEVEL = 20                     # cost of a usual difference in depth (natural log)
PART, OPEN, ANOTHER, UNPROVEN, MOST = 12, 40, 45, 6, 5
FULL, SOME = .85, .6           # share of the cold season's days with a depth
OFF = math.log(3)              # a winter this far from what the neighbors imply is left out, by more than 2 in
YEAR0 = 1931
KEEP = 35                      # winters in depth/winters.json


def get(url):
    for k in range(5):
        try:
            with urllib.request.urlopen(url, timeout=90) as r:
                return r.read()
        except Exception as e:
            err = e
    raise err


def download(store):
    (store / 'years').mkdir(parents=True, exist_ok=True)
    last = int(np.datetime64('today', 'Y').astype(int)) + 1970
    def names(y):
        t = get(f'{HOST}?list-type=2&prefix=parquet/by_year/YEAR={y}/ELEMENT=SNWD/').decode()
        return [(y, k) for k in re.findall('<Key>([^<]*)', t)]
    def one(a):
        f = store / 'years' / f'{a[0]}_{a[1].rsplit("_", 1)[1]}'
        if not f.exists():
            t = f.with_suffix('.part'); t.write_bytes(get(HOST + urllib.parse.quote(a[1]))); t.rename(f)
    with cf.ThreadPoolExecutor(16) as p:
        list(p.map(one, [x for l in p.map(names, range(FIRST, last + 1)) for x in l]))
    for n in ('ghcnd-stations.txt', 'ghcnd-inventory.txt'):
        if not (store / n).exists():
            (store / n).write_bytes(get(NCEI + n))


def miles(a, b, c, d):
    x = math.radians((d - b + 180) % 360 - 180) * math.cos(math.radians((a + c) / 2))
    return math.hypot(x, math.radians(c - a)) * 3958.8


class Places:
    def __init__(self, store):
        has = {l[:11] for l in open(store / 'ghcnd-inventory.txt') if l[31:35] == 'SNWD' and int(l[41:45]) >= FIRST}
        self.at, self.grid = {}, collections.defaultdict(list)
        for l in open(store / 'ghcnd-stations.txt', encoding='latin-1'):
            if l[:11] in has:
                h = float(l[31:37]); s = l[:11]
                self.at[s] = (float(l[12:20]), float(l[21:30]), None if h < -900 else h * 3.28084, l[41:71].strip())
                self.grid[int(self.at[s][0] // 1), int(self.at[s][1] // 1)].append(s)

    def near(self, la, lo, reach):
        k = math.ceil(reach / 69 / max(.1, math.cos(math.radians(min(85, abs(la) + 1))))); o = []
        for i in (-1, 0, 1):
            for j in range(-k, k + 1):
                for s in self.grid.get((int(la // 1) + i, (int(lo // 1) + j + 180) % 360 - 180), ()):
                    m = miles(la, lo, *self.at[s][:2])
                    if m <= reach:
                        o.append((m, s))
        return sorted(o)


def table(store, keep, places):
    """Winters of each observer: {id: {year: (share of cold days, mean depth, deepest, days with 1 in, mean from December to
    February or June to August)}}, and the last day with a depth."""
    ids = pa.array(keep); I, D, V = [], [], []
    for f in sorted(glob.glob(str(store / 'years' / '*.parquet'))):
        t = pq.read_table(f, columns=['ID', 'DATE', 'DATA_VALUE', 'Q_FLAG'])
        t = t.filter(pc.and_(pc.is_in(t['ID'], ids), pc.is_null(t['Q_FLAG'])))
        if not t.num_rows:
            continue
        s = t['DATE'].to_numpy(zero_copy_only=False).astype('i4')
        I.append(pc.index_in(t['ID'], ids).to_numpy().astype('i4'))
        D.append(((s // 10000 - 1970).astype('datetime64[Y]').astype('datetime64[M]') + (s // 100 % 100 - 1)).astype('datetime64[D]').astype('i4') + s % 100 - 1)
        V.append(np.clip(t['DATA_VALUE'].to_numpy(), 0, 32000).astype('i2'))
    I, D, V = map(np.concatenate, (I, D, V))
    o = np.lexsort((D, I)); D, V = D[o], V[o]; at = np.append(0, np.cumsum(np.bincount(I, minlength=len(keep)))); del I, o
    out, last = {}, {}
    for k, s in enumerate(keep):
        d, v = D[at[k]:at[k + 1]], V[at[k]:at[k + 1]] / 25.4
        if len(d) < 30:
            continue
        south = places.at[s][0] < 0
        lo, hi = int(d[0]), int(d[-1]); a = np.full(hi - lo + 1 + 400, np.nan); a[d - lo] = v
        day = np.arange(lo, lo + len(a)).astype('datetime64[D]'); mo = day.astype('datetime64[M]').astype(int); m = mo % 12
        y = 1970 + mo // 12 + (0 if south else (m >= 6).astype(int)); cold = (m >= 4) & (m <= 9) if south else (m >= 10) | (m <= 3)
        got = np.flatnonzero(~np.isnan(a)); z = y - y[0]; five = np.ones(5)
        def near5(x):                                    # over each year and the two on each side
            return np.convolve(np.bincount(z[x], minlength=z[-1] + 1), five)[2:-2]
        total = near5(got); only = (total >= 30) & (near5(got[a[got] == 0]) <= total / 20)
        if only.any():                                   # sends a depth only while snow lies: the rule of bare() in snow-depth.js
            n = np.arange(len(a)); p = np.searchsorted(got, n, 'right') - 1; q = p + 1
            P, Q = got[np.maximum(p, 0)], got[np.minimum(q, len(got) - 1)]
            left = np.where((p >= 0) & (y[P] == y), a[P], 0); right = np.where((q < len(got)) & (y[Q] == y), a[Q], 0)
            many = (only & (np.bincount(z[got[a[got] > 0]], minlength=z[-1] + 1) >= 5))[z]
            a[np.isnan(a) & many & (left <= 2) & (right <= 2)] = 0
        ok = ~np.isnan(a); w = {}; b = y - y[0]; n = b[-1] + 1
        had = np.bincount(b, ok & cold, n); tot = np.bincount(b, np.where(ok & cold, a, 0), n)
        top = np.full(n, 0.); np.maximum.at(top, b[ok], a[ok])
        deep = ok & (np.nan_to_num(a) >= 1); on, off = np.bincount(b, deep & cold, n), np.bincount(b, deep & ~cold, n)
        heart = ok & ((m >= 5) & (m <= 7) if south else (m == 11) | (m <= 1)); hn = np.bincount(b, heart, n); hs = np.bincount(b, np.where(heart, a, 0), n)
        for j in range(n):
            if had[j] > 20:                              # the days with an inch allow for missing days
                w[int(y[0]) + j] = (had[j] / 181, tot[j] / had[j], top[j], on[j] / had[j] * 181 + off[j], hs[j] / hn[j] if hn[j] >= 75 else math.nan)
        out[s] = w; last[s] = hi
    return out, last


def mid(a):
    return float(np.median(a)) if len(a) else math.nan


def check(s, W, places):
    """Years when this observer's depth cannot be right, and years with two or more neighbors to tell."""
    ln = lambda x: math.log(x[1] + .3)
    mine = {y: x for y, x in W[s].items() if x[0] >= SOME}; h = places.at[s][2]; peers = []
    for m, n in places.near(*places.at[s][:2], PEER):
        if n == s or n not in W or (h is not None and places.at[n][2] is not None and abs(places.at[n][2] - h) > STEEP):
            continue
        both = [y for y in mine if W[n].get(y, (0,))[0] >= FULL]
        if len(both) >= 4:
            peers.append(n)
            if len(peers) == 15:
                break
    years = sorted(mine)
    if not peers:
        return set(), set(), set()
    c = np.array([[ln(W[p][y]) if W[p].get(y, (0,))[0] >= (SOME if p == s else FULL) else math.nan for y in years] for p in [s] + peers])
    level = np.zeros(len(c))
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore')
        for _ in range(8):
            region = np.nanmedian(c - level[:, None], axis=0); level = np.nan_to_num(np.nanmedian(c - region, axis=1))
        others = np.nanmedian(c[1:] - level[1:, None], axis=0); seen = (~np.isnan(c[1:])).sum(0) >= 2
    bad, wrong = set(), set()                            # bad: not used to fill. wrong: refused even at the station itself
    plain = np.nanmedian(c[1:], axis=0); zeros = {}
    for j, y in enumerate(years):
        if not seen[j]:
            continue
        have, implied = mine[y][1], math.exp(others[j] + level[0]) - .3; off = c[0][j] - level[0] - others[j]
        if abs(off) > OFF and abs(have - implied) > 2:
            bad.add(y)
            if off < 0 and mine[y][2] < implied:         # its deepest day is below the average day the neighbors imply
                wrong.add(y)
        if math.exp(plain[j]) - .3 >= 2:
            zeros[y] = mine[y][2] < 1
    # Someone who sends zeros year after year has a usual level of zero, so they are held against the neighbors as they are:
    # nearly all of the snowy winters within three years show nothing. One such winter alone can be a dry valley.
    caught = {y for y, z in zeros.items() if z for g in [[v for k, v in zeros.items() if abs(k - y) <= 3]] if len(g) >= 3 and sum(g) >= .8 * len(g)}
    if caught:
        caught |= {y for y in years if mine[y][2] == 0 and min(abs(y - k) for k in caught) <= 5}
    return bad | caught, {y for j, y in enumerate(years) if seen[j]}, wrong | caught


def spans(years, now):
    o = []
    for y in sorted(years):
        if o and o[-1][1] == y - 1:
            o[-1][1] = y
        else:
            o.append([y, y])
    return [[a, 9999 if b >= now else b] for a, b in o]


def tidy(n):
    n = re.sub(r'\s+\d*\.?\d+\s*[NSEW]{1,3}\b.*$', '', n); n = re.sub(r'\s+(?:NO\.?|#)?\s*\d+$', '', n).strip() or n
    n = re.sub(r"[A-Za-zÀ-ÿ]+(?:'[a-z]+)?", lambda m: m[0].capitalize(), n.lower())
    for a, b in (('Intl', 'International'), ('Rgnl', 'Regional'), ('Muni', 'Municipal'), ('Ap', 'airport'), ('Arpt', 'airport'), ('Co', 'County'), ('Stn', 'station')):
        n = re.sub(rf'\b{a}\b', b, n)
    return re.sub(r'\b(Afb|Wso|Wsfo|Wfo|Aaf|Nas|Faa|Cda|Cs|Rcs|Usda|Ne|Nw|Se|Sw|Nne|Nnw|Ene|Ese|Sse|Ssw|Wnw|Wsw)\b', lambda m: m[0].upper(), n)


def sites(airports):
    """Every station the pages can open: [id, lat, lon, feet, NOAA daily IDs of its own]."""
    own = {a['id']: a['own'] for a in json.load(open(airports))}; out = {}
    page = (ROOT / 'index.html').read_text(); world = (ROOT / 'world-stations.js').read_text()
    for nets in (json.loads(re.search(r'id="stn-index">([^<]*)<', page)[1])['nets'], json.loads(world[world.index('{'):world.rindex('}') + 1])['nets']):
        for net, rows in nets.items():
            for r in rows:
                i = 'K' + r[0] if len(r[0]) == 3 and re.fullmatch('[A-Z]{2}_ASOS', net) else r[0]
                out.setdefault(i, (i, r[3], r[4], None if r[5] is None else r[5] * 3.28084, own.get(i, [])))
    for i, v in json.loads((ROOT / 'wmo' / 'stations.json').read_text()).items():
        out[i] = (i, v[2], v[3], None if v[4] is None else v[4] * 3.28084, [v[6]] if v[6] else [])
    return list(out.values())


def main(store, airports):
    store = Path(store); download(store); places = Places(store); S = sites(airports)
    close = {i: places.near(la, lo, REACH) for i, la, lo, h, own in S}
    cands = {s for l in close.values() for _, s in l} | {o for x in S for o in x[4] if o in places.at}
    keep = sorted({n for s in cands for _, n in places.near(*places.at[s][:2], PEER)} | cands)
    print(len(S), 'stations,', len(cands), 'observers near them'); W, last = table(store, keep, places)
    today = max(last.values()); d = np.datetime64(today, 'D'); now = {True: int(str(d)[:4]), False: int(str(d)[:4]) + (int(str(d)[5:7]) > 6)}
    checked = {}
    def look(s):
        if s not in checked:
            checked[s] = check(s, W, places)
        return checked[s]
    def usable(s, y, cur, own_=False):
        """0 when the winter can be used in full, PART when days are missing, None when it cannot be used."""
        x = W[s].get(y); bad = look(s)[2 if own_ else 0]
        if y == cur:
            return 0 if today - last[s] <= (14 if s[:2] in ('US', 'CA') else 60) and not any(cur - k in bad for k in (1, 2, 3)) else None
        return None if x is None or y in bad or x[0] < SOME else 0 if x[0] >= FULL else PART
    plans, tally, winters = collections.defaultdict(dict), collections.Counter(), {}
    for i, la, lo, h, own in S:
        cur = now[la < 0]; years = list(range(YEAR0, cur + 1)); own = [o for o in own if o in W]
        mine, left = {}, set()
        for o in own:
            for y in years:
                u = usable(o, y, cur, True)
                if u is not None and y not in mine:
                    mine[y] = o
            left |= look(o)[2]
        left -= set(mine); L = []
        for m, s in close[i]:
            if s in own or s not in W:
                continue
            g = places.at[s][2]; cost = m + (0 if g is None or h is None else abs(g - h) / FEET)
            if cost > LIMIT:
                continue
            r = [math.log((W[s][y][1] + .3) / (W[o][y][1] + .3)) for y, o in mine.items() if y != cur and W[o].get(y, (0,))[0] >= FULL and usable(s, y, cur) == 0]
            if len(r) >= 5:
                cost += abs(mid(r)) * LEVEL
            if cost <= LIMIT:
                L.append((cost, m, s))
        weight = {y: 4 if y == cur else 2 if y >= cur - 10 else 1 for y in years}
        price = {y: 0 if y in mine else OPEN for y in years}; C = {}
        for cost, m, s in L:
            seen = look(s)[1]
            C[s] = {y: cost + u + (0 if y in seen or y == cur else UNPROVEN) for y in years for u in [usable(s, y, cur)] if u is not None}
        chosen = []
        while len(chosen) < MOST:
            best, gain = None, ANOTHER
            for x in L:
                if x in chosen:
                    continue
                g = sum(max(0, price[y] - c) * weight[y] * (1 if price[y] >= OPEN else .5) for y, c in C[x[2]].items())
                if g > gain:
                    best, gain = x, g
            if not best:
                break
            chosen.append(best)
            for y, c in C[best[2]].items():
                price[y] = min(price[y], c)
        chosen.sort(); used = collections.defaultdict(list)
        for y in years:
            if y not in mine:
                c = [(C[x[2]][y], x[2]) for x in chosen if y in C[x[2]]]
                if c:
                    used[min(c)[1]].append(y)
        most = max([W[o][y][2] for o, ys in used.items() for y in ys if y in W[o]] + [W[o][y][2] for y, o in mine.items() if y in W[o]], default=None)
        entry = {}
        if any(used.values()):
            entry['s'] = [[s, tidy(places.at[s][3]), round(m, 1), spans(used[s], cur)] for _, m, s in chosen if used[s]]
        if left:
            entry['x'] = spans(left, 99999)
        recent = sum(1 for y in years if y >= cur - 10 and price[y] < OPEN)
        group = 'WMO' if i.isdigit() else 'US' if i in US else 'CA' if i[0] == 'C' and len(i) == 4 else 'other'
        kind = 'nothing' if not mine and not used else 'never an inch' if most is not None and most < 1 else 'own' if not used else 'filled' if recent >= 6 else 'older years only'
        tally[group, kind] += 1
        if kind == 'never an inch':
            entry.pop('s', None)
        mine_ids = [o for o in own if o in mine.values()]
        if mine_ids and group in ('US', 'CA'):
            entry['o'] = mine_ids
        if entry:
            plans[i[:2]][i] = entry
        if group in ('US', 'CA'):                        # NOAA and Canada allow copies; other countries may not
            who = {**{y: s for s, ys in used.items() for y in ys}, **mine}; row = [[], []]
            for y in range(cur - KEEP, cur):
                x = W[who[y]].get(y) if who.get(y, '')[:2] in ('US', 'CA') and usable(who[y], y, cur, y in mine) == 0 else None
                row[0].append(None if x is None else round(x[3])); row[1].append(None if x is None or math.isnan(x[4]) else round(x[4] * 10))
            if sum(v is not None for v in row[0]) >= 3:
                winters[i] = row
    for f in (ROOT / 'depth').glob('plan-*.json'):
        f.unlink()
    for k, v in plans.items():
        (ROOT / 'depth' / f'plan-{k}.json').write_text(json.dumps(v, separators=(',', ':'), ensure_ascii=False))
    (ROOT / 'depth' / 'winters.json').write_text(json.dumps({'first': now[False] - KEEP, 'stations': winters}, separators=(',', ':')))
    for g in ('US', 'CA', 'other', 'WMO'):
        print(g, {k: n for (a, k), n in sorted(tally.items()) if a == g})
    json.dump({k: [sorted(v[0]), len(v[1])] for k, v in checked.items() if v[0]}, open(store / 'refused.json', 'w'))
    print('through', d, '| plans', sum(map(len, plans.values())), '|', sum(f.stat().st_size for f in (ROOT / 'depth').glob('plan-*.json')) // 1024, 'KB')


if __name__ == '__main__':
    US = {a['id'] for a in json.load(open(sys.argv[2])) if not (a['id'][0] == 'C' and len(a['id']) == 4)}
    main(*sys.argv[1:])
