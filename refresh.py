#!/usr/bin/env python3
"""Station Climate data step (Python 3.9+, standard library only).

Used two ways:
  * on GitHub Actions every night, to build the hosted site with each listed station's whole record;
  * by station_climate_service.py on your own PC, to keep "My stations" downloaded and current.

For each station it downloads the hourly METAR archive from the Iowa Environmental Mesonet (IEM), the NWS daily
climate report, the GHCN-Daily long record, NOAA Atlas 14 precipitation frequency, US Drought Monitor county
statistics and nearby Storm Prediction Center reports, plus the Oceanic Nino Index. Completed years are downloaded
once and kept, so later runs only refresh the current year.

IEM accepts one request at a time from an address, so hourly data are requested in blocks of up to ten years,
one block at a time, with a pause between requests and patient retries when IEM says it is busy.

    python refresh.py --out site --stations stations.txt
"""
import argparse, contextlib, csv, datetime as dt, gzip, io, json, math, os, re, shutil, ssl, sys, time, urllib.error, urllib.parse, urllib.request

UA = 'StationClimate/3.0 (data step)'
IEM = 'https://mesonet.agron.iastate.edu'
VARS = ['tmpf', 'dwpf', 'drct', 'sknt', 'gust', 'skyc1', 'skyc2', 'skyc3', 'skyc4', 'skyl1', 'skyl2', 'skyl3', 'skyl4', 'p01i', 'wxcodes',
        'alti', 'mslp', 'vsby', 'peak_wind_gust', 'ice_accretion_1hr']
STATE_FIPS = {'AL': '01', 'AK': '02', 'AZ': '04', 'AR': '05', 'CA': '06', 'CO': '08', 'CT': '09', 'DE': '10', 'DC': '11', 'FL': '12', 'GA': '13', 'HI': '15', 'ID': '16', 'IL': '17',
              'IN': '18', 'IA': '19', 'KS': '20', 'KY': '21', 'LA': '22', 'ME': '23', 'MD': '24', 'MA': '25', 'MI': '26', 'MN': '27', 'MS': '28', 'MO': '29', 'MT': '30', 'NE': '31',
              'NV': '32', 'NH': '33', 'NJ': '34', 'NM': '35', 'NY': '36', 'NC': '37', 'ND': '38', 'OH': '39', 'OK': '40', 'OR': '41', 'PA': '42', 'RI': '44', 'SC': '45', 'SD': '46',
              'TN': '47', 'TX': '48', 'UT': '49', 'VT': '50', 'VA': '51', 'WA': '53', 'WV': '54', 'WI': '55', 'WY': '56', 'PR': '72'}
APP_FILES = [
    'visitors/index.html', 'visitors/traffic.js', 'visitors/world.svg', 'visitors/states.svg',
    'index.html',
    'hourly.js',
    'bias.js',
    'events/index.html',
    'events/analogs.html',
    'events/analogs.js',
    'events/analog-core.js',
    'events/analog-worker.js',
    'events/library.html',
    'events/library.js',
    'events/shell.js',
    'events/shell.css',
    'events/tools.css',
    'site.css',
    'airports/index.json',
    'events/data.js',
    'comfort/index.html',
    'comfort/engine.js',
    'comfort/app.js',
    'climate-check.js',
    'history-ranks.js',
    'unusual.js',
    'now-products.js',
    'report-audit.js',
    'stories/plots.js',
    'stories/plots.css',
    'stories/index.html',
    'stories/app.js',
    'stories/imagery.css',
    'stories/imagery.js',
    'stories/ir-bob.json',
    'stories/ir-blizzard96.json',
    'stories/ir-ice98.json',
    'stories/ir-march01.json',
    'stories/ir-ice08.json',
    'stories/ir-feb13.json',
    'stories/ir-storm93.json',
    'stories/briefing.js',
    'stories/briefing.css',
    'stories/briefings.json',
    'stories/events.json',
    'stories/borders.json',
    'coast/index.html',
    'coast/compare.js',
    'coast/app.js',
    'seasons/index.html',
    'forecast-history/index.html',
    'events/search.js',
    'events/narrative.js',
    'events/narrative.css',
    'events/engine.js',
    'storm1993/index.html',
    'rankings/index.html',
    'digest/index.html',
    'fast/index.html',
    'fast/app.js',
    'fast/pack.js',
    'fast/config.js',
    'digest/app.js',
    'digest.js',
    'then/index.html',
    'then/app.js',
    'then/engine.js',
    'then/stations.json',
    'atlas/index.html',
    'atlas/v2/hi-1991-2020.gzdata',
    'atlas/v2/hi-1991-2025.gzdata',
    'atlas/v2/hi-2016-2025.gzdata',
    'atlas/v2/hi-1991-2000.gzdata',
    'atlas/v2/lo-1991-2020.gzdata',
    'atlas/v2/lo-1991-2025.gzdata',
    'atlas/v2/lo-2016-2025.gzdata',
    'atlas/v2/lo-1991-2000.gzdata',
    'atlas/leaflet.js',
    'atlas/leaflet.css',
    'atlas/LICENSE',
    'atlas/pease.json',
    'atlas/states.json',
    'atlas/1991-2000.json',
    'atlas/1991-2020.json',
    'atlas/1991-2025.json',
    'atlas/2016-2025.json',
    'manifest.webmanifest',
    'sw.js',
    'icon-192.png',
    'icon-512.png',
    'icon-maskable-512.png',
    'apple-touch-icon.png',
    'README.md',
    'event-replay.js',
    'live-stations.js',
    'national-extremes.js',
    'wmo-history.js',
    'snow-depth.js', 'region-depth.js',
    'canada.js',
    'wmo/stations.json',
    'wmo/parquet.js',
    'wmo/LICENSE',
    'world-stations.js',
    'world-weather.js',
    'nws-search.css',
    'nws-search.js',
    'observation-snapshots.js',
    'record-finder.css',
    'record-finder.js',
    'regional-extremes.js',
    'replay-lanes.css',
    'station-history.js',
    'station-model.js',
    'station-moves.js',
    'station-place-search.js',
    'station-symbols-license.txt',
    'station-symbols.js',
    'station-time-compare.js',
    'station-weather.js',
    'staged-load.js',
    'filled-reports.js',
    'quality.js',
    'city-names.js',
    'noaa-names.js',
    'thresholds.js',
    'milestones.js', 'conditions.js', 'stretch-match.js',
]


def feature_files(root):
    """Page files of every feature folder: one beside index.html that holds a nightly.cjs (see nightly/README.md)."""
    out = []
    for name in sorted(os.listdir(root)):
        folder = os.path.join(root, name)
        if not re.fullmatch('[a-z][a-z0-9-]*', name) or not os.path.isfile(os.path.join(folder, 'nightly.cjs')):
            continue
        for at, dirs, files in os.walk(folder):
            dirs[:] = sorted(d for d in dirs if d not in ('tests', '__pycache__'))
            out += [os.path.relpath(os.path.join(at, f), root).replace(os.sep, '/') for f in sorted(files)
                    if not f.startswith('.') and not f.endswith(('.cjs', '.py', '.md'))]
    return out


_here = os.path.dirname(os.path.abspath(__file__))
APP_FILES += sorted('depth/' + f for f in os.listdir(os.path.join(_here, 'depth')) if f.endswith('.json')) if os.path.isdir(os.path.join(_here, 'depth')) else []
APP_FILES += feature_files(_here if os.path.exists(os.path.join(_here, 'index.html')) else os.path.dirname(_here))
IEM_GAP = float(os.environ.get('IEM_GAP') or 1.6)   # seconds between the end of one IEM download request and the start of the next
IEM_TIMEOUT = float(os.environ.get('IEM_TIMEOUT') or 600)   # seconds of silence before an IEM download is tried again
DAILY_RULE = 5         # raise when screen_daily or report_extremes.py changes, so daily summaries are checked again
BLOCK_YEARS = int(os.environ.get('IEM_BLOCK') or 10)       # hourly years per request
IEM_LOCK = os.environ.get('IEM_LOCK')     # a file shared by several downloads at once, so that IEM still gets one request at a time
BULK = os.environ.get('BULK') == '1'      # fast/region.py: hourly and raw reports in one request, and no file that is not kept
_last_iem = [0.0]


class Stopped(Exception):
    """Raised when the caller asks a download to stop (the station was removed, or the service is closing)."""


def log(*a):
    print(*a, flush=True)


class IemTurn:
    """Wait for this machine's turn at IEM: IEM_GAP seconds after the last request ended, whichever process made it."""
    def __enter__(self):
        self.f = None
        last = _last_iem[0]
        if IEM_LOCK:
            import fcntl
            self.f = open(IEM_LOCK, 'a')
            fcntl.flock(self.f, fcntl.LOCK_EX)
            last = os.path.getmtime(IEM_LOCK)
        time.sleep(max(0, min(IEM_GAP, last + IEM_GAP - time.time())))

    def __exit__(self, *exc):
        _last_iem[0] = time.time()
        if self.f:
            os.utime(IEM_LOCK)
            self.f.close()


def get(url, accept=None, timeout=300, tries=4, pace_iem=True, stop=None):
    """GET with retries. IEM download requests are spaced out and wait patiently through 'too many requests'."""
    gated = pace_iem and '/cgi-bin/request/' in url and 'iastate.edu' in url
    k = 0
    while True:
        if stop and stop():
            raise Stopped()
        req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip', **({'Accept': accept} if accept else {})})
        pause = None
        try:
            with IemTurn() if gated else contextlib.nullcontext():
                with urllib.request.urlopen(req, timeout=timeout, context=ssl.create_default_context()) as r:
                    body, packed = r.read(), r.headers.get('Content-Encoding') == 'gzip'
            return gzip.decompress(body) if packed else body
        except urllib.error.HTTPError as e:
            if e.code in (404, 400, 422):
                raise
            if e.code in (429, 502, 503, 504) and gated:      # IEM busy: keep trying for a few minutes
                pause = min(30, 3 * (k + 1))
                try:
                    pause = max(pause, min(90, float(e.headers.get('Retry-After') or 0) + 1))
                except Exception:
                    pass
                log(f'  IEM busy (HTTP {e.code}); trying again in {pause:.0f} s')
            else:
                log(f'  HTTP {e.code} for {url[:120]}; retry {k + 1}')
        except Exception as e:  # network hiccup
            log(f'  {type(e).__name__} for {url[:120]}; retry {k + 1}')
        k += 1
        if k >= (14 if gated else tries):
            raise RuntimeError(f'failed after {k} tries: {url[:160]}')
        time.sleep(pause if pause is not None else 5 * k)


def text(url, **kw):
    return get(url, **kw).decode('utf-8', 'replace')


def iem_url(station, ya, yb, tz, with_meta=False):
    """Hourly reports for the calendar years ya to yb (inclusive), in the station's local time."""
    q = [f'station={urllib.parse.quote(station)}'] + [f'data={v}' for v in VARS] + [
        f'year1={ya}', 'month1=1', 'day1=1', f'year2={yb + 1}', 'month2=1', 'day2=1', f'tz={urllib.parse.quote(tz)}', 'format=onlycomma',
        f'latlon={"yes" if with_meta else "no"}', f'elev={"yes" if with_meta else "no"}', 'missing=M', 'trace=0.0001', 'direct=no', 'report_type=3']
    return f'{IEM}/cgi-bin/request/asos.py?' + '&'.join(q)


def with_raw(station, ya, yb, tz, **kw):
    """The hourly reports of iem_url(station, ya, yb, tz) and the raw reports for the same years, from one request.

    IEM is asked in UTC, a day early and a day late, and the local times are worked out here. Returns (hourly CSV, raw CSV
    with `valid` in UTC). The hourly CSV also holds a few hours of the years on either side."""
    from zoneinfo import ZoneInfo
    url = iem_url(station, ya, yb, 'Etc/UTC').replace('&tz=', '&data=metar&tz=')
    url = url.replace(f'year1={ya}&month1=1&day1=1&', f'year1={ya - 1}&month1=12&day1=31&').replace('&day2=1&', '&day2=2&')
    lines = [l for l in text(url, **kw).split('\n') if l and not l.startswith('#')]
    if not lines or not lines[0].startswith('station,valid') or not lines[0].endswith(',metar'):
        raise ValueError('unexpected answer')
    zone, n = ZoneInfo(tz), len(VARS) + 2
    hourly, raw = [lines[0].rsplit(',', 1)[0]], ['station,valid,metar']
    for l in lines[1:]:
        f = l.split(',', n)
        if len(f) != n + 1:
            raise ValueError('a line was cut short')
        when = dt.datetime.strptime(f[1], '%Y-%m-%d %H:%M').replace(tzinfo=dt.timezone.utc).astimezone(zone)
        hourly.append(','.join([f[0], when.strftime('%Y-%m-%d %H:%M'), *f[2:-1]]))
        if ya <= int(f[1][:4]) <= yb:
            raw.append(f'{f[0]},{f[1]},{f[-1]}')
    return '\n'.join(hourly) + '\n', '\n'.join(raw)


def rows_in(csv_text):
    return max(0, len([l for l in csv_text.split('\n') if l and not l.startswith('#')]) - 1)


def split_years(csv_text):
    """One CSV text per year, keyed by the year of each report's local time (the same split the app makes)."""
    out, header, vi = {}, None, 1
    for line in csv_text.split('\n'):
        if not line or line.startswith('#'):
            continue
        if header is None:
            header = line
            cols = line.split(',')
            vi = cols.index('valid') if 'valid' in cols else 1
            continue
        f = line.split(',', vi + 1)
        y = f[vi][:4] if len(f) > vi else ''
        if y.isdigit():
            out.setdefault(int(y), [header]).append(line)
    return {y: '\n'.join(v) + '\n' for y, v in out.items()}


def read_text(path):
    """Read a stored data file, compressed or not ('' when absent)."""
    if os.path.exists(path):
        with open(path, encoding='utf-8') as f:
            return f.read()
    if os.path.exists(path + '.gz'):
        with gzip.open(path + '.gz', 'rt', encoding='utf-8') as f:
            return f.read()
    return ''


def write_text(path, s, gz=False):
    """Write a data file; with gz=True it is stored compressed as path + '.gz' (the service serves it transparently)."""
    if gz:
        tmp = path + '.gz.tmp'
        with gzip.open(tmp, 'wt', encoding='utf-8', newline='') as f:
            f.write(s)
        os.replace(tmp, path + '.gz')
        if os.path.exists(path):
            os.remove(path)
    else:
        tmp = path + '.tmp'
        with open(tmp, 'w', encoding='utf-8', newline='') as f:
            f.write(s)
        os.replace(tmp, path)


def have(path, min_size=200):
    """Size of a stored data file, compressed or not (0 when absent or too small to be real)."""
    for p, m in ((path, min_size), (path + '.gz', 60)):
        if os.path.exists(p) and os.path.getsize(p) > m:
            return os.path.getsize(p)
    return 0


def age_hours(path):
    for p in (path, path + '.gz'):
        if os.path.exists(p):
            return (time.time() - os.path.getmtime(p)) / 3600
    return float('inf')


def station_list(root):
    """The station list built into index.html, by ICAO identifier."""
    out = {}
    try:
        html = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
        i = html.index('id="stn-index">') + len('id="stn-index">')
        j = html.index('</script><!-- /stn-index -->', i)
        for net, rows in json.loads(html[i:j]).get('nets', {}).items():
            for r in rows:
                sid = r[0]
                icao = 'K' + sid if len(sid) == 3 and re.match(r'^[A-Z]{2}_ASOS$', net) else sid
                out.setdefault(icao, {'sid': sid, 'name': r[1], 'region': r[2], 'lat': r[3], 'lon': r[4], 'elevM': r[5], 'y0': r[6], 'y1': r[7] or 0, 'net': net,
                                      'us': bool(re.match(r'^[A-Z]{2}_ASOS$', net))})
    except Exception as e:
        log(f'  station list unavailable: {e}')
    return out


def nws_meta(icao):
    try:
        j = json.loads(text(f'https://api.weather.gov/stations/{icao}', accept='application/geo+json', pace_iem=False, tries=2, timeout=40))
    except Exception as e:
        if BULK and isinstance(e, RuntimeError):
            raise      # without it the time zone would be a guess, and it is kept for good
        log(f'  NWS metadata unavailable: {e}')
        return {}
    p, c = j.get('properties', {}), (j.get('geometry') or {}).get('coordinates') or [None, None]
    m = re.search(r'zones/county/([A-Z]{2})C(\d{3})', p.get('county') or '')
    fz = re.search(r'zones/forecast/([A-Z]{2})Z', p.get('forecast') or '')
    st = m.group(1) if m else (fz.group(1) if fz else None)
    return {'name': p.get('name'), 'lat': c[1], 'lon': c[0], 'elevM': (p.get('elevation') or {}).get('value'), 'tz': p.get('timeZone'), 'state': st,
            'countyFips': (STATE_FIPS.get(m.group(1), '') + m.group(2)) if m and STATE_FIPS.get(m.group(1)) else None}


def ghcn_for(icao, cache):
    """Map ICAO to a GHCN-Daily ID through NOAA's ISD station history (USW000 + WBAN)."""
    path = os.path.join(cache, 'isd-history.csv')
    if not os.path.exists(path) or time.time() - os.path.getmtime(path) > 30 * 86400:
        try:
            open(path, 'wb').write(get('https://www.ncei.noaa.gov/pub/data/noaa/isd-history.csv', pace_iem=False))
        except Exception as e:
            log(f'  ISD history unavailable: {e}')
            if not os.path.exists(path):
                return None, None
    best = None
    with open(path, newline='', encoding='utf-8', errors='replace') as f:
        for r in csv.DictReader(f):
            if (r.get('ICAO') or '').strip() == icao and (r.get('WBAN') or '99999') != '99999':
                if not best or (r.get('END') or '') > (best.get('END') or ''):
                    best = r
    if not best:
        return None, None
    wban = best['WBAN'].strip()
    return f'USW000{wban}', wban


def ghcn_trim(raw):
    """NCEI access CSV (tenths of degC, tenths of mm, mm snow) to date,tmax,tmin,prcp,snow,snwd in degF and inches."""
    rd = list(csv.DictReader(io.StringIO(raw)))
    if not rd:
        return None
    def num(v):
        try:
            return float(str(v).strip())
        except Exception:
            return math.nan
    summer = sorted(num(r.get('TMAX')) for r in rd if r.get('DATE', '')[5:7] in ('06', '07', '08') and not math.isnan(num(r.get('TMAX'))))
    med = summer[len(summer) // 2] if summer else math.nan
    # GHCN-Daily native units: TMAX/TMIN tenths of degC, PRCP tenths of mm, SNOW/SNWD mm
    tf = (lambda x: x / 10 * 1.8 + 32) if (med > 120 or math.isnan(med)) else (lambda x: x * 1.8 + 32)
    pf = lambda x: x / 254
    out = io.StringIO(); w = csv.writer(out); w.writerow(['date', 'tmax', 'tmin', 'prcp', 'snow', 'snwd','tmax_origin','tmin_origin'])
    f1 = lambda v, fn, d: '' if math.isnan(v) else f'{fn(v):.{d}f}'
    for r in rd:
        w.writerow([r.get('DATE', '')[:10], f1(num(r.get('TMAX')), tf, 1), f1(num(r.get('TMIN')), tf, 1), f1(num(r.get('PRCP')), pf, 2),
                    f1(num(r.get('SNOW')), lambda x: x / 25.4, 1), f1(num(r.get('SNWD')), lambda x: x / 25.4, 0),r.get('TMAX_ATTRIBUTES','').split(',')[0],r.get('TMIN_ATTRIBUTES','').split(',')[0]])
    return out.getvalue()


def pfds(lat, lon):
    t = text(f'https://hdsc.nws.noaa.gov/cgi-bin/hdsc/new/cgi_readH5.py?lat={lat:.4f}&lon={lon:.4f}&type=pf&data=depth&units=english&series=ams', pace_iem=False, tries=2, timeout=90)
    def grab(name):
        m = re.search(name + r"\s*=\s*(\[\[.*?\]\])", t, re.S)
        return [[float(x) for x in row] for row in json.loads(m.group(1).replace("'", '"'))] if m else None
    q = grab('quantiles')
    if not q:
        return None
    durs = ['5-min', '10-min', '15-min', '30-min', '60-min', '2-hr', '3-hr', '6-hr', '12-hr', '24-hr', '2-day', '3-day', '4-day', '7-day', '10-day', '20-day', '30-day', '45-day', '60-day']
    return {'durations': durs[:len(q)], 'aris': [1.0101, 2, 5, 10, 25, 50, 100, 200, 500, 1000][:len(q[0])], 'q': q, 'upper': grab('upper'), 'lower': grab('lower')}


def usdm(fips):
    end = dt.date.today()
    url = (f'https://usdmdataservices.unl.edu/api/CountyStatistics/GetDroughtSeverityStatisticsByAreaPercent?aoi={fips}'
           f'&startdate=1/1/2000&enddate={end.month}/{end.day}/{end.year}&statisticsType=1')
    t = text(url, accept='application/json', pace_iem=False, tries=2, timeout=120)
    try:
        return json.loads(t)
    except Exception:
        return list(csv.DictReader(io.StringIO(t)))


def spc_reports(lat, lon, cache, radius_mi=25):
    """Tornado, hail and wind reports within radius_mi from the SPC severe weather database (files kept until a newer one appears)."""
    import zipfile
    listing = ''
    for page in ('https://www.spc.noaa.gov/wcm/', 'https://www.spc.noaa.gov/wcm/data/'):   # the folder listing is sometimes closed; the page links the same files
        try:
            listing += text(page, pace_iem=False, tries=1, timeout=60)
        except Exception:
            pass
    out = []
    for kind, pat in (('torn', r'(19\d{2}-\d{4}_actual_tornadoes\.csv(?:\.zip)?)'), ('hail', r'(19\d{2}-\d{4}_hail\.csv(?:\.zip)?)'), ('wind', r'(19\d{2}-\d{4}_wind\.csv(?:\.zip)?)')):
        names = sorted(set(re.findall(pat, listing)))      # the whole-record files start in the 1950s; hail and wind are zipped
        if not names:
            log(f'  no SPC {kind} file found'); continue
        name = names[-1]; path = os.path.join(cache, name)
        if not os.path.exists(path) or os.path.getsize(path) < 1000:
            suffix = name.split('_', 1)[1]
            for old in os.listdir(cache):
                if old != name and (old.endswith(suffix) or old.endswith(suffix.replace('.zip', '')) or old.endswith(suffix + '.zip')):
                    os.remove(os.path.join(cache, old))
            body = get('https://www.spc.noaa.gov/wcm/data/' + name, timeout=600, pace_iem=False, tries=2)
            open(path + '.tmp', 'wb').write(body); os.replace(path + '.tmp', path)
        if name.endswith('.zip'):
            with zipfile.ZipFile(path) as z:
                member = next(n for n in z.namelist() if n.lower().endswith('.csv'))
                rows = csv.DictReader(io.TextIOWrapper(z.open(member), encoding='utf-8', errors='replace', newline=''))
                picked = _spc_pick(rows, kind, lat, lon, radius_mi)
        else:
            with open(path, newline='', encoding='utf-8', errors='replace') as f:
                picked = _spc_pick(csv.DictReader(f), kind, lat, lon, radius_mi)
        out.extend(picked)
    out.sort(key=lambda x: x['date'])
    return {'radiusMi': radius_mi, 'reports': out}


def _spc_pick(rows, kind, lat, lon, radius_mi):
    out = []
    for r in rows:
        try:
            la, lo = float(r['slat']), float(r['slon'])
        except Exception:
            continue
        d = 3958.8 * 2 * math.asin(math.sqrt(math.sin(math.radians(la - lat) / 2) ** 2 + math.cos(math.radians(lat)) * math.cos(math.radians(la)) * math.sin(math.radians(lo - lon) / 2) ** 2))
        if d <= radius_mi:
            out.append({'date': r.get('date') or f"{r['yr']}-{int(r['mo']):02d}-{int(r['dy']):02d}", 'type': kind, 'mag': r.get('mag', ''), 'lat': la, 'lon': lo, 'dist': round(d, 1)})
    return out


def oni():
    t = text('https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt', pace_iem=False, tries=2, timeout=60)
    out = []
    for line in t.splitlines():
        m = re.match(r'^([A-Z]{3})\s+(\d{4})\s+(-?[\d.]+)\s+(-?[\d.]+)$', line.strip())
        if m:
            out.append({'season': m.group(1), 'year': int(m.group(2)), 'anom': float(m.group(4))})
    return out


def clean_reports(sdir, years, fresh, checked):
    """Blank temperatures and dew points that IEM filled in as 0 C where the original report had none.

    clean-reports.cjs holds the rule. `fresh` years were just downloaded, `checked` years were cleaned by an earlier
    build. Every change is kept in hourly-corrected.csv. Returns that file's rows: (valid, field, published)."""
    import subprocess
    path = os.path.join(sdir, 'hourly-corrected.csv')
    rows = {tuple(line.split(',')) for line in read_text(path).splitlines()[1:]}
    todo = sorted(set(years) & (set(fresh) | (set(years) - set(checked))))
    files = [f for y in todo for f in (os.path.join(sdir, f'{y}.csv'), os.path.join(sdir, f'{y}.csv.gz')) if os.path.exists(f)]
    if files:
        done = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clean-reports.cjs'), *files],
                              check=True, capture_output=True, text=True, encoding='utf-8')
        rows = {r for r in rows if int(r[0][:4]) not in set(fresh)}   # a new download replaces what was logged for that year
        rows |= {tuple(c) for changes in json.loads(done.stdout).values() for c in changes}
        write_text(path, 'valid,field,published\n' + ''.join(','.join(r) + '\n' for r in sorted(rows)))
    return sorted(rows)


def believable(rows, leap=20, back=6, spike=15):
    """Hourly readings that fit the ones around them, from (time in hours, day, hour, degrees, weather) rows in time order.

    A garbled METAR jumps away and comes back. On October 6, 2026 Manchester went 46, 7, 7, 80, 10, 52: some reports held
    Celsius. Readings `leap` or more from the last good one wait, and count only if the temperature is still away `back`
    hours after it, as it is behind a front. One reading `spike` or more above both neighbors goes too. A single cold hour
    stays, since Denver often has them on dry nights, and so does a chill that came with weather: Phoenix fell from 94 to
    64 in a storm on August 28, 2008."""
    good, held = [], []
    for r in rows:
        if good and r[0] - good[-1][0] <= back:
            if abs(r[3] - good[-1][3]) >= leap and not (r[4] and r[3] < good[-1][3]):
                held.append(r)
                continue
        else:
            good += held
        held = []
        good.append(r)
    good += held
    return [b for a, b, c in zip([None, *good], good, [*good[1:], None])
            if not (a and c and c[0] - a[0] <= 3 and b[3] - max(a[3], c[3]) >= spike)]


def screen_daily(data, years, read_year, limit=15, wind_gap=8, filled=()):
    """Correct IEM daily highs and lows that the station's own hourly reports rule out.

    A low can't be warmer than that day's readings, nor a high colder. Pease's low for January 27, 2019 came as 37.6 with
    16.5 at 6:56 AM. It takes two readings in a row, since one can be a typing error, and two degrees for rounding. The
    hour after midnight is left out because in summer it belongs to the day before in standard time.
    Garbled METARs, a problem since 1996, don't count (see believable), nor does a temperature below its dew point. A daily
    value taken from one goes: Lebanon's 100.4 on August 31, 1996 was a lone reading between 82 and 84.

    Extremes often fall between hourly reports, so only values more than `limit` degrees beyond every report from
    10 PM the evening before to 2 AM the day after give way to that day's hourly extreme, on days with reports in at
    least 18 hours. A low `wind_gap` or more beyond that equals the day's peak wind code goes too: PK WND 21028 (210
    degrees at 28 kt) also reads as a 6-hour minimum of -2.8 C. The site applies the same rule.
    On `filled` days (see clean_reports) a daily value of 32 that no remaining report supports goes as well.
    A value taken from part of a day goes too: a low no lower than the day's reports when none came from 3 to 7 AM,
    or a high no higher than them when none came from noon to 5 PM. Pease was mostly observed by day before 1951.
    Precipitation from years with no gauge is blanked by no_gauge.
    Returns the corrected text and rows of (day, field, published, used)."""
    seen = {}   # day -> [low, high, hours, early low, early high, late low, late high, peak winds, the low and high that two readings in a row
    #        reach, garbled readings]
    inf = float('inf')
    for y in years:
        lines = iter((read_year(y) or '').splitlines())
        head = next(lines, '').split(',')
        if 'valid' not in head or 'tmpf' not in head:
            continue
        iv, it = head.index('valid'), head.index('tmpf')
        ip = head.index('peak_wind_gust') if 'peak_wind_gust' in head else None
        iw = head.index('wxcodes') if 'wxcodes' in head else None
        dew = head.index('dwpf') if 'dwpf' in head else None
        rows, start = [], {}
        for line in lines:
            f = line.split(',')
            try:
                day, hour, minute = f[iv][:10], int(f[iv][11:13]), int(f[iv][14:16])
            except (ValueError, IndexError):
                continue
            r = seen.setdefault(day, [inf, -inf, set(), inf, -inf, inf, -inf, set(), inf, -inf, []])
            try:
                if ip is not None:
                    r[7].add(round(float(f[ip])))
            except (ValueError, IndexError):
                pass
            try:
                v = float(f[it])
            except (ValueError, IndexError):
                continue
            try:
                if dew is not None and float(f[dew]) > v + 2:
                    r[10].append(v)
                    continue
            except (ValueError, IndexError):
                pass
            if day not in start:
                start[day] = 24 * dt.date.fromisoformat(day).toordinal()
            rows.append((start[day] + hour + minute / 60, day, hour, v, iw is not None and f[iw] not in ('M', '')))
        last, good = None, believable(rows) if int(y) >= 1996 else rows
        for row in set(rows) - set(good):
            seen[row[1]][10].append(row[3])
        for row in good:
            _, day, hour, v, _ = row
            r = seen[day]
            r[0] = min(r[0], v); r[1] = max(r[1], v); r[2].add(hour)
            if last and last[1] == day and last[2] and row[0] - last[0] <= 2.5:
                r[8] = min(r[8], max(v, last[3])); r[9] = max(r[9], min(v, last[3]))
            last = row
            if hour < 2:
                r[3] = min(r[3], v); r[4] = max(r[4], v)
            elif hour >= 22:
                r[5] = min(r[5], v); r[6] = max(r[6], v)
    out, changed = [], []
    lines = data.splitlines()
    head = lines[0].split(',')
    iday, ihi, ilo = head.index('day'), head.index('max_temp_f'), head.index('min_temp_f')
    for line in lines[1:]:
        f = line.split(',')
        r = seen.get(f[iday]) if len(f) > max(iday, ihi, ilo) else None
        if f[iday] in filled and len(f) > max(iday, ihi, ilo):
            for i, name, supported in ((ihi, 'high', r and r[1] >= 31.5), (ilo, 'low', r and r[0] <= 32.5)):
                if f[i] in ('32', '32.0', '32.00') and not supported:
                    used = (r[1] if name == 'high' else r[0]) if r and len(r[2]) >= 18 else None
                    changed.append((f[iday], name, f[i], used)); f[i] = str(used)
        if r and r[2]:
            full = len(r[2]) >= 18
            day = dt.date.fromisoformat(f[iday])
            before, after = seen.get(str(day - dt.timedelta(days=1))), seen.get(str(day + dt.timedelta(days=1)))
            low = min(r[0], before[5] if before else inf, after[3] if after else inf)
            high = max(r[1], before[6] if before else -inf, after[4] if after else -inf)
            for i, name, sign, edge, own, pair, need in ((ihi, 'high', 1, high, r[1], r[9], range(12, 18)), (ilo, 'low', -1, low, r[0], r[8], range(3, 8))):
                try:
                    v = float(f[i])
                except ValueError:
                    continue
                beyond, sampled = sign * (v - edge), full or bool(r[2] & set(need))
                wind = name == 'low' and beyond >= wind_gap and any(abs(abs(v - 32) - .18 * kt) < .06 for kt in r[7])
                garbled = sign * (v - own) > 2 and any(abs(v - g) < .6 for g in r[10])
                if garbled or full and (beyond > limit or wind or sign * (pair - v) >= 2):
                    used = own if sampled else None
                elif not sampled and sign * (v - own) <= 1:
                    used = None
                else:
                    continue
                changed.append((f[iday], name, f[i], used)); f[i] = str(used)
        out.append(f)
    if 'precip_in' in head:
        ip = head.index('precip_in')
        dry = no_gauge([(f[iday], f[ip]) for f in out if len(f) > ip])
        for f in out:
            if len(f) > ip and f[iday] in dry:
                changed.append((f[iday], 'precip', f[ip], None)); f[ip] = 'None'
    return '\n'.join([lines[0], *(','.join(f) for f in out)]) + '\n', changed


def official_extremes(ghcnd, begin):
    """{day: [high, low]} from ghcnd.csv since `begin`. Values NOAA took from hourly readings (flag H) are left out."""
    out = {}
    for r in csv.DictReader(io.StringIO(ghcnd)):
        if r['date'] >= begin:
            pair = [float(r[k]) if r.get(k) and r.get(k + '_origin') != 'H' else None for k in ('tmax', 'tmin')]
            if pair != [None, None]:
                out[r['date']] = pair
    return out


def no_gauge(rows, run=200, share=.25):
    """Days whose zero precipitation means no gauge, from (day, amount) rows.

    IEM's daily summaries give 0.0 for years when a station sent no precipitation at all (Pease 1948 to 1955 and 1970 to
    2007). Flags zeros in any run of `run` dry days or more (Phoenix's longest is 160), and in nearly complete years with
    under `share` of the station's usual count of wet days."""
    vals = []
    for day, v in rows:
        try:
            vals.append((day, float(v)))
        except ValueError:
            pass
    vals.sort()
    dry, streak, years = set(), [], {}
    for day, v in [*vals, ('', 1)]:
        if v > 0:
            if len(streak) >= run:
                dry.update(streak)
            streak = []
        else:
            streak.append(day)
        if day:
            y = years.setdefault(day[:4], [0, 0]); y[0] += 1; y[1] += v >= .01
    wet = sorted(w for n, w in years.values() if n >= 300 and w)
    if wet:
        usual = wet[len(wet) * 3 // 4]
        low = {y for y, (n, w) in years.items() if n >= 300 and w < share * usual}
        dry.update(day for day, v in vals if v == 0 and day[:4] in low)
    return dry


def do_station(line, out_dir, cache, idx, known=None, progress=None, gz=False, stop=None):
    """Download or refresh one station. line: 'KCON' or 'KCON 1960'. Adds the station to idx['stations'] and returns its entry.

    known: the built-in station list (from station_list). progress(done, total, message): called as years arrive.
    gz: store data files compressed. stop(): return True to abandon the download (raises Stopped)."""
    parts = line.split()
    icao = parts[0].upper(); start = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else None
    log(f'== {icao}')
    say = (lambda done, total, msg: progress(done, total, msg)) if progress else (lambda *a: None)
    sdir = os.path.join(out_dir, 'data', icao); os.makedirs(sdir, exist_ok=True)
    k = (known or {}).get(icao)
    say(0, 0, 'Looking up the station')
    meta = nws_meta(icao)
    if k:
        for key in ('name', 'lat', 'lon', 'elevM'):
            if meta.get(key) is None:
                meta[key] = k[key]
        if not meta.get('state') and k['us']:
            meta['state'] = k['region']
        meta['net'] = k['net']
    if not meta.get('tz') and BULK and k:      # closed and military airports are not in the NWS list, but IEM knows their time zone
        net = json.loads(text(f"https://iem.weather.im/geojson/network/{k['net']}.geojson"))
        meta['tz'] = next((f['properties'].get('tzname') for f in net['features'] if f['id'] == k['sid']), None)
    if not meta.get('tz'):   # same standard-time fallback the app uses when the NWS has no record of the station
        off = round((meta.get('lon') or 0) / 15)
        meta['tz'] = 'UTC' if off == 0 else f"Etc/GMT{'-' if off > 0 else '+'}{abs(off)}"
        meta['tzApprox'] = True
    tz = meta['tz']
    this_year = dt.date.today().year
    spath = os.path.join(sdir, 'station.json')
    try:
        prev = json.load(open(spath, encoding='utf-8'))
    except Exception:
        prev = {}
    same_tz = prev.get('tz') == tz
    # the IEM identifier: from the station list, or by asking for the latest years
    iem_id = k['sid'] if k else (prev.get('iemId') if same_tz else None)
    if not iem_id:
        for c in ([icao[1:], icao] if len(icao) == 4 and icao[0] == 'K' else [icao]):
            for y in (this_year, this_year - 1):
                if rows_in(text(iem_url(c, y, y, tz, True), stop=stop)) > 0:
                    iem_id = c; break
            if iem_id:
                break
    if not iem_id:
        raise RuntimeError(f'IEM has no hourly reports for {icao}')
    first = start or (k['y0'] if k and k.get('y0') else None)
    last = min(this_year, k['y1']) if k and k.get('y1') else this_year
    probe = first is None           # no known start: go back until a whole request comes back empty
    if probe:
        first = 1928
    known_empty = set(prev.get('emptyYears', [])) if same_tz else set()
    ypath = lambda y: os.path.join(sdir, f'{y}.csv')
    refresh_from = this_year - 1 if dt.date.today().timetuple().tm_yday <= 3 else this_year   # early January: finish last year too
    years, need = [], []
    for y in range(last, first - 1, -1):
        if y < refresh_from and same_tz and have(ypath(y)):
            years.append(y)
        elif y < refresh_from and y in known_empty:
            continue
        else:
            need.append(y)
    blocks = []
    for y in need:   # newest first, consecutive years together, the years being refreshed on their own so they arrive quickly
        b = blocks[-1] if blocks else None
        if b and b[-1] == y + 1 and len(b) < BLOCK_YEARS and b[0] < refresh_from:
            b.append(y)
        else:
            blocks.append([y])
    total, done = len(years) + len(need), len(years)
    stop_below = None
    fetched = []
    groups, found = os.path.join(cache, 'reports', f'{icao}.csv.gz'), []     # highs and lows in the raw reports
    both = BULK and not years and not meta.get('tzApprox') and not os.path.exists(groups)
    for b in blocks:
        ya, yb = b[-1], b[0]
        if stop_below is not None and yb < stop_below:
            total -= len(b); continue
        say(done, total, f'Downloading {ya} to {yb}' if ya != yb else f'Downloading {ya}')
        try:
            if both and yb >= 1996:
                import report_extremes
                t, raw_text = with_raw(iem_id, ya, yb, tz, timeout=IEM_TIMEOUT, stop=stop)
                found += report_extremes.extract(raw_text)
            else:
                t = text(iem_url(iem_id, ya, yb, tz), timeout=IEM_TIMEOUT, stop=stop)
        except Stopped:
            raise
        except Exception as e:
            if BULK and isinstance(e, RuntimeError):
                raise      # kept for good, so a gap must not pass for an empty year
            log(f'  {ya}-{yb}: {e}'); done += len(b); both = False; continue     # ask for the raw reports on their own
        by = split_years(t)
        got = 0
        for y in b:
            n = rows_in(by.get(y, ''))
            if n > 0:
                write_text(ypath(y), by[y], gz); years.append(y); fetched.append(y); got += 1
                known_empty.discard(y)
            elif y < this_year - 1:
                known_empty.add(y)
            done += 1
        log(f'  {ya}-{yb}: {sum(rows_in(v) for v in by.values())} reports in {got} year(s)')
        say(done, total, f'{ya} to {yb} saved' if ya != yb else f'{ya} saved')
        if probe and got == 0 and years and yb < min(years):
            stop_below = ya
    years.sort()
    if not years:
        raise RuntimeError(f'IEM returned no hourly reports for {icao}')
    if probe:
        known_empty = {y for y in known_empty if y > years[0]}
    RULE = 1   # raise when filled-reports.js changes, so stored years are checked again
    filled = clean_reports(sdir, years, fetched, prev.get('reportsChecked', []) if same_tz and prev.get('reportsRule') == RULE else [])
    log(f'  hourly: {len(filled)} blank(s) that IEM had filled with 0 C')
    prev = {**prev, 'reportsChecked': [y for y in years], 'reportsRule': RULE}
    stamp = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
    json.dump({**prev, 'tz': tz, 'iemId': iem_id, 'emptyYears': sorted(known_empty), 'years': years, 'updated': stamp}, open(spath, 'w', encoding='utf-8'))
    files = dict(prev.get('files', {})) if same_tz else {}

    def extra(name, fname, max_age_h, make):
        """Refresh one supporting file unless a recent copy is already there."""
        path = os.path.join(sdir, fname)
        if have(path, 20) and age_hours(path) < max_age_h:
            files[name] = True; return
        if stop and stop():
            raise Stopped()
        say(done, total, f'Updating {name}')
        try:
            v = make()
            if v:
                write_text(path, v if isinstance(v, str) else json.dumps(v), gz and fname.endswith('.csv'))
                files[name] = True
            elif not have(path, 20):
                files[name] = False
        except Stopped:
            raise
        except Exception as e:
            if BULK and isinstance(e, RuntimeError):
                raise
            log(f'  {name}: {e}')
            if not have(path, 20):
                files[name] = False

    ghcn, wban = (prev.get('ghcn'), prev.get('wban')) if prev.get('ghcn') else ghcn_for(icao, cache)
    if ghcn:
        extra('ghcnd', 'ghcnd.csv', 7 * 24, lambda: ghcn_trim(text(f'https://www.ncei.noaa.gov/data/global-historical-climatology-network-daily/access/{ghcn}.csv', timeout=600, pace_iem=False, tries=2)))
    # The 6-hour and 24-hour groups of the raw reports hold the highs and lows that fall between hourly readings.
    extremes, late = {}, set()
    if not meta.get('tzApprox'):
        import report_extremes
        os.makedirs(os.path.join(cache, 'reports'), exist_ok=True)
        if both and found:
            report_extremes.save(groups, sorted(found, key=lambda r: r[0]))
        def raw(a, b):
            say(done, total, f'Reading highs and lows from the {a.year} reports')
            return text(f'{IEM}/cgi-bin/request/asos.py?station={urllib.parse.quote(iem_id)}&data=metar&year1={a.year}&month1={a.month}&day1={a.day}'
                        f'&year2={b.year}&month2={b.month}&day2={b.day}&tz=Etc%2FUTC&format=onlycomma&missing=M&trace=T&direct=no&report_type=3', timeout=IEM_TIMEOUT, stop=stop)
        try:
            rows = report_extremes.update(groups, years[0], raw)
        except Stopped:
            raise
        except Exception as e:
            if BULK and isinstance(e, RuntimeError):
                raise
            log(f'  raw reports: {e}')
            rows = report_extremes.stored(groups)
        extremes, late = report_extremes.daily(rows, report_extremes.standard_offset(tz), believable)
        today = dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=report_extremes.standard_offset(tz))
        extremes = {d: v for d, v in extremes.items() if d < str(today)[:10]}
        log(f'  reports: highs and lows for {len(extremes)} days')

    net = meta.get('net') or (f"{meta['state']}_ASOS" if meta.get('state') else None)
    if net:
        # Keep long daily summaries even where hourly replay starts in 1991.
        def full_daily():
            data = text(f'{IEM}/cgi-bin/request/daily.py?network={net}&stations={iem_id}&sts=1900-01-01&ets={years[-1]}-12-31'
                        '&var=max_temp_f,min_temp_f,precip_in,snow_in,snowd_in&format=csv', stop=stop)
            if not data.startswith('station,day,') or len(data.strip().splitlines()) < 2:
                raise ValueError('empty daily summaries')
            data, changed = screen_daily(data, years, lambda y: read_text(ypath(y)), filled={r[0][:10] for r in filled if r[1] == 'tmpf'})
            log(f'  daily: {len(changed)} extreme(s) ruled out by the hourly reports')
            changed = [(*c, 'hourly') for c in changed]
            if extremes:
                noaa = official_extremes(read_text(os.path.join(sdir, 'ghcnd.csv')), min(extremes))
                wrong = {c[:2] for c in screen_daily('day,max_temp_f,min_temp_f\n' + ''.join(f'{d},{a},{b}\n' for d, (a, b) in noaa.items()),
                                                     [y for y in years if y >= int(min(extremes)[:4])], lambda y: read_text(ypath(y)))[1]}
                data, merged, used = report_extremes.merge(data, extremes, late, noaa, lambda day, field: (day, field) not in wrong)
                write_text(os.path.join(sdir, 'extrema24.json'), json.dumps(used, separators=(',', ':')))
                files['extrema24'] = True
                changed += merged
                log(f'  daily: {len(merged)} highs and lows changed to the reports or NOAA')
            write_text(os.path.join(sdir, 'daily-corrected.csv'), 'day,field,published,used,source\n' + ''.join('%s,%s,%s,%s,%s\n' % c for c in sorted(changed, key=lambda c: c[:2])), False)
            files['fullDaily'], files['dailyScreened'] = True, DAILY_RULE
            return data
        extra('daily', 'daily.csv', 12 if files.get('fullDaily') and files.get('dailyScreened') == DAILY_RULE else 0, full_daily)
    if meta.get('lat') is not None and not BULK:
        extra('pfds', 'pfds.json', 180 * 24, lambda: pfds(meta['lat'], meta['lon']))
        extra('spc', 'spc.json', 30 * 24, lambda: spc_reports(meta['lat'], meta['lon'], cache))
    if meta.get('countyFips') and not BULK:
        extra('usdm', 'usdm.json', 3 * 24, lambda: usdm(meta['countyFips']))
    meta.update({'ghcn': ghcn, 'wban': wban})
    json.dump({'tz': tz, 'iemId': iem_id, 'emptyYears': sorted(known_empty), 'years': years, 'reportsChecked': prev['reportsChecked'], 'reportsRule': RULE, 'updated': stamp, 'files': files, 'ghcn': ghcn, 'wban': wban, 'meta': meta},
              open(spath, 'w', encoding='utf-8'))
    entry = {'iemId': iem_id, 'years': years, 'emptyYears': sorted(known_empty), 'meta': meta, 'files': files}   # emptyYears: the site need not ask IEM for these again
    idx['stations'][icao] = entry
    say(total, total, 'Ready')
    log(f'  {icao}: {len(years)} years ({years[0]} to {years[-1]}), files {files}')
    return entry


def write_index(out_dir, idx):
    idx['updated'] = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
    tmp = os.path.join(out_dir, 'data', 'index.json.tmp')
    json.dump(idx, open(tmp, 'w', encoding='utf-8'), indent=1)
    os.replace(tmp, os.path.join(out_dir, 'data', 'index.json'))


def add_storm_reader(html):
    # Keep the original offline download intact. Adapt its map for the hosted viewer.
    html = (html.replace('<select id=variable', '<select id="plotStyle" aria-label="Map style"><option value="models">Station plots</option><option value="numbers">Colored numbers</option></select><select id=variable', 1)
            .replace('<div id=map>', '<div id=map class=legacy>', 1)
            .replace('<div class=split>', '<link rel="stylesheet" href="../stories/plots.css?v=1"><script src="../station-symbols.js?v=1"></script><script src="../station-model.js?v=15"></script><script src="../stories/plots.js?v=1"></script><div class=split>', 1)
            .replace("for(let j in S){let row=", "const models=ReplayPlots.setup();for(let j in S){let row=", 1)
            .replace('&&r[k]!=null),v=row', '&&(models||r[k]!=null)),v=row', 1)
            .replace('&&x[k]!=null);$(\'raw\')', '&&(models||x[k]!=null));$(\'raw\')', 1)
            .replace('})[j]||[0,0];', '})[j]||[0,0];if(models){let [a,c]=ReplayPlots.layout[j]||[x*100,y*100];dx=a/100-x;dy=c/100-y}', 1)
            .replace("b.onclick=()=>{$('station')", "if(models)ReplayPlots.draw(b,j,row);b.onclick=()=>{$('station')", 1)
            .replace("for(let id of ['station','variable'", "$('plotStyle').oninput=replay;for(let id of ['station','variable'", 1)
            .replace("$(id).oninput=replay;", "$(id).oninput=()=>{if(id==='variable')$('plotStyle').value='numbers';replay()};", 1)
            .replace("toFixed(1)+'°F'", "toFixed(0)+'°F'")
            .replace("g.fillText(+v.toFixed(2)", "g.fillText(+v.toFixed(id==='trend'&&!['1','2'].includes($('variable').value)?2:0)"))
    if any(marker not in html for marker in ('ReplayPlots.draw(', 'ReplayPlots.setup()', 'ReplayPlots.layout', 'id="plotStyle"')):
        raise ValueError('Check the station plot hooks in the 1993 replay template')
    # Reuse the decoded 1993 archive already embedded in the standalone viewer.
    # Give it the bar and tabs the other event tools have.
    html = (html.replace('</style>', '</style><link rel="stylesheet" href="../events/shell.css?v=2"><link rel="stylesheet" href="../site.css?v=1"><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&display=swap" rel="stylesheet"><body data-tab=events><script src="../city-names.js?v=2"></script><script src="../events/shell.js?v=1"></script>', 1)
            .replace('<small>STATION CLIMATE　 /　 07–15 MAR 1993</small>', '', 1))
    if '../events/shell.js' not in html:
        raise ValueError('Check the page head in the 1993 replay template')
    return (html.replace('<div class=split>', '<link rel="stylesheet" href="../stories/imagery.css?v=3"><link rel="stylesheet" href="../stories/briefing.css"><link rel="stylesheet" href="../site.css?v=1"><div id="stormImages"></div><div id="nwsPanel"></div><div class=split>', 1)
            .replace('function replay(){', 'function replay(){window.NwsReader?.tick(Date.UTC(1993,2,7,0,+document.getElementById("clock").value));', 1)
            .replace('<div class="row spread"><h2 id=stamp></h2><div class=row>', '<div class="replayDock" role="group" aria-label="Replay controls"><div class="dockLine"><h2 id=stamp></h2><div id=transport>', 1)
            .replace('id=next>+1 h</button></div></div>', 'id=next>+1 h</button><select id="speed" aria-label="Replay speed"><option value="1400">Slow</option><option value="600" selected>1×</option><option value="350">2×</option><option value="160">5×</option></select></div><label class="repeat"><input id="repeatPlay" type="checkbox"> Loop</label></div>', 1)
            .replace('id=clock aria-label="Replay time">', 'id=clock aria-label="Replay time"></div>', 1)
            .replace("set(+$('clock').value+30);if(+$('clock').value>=12959)stop()},600)",
                     "let t=+$('clock').value;set(t>=12959?0:t+30*(window.StormImages?.stride(30)||1));if(+$('clock').value>=12959&&!$('repeatPlay').checked)stop()},+$('speed').value)",1)
            .replace("$('play').onclick=()=>", "$('speed').onchange=()=>{if(timer){stop();$('play').click()}};$('play').onclick=()=>",1)
            .replace('</html>', '<script src="../stories/imagery.js?v=3"></script><script src="../stories/briefing.js?v=2"></script><script>window.NwsReader?.start({id:"storm93"},stop,D.docs);replay()</script></html>'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='site'); ap.add_argument('--stations', default='stations.txt'); ap.add_argument('--cache', default='cache')
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    root = here if os.path.exists(os.path.join(here, 'index.html')) else os.path.dirname(here)
    os.makedirs(os.path.join(a.out, 'data'), exist_ok=True); os.makedirs(a.cache, exist_ok=True)
    for f in APP_FILES:
        src = os.path.join(root, f)
        if os.path.exists(src):
            os.makedirs(os.path.dirname(os.path.join(a.out, f)) or '.', exist_ok=True)
            shutil.copy(src, os.path.join(a.out, f))
    legacy = os.path.join(a.out, 'storm1993', 'index.html')
    if os.path.isfile(legacy):
        with open(legacy, encoding='utf-8') as f:
            updated = add_storm_reader(f.read())
        with open(legacy, 'w', encoding='utf-8') as f:
            f.write(updated)
    open(os.path.join(a.out, '.nojekyll'), 'w').write('')
    # A code change publishes with the saved data and makes again only what its code makes. See build_plan.py.
    import subprocess, build_plan
    data = os.path.join(a.out, 'data'); make, why = build_plan.plan(root, data, os.environ.get('GITHUB_EVENT_NAME', ''), canceled=build_plan.canceled); failed = []
    log('Build plan:', why, '| making', ', '.join(make) or 'pages only')
    if 'download' in make:
        idx = {'stations': {}}
        known = station_list(root)
        lines = [l.split('#')[0].strip() for l in open(os.path.join(root, a.stations) if not os.path.isabs(a.stations) else a.stations)]
        for line in [l for l in lines if l]:
            try:
                do_station(line, a.out, a.cache, idx, known=known)
            except Exception as e:
                log(f'  station {line}: {e}')
        try:
            json.dump(oni(), open(os.path.join(data, 'oni.json'), 'w'))
        except Exception as e:
            log(f'ONI: {e}')
        write_index(a.out, idx)
    if 'core' in make:
        # Hourly climatology and event files, checked by the same rules as the station pages (quality.js).
        subprocess.run(['node', os.path.join(root, 'false-days.cjs'), data], check=True)
        subprocess.run(['node', os.path.join(root, 'hourly.cjs'), data], check=True)
        subprocess.run([sys.executable, os.path.join(root, 'seasons', 'build.py'), data], check=True)
        subprocess.run(['node', os.path.join(root, 'record-index.cjs'), data,
                        os.path.join(a.cache, 'record-series'), os.path.join(a.cache, 'daily-records')], check=True)
    # Features with their own folder. One that fails keeps its last good files and never stops the build.
    steps = [p.split(':')[1] for p in make if p.startswith('nightly:')]
    if steps:
        if subprocess.run(['node', os.path.join(root, 'nightly', 'run.cjs'), data, a.cache, *steps]).returncode:
            log('::warning::Nightly feature steps did not finish'); failed += ['nightly:' + s for s in steps]
        else:
            with open(os.path.join(data, 'nightly.json')) as f:
                done = json.load(f)['steps']
            failed += ['nightly:' + s for s in steps if not done.get(s, {}).get('ok')]
    if 'feed' in make and subprocess.run(['node', os.path.join(root, 'digest', 'feed.cjs'), data]).returncode:
        failed.append('feed')
    # Each station's finished years in one compact file, for the station pages. Without it they read the yearly files.
    if 'compact' in make and subprocess.run(['node', os.path.join(root, 'fast', 'nightly-history.cjs'), data]).returncode:
        log('::warning::Some compact history files were not made'); failed.append('compact')
    build_plan.save(root, data, make, failed)
    from storage import publish
    publish(a.out)
    with open(os.path.join(data, 'index.json')) as f:
        log('done:', ', '.join(f'{k} ({len(v["years"])} years)' for k, v in json.load(f)['stations'].items()))


if __name__ == '__main__':
    main()
