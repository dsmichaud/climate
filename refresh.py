#!/usr/bin/env python3
"""Station Climate nightly data step.

Runs on GitHub Actions (or any computer with Python 3.9+, standard library only).
For each station in stations.txt it downloads the hourly METAR archive from the
Iowa Environmental Mesonet year by year, the NWS daily climate report, the
GHCN-Daily long record, NOAA Atlas 14 precipitation frequency, US Drought Monitor
county statistics and nearby Storm Prediction Center reports, plus the Oceanic
Nino Index. It then assembles the site (index.html and app files plus data/) in
the output folder. Completed years are downloaded once and kept by the workflow
cache, so a nightly run only refreshes the current year.

    python refresh.py --out site --stations stations.txt
"""
import argparse, csv, datetime as dt, io, json, math, os, re, shutil, sys, time, urllib.error, urllib.parse, urllib.request

UA = 'StationClimate/2.0 (GitHub Actions data step)'
IEM = 'https://mesonet.agron.iastate.edu'
VARS = ['tmpf', 'dwpf', 'drct', 'sknt', 'gust', 'skyc1', 'skyc2', 'skyc3', 'skyc4', 'skyl1', 'skyl2', 'skyl3', 'skyl4', 'p01i', 'wxcodes',
        'alti', 'mslp', 'vsby', 'peak_wind_gust', 'ice_accretion_1hr']
STATE_FIPS = {'AL': '01', 'AK': '02', 'AZ': '04', 'AR': '05', 'CA': '06', 'CO': '08', 'CT': '09', 'DE': '10', 'DC': '11', 'FL': '12', 'GA': '13', 'HI': '15', 'ID': '16', 'IL': '17',
              'IN': '18', 'IA': '19', 'KS': '20', 'KY': '21', 'LA': '22', 'ME': '23', 'MD': '24', 'MA': '25', 'MI': '26', 'MN': '27', 'MS': '28', 'MO': '29', 'MT': '30', 'NE': '31',
              'NV': '32', 'NH': '33', 'NJ': '34', 'NM': '35', 'NY': '36', 'NC': '37', 'ND': '38', 'OH': '39', 'OK': '40', 'OR': '41', 'PA': '42', 'RI': '44', 'SC': '45', 'SD': '46',
              'TN': '47', 'TX': '48', 'UT': '49', 'VT': '50', 'VA': '51', 'WA': '53', 'WV': '54', 'WI': '55', 'WY': '56', 'PR': '72'}
APP_FILES = ['index.html', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'README.md']
_last_iem = [0.0]


def log(*a):
    print(*a, flush=True)


def get(url, accept=None, timeout=300, tries=4, pace_iem=True):
    """GET with retries; IEM requests are spaced at least 1.1 s apart as IEM asks."""
    for k in range(tries):
        if pace_iem and 'iastate.edu' in url:
            wait = _last_iem[0] + 1.1 - time.time()
            if wait > 0:
                time.sleep(wait)
            _last_iem[0] = time.time()
        req = urllib.request.Request(url, headers={'User-Agent': UA, **({'Accept': accept} if accept else {})})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 400, 422):
                raise
            log(f'  HTTP {e.code} for {url[:120]}; retry {k + 1}')
        except Exception as e:  # network hiccup
            log(f'  {type(e).__name__} for {url[:120]}; retry {k + 1}')
        time.sleep(5 * (k + 1))
    raise RuntimeError(f'failed after {tries} tries: {url[:160]}')


def text(url, **kw):
    return get(url, **kw).decode('utf-8', 'replace')


def iem_url(station, year, tz, with_meta=False):
    q = [f'station={urllib.parse.quote(station)}'] + [f'data={v}' for v in VARS] + [
        f'year1={year}', 'month1=1', 'day1=1', f'year2={year + 1}', 'month2=1', 'day2=1', f'tz={urllib.parse.quote(tz)}', 'format=onlycomma',
        f'latlon={"yes" if with_meta else "no"}', f'elev={"yes" if with_meta else "no"}', 'missing=M', 'trace=0.0001', 'direct=no', 'report_type=3']
    return f'{IEM}/cgi-bin/request/asos.py?' + '&'.join(q)


def rows_in(csv_text):
    return max(0, len([l for l in csv_text.split('\n') if l and not l.startswith('#')]) - 1)


def nws_meta(icao):
    try:
        j = json.loads(text(f'https://api.weather.gov/stations/{icao}', accept='application/geo+json', pace_iem=False))
    except Exception as e:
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
    out = io.StringIO(); w = csv.writer(out); w.writerow(['date', 'tmax', 'tmin', 'prcp', 'snow', 'snwd'])
    f1 = lambda v, fn, d: '' if math.isnan(v) else f'{fn(v):.{d}f}'
    for r in rd:
        w.writerow([r.get('DATE', '')[:10], f1(num(r.get('TMAX')), tf, 1), f1(num(r.get('TMIN')), tf, 1), f1(num(r.get('PRCP')), pf, 2),
                    f1(num(r.get('SNOW')), lambda x: x / 25.4, 1), f1(num(r.get('SNWD')), lambda x: x / 25.4, 0)])
    return out.getvalue()


def pfds(lat, lon):
    t = text(f'https://hdsc.nws.noaa.gov/cgi-bin/hdsc/new/cgi_readH5.py?lat={lat:.4f}&lon={lon:.4f}&type=pf&data=depth&units=english&series=ams', pace_iem=False)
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
    t = text(url, accept='application/json', pace_iem=False)
    try:
        return json.loads(t)
    except Exception:
        return list(csv.DictReader(io.StringIO(t)))


def spc_reports(lat, lon, cache, radius_mi=25):
    """Tornado, hail and wind reports within radius_mi from the SPC severe weather database (files cached for 30 days)."""
    listing = text('https://www.spc.noaa.gov/wcm/data/', pace_iem=False)
    out = []
    for kind, pat in (('torn', r'href="(\d{4}-\d{4}_actual_tornadoes\.csv)"'), ('hail', r'href="(\d{4}-\d{4}_hail\.csv)"'), ('wind', r'href="(\d{4}-\d{4}_wind\.csv)"')):
        names = sorted(set(re.findall(pat, listing)))
        if not names:
            log(f'  no SPC {kind} file found'); continue
        name = names[-1]; path = os.path.join(cache, name)
        if not os.path.exists(path):
            for old in os.listdir(cache):
                if old.endswith(name.split('_', 1)[1]) and old != name:
                    os.remove(os.path.join(cache, old))
            open(path, 'wb').write(get('https://www.spc.noaa.gov/wcm/data/' + name, timeout=600, pace_iem=False))
        with open(path, newline='', encoding='utf-8', errors='replace') as f:
            for r in csv.DictReader(f):
                try:
                    la, lo = float(r['slat']), float(r['slon'])
                except Exception:
                    continue
                d = 3958.8 * 2 * math.asin(math.sqrt(math.sin(math.radians(la - lat) / 2) ** 2 + math.cos(math.radians(lat)) * math.cos(math.radians(la)) * math.sin(math.radians(lo - lon) / 2) ** 2))
                if d <= radius_mi:
                    out.append({'date': r.get('date') or f"{r['yr']}-{int(r['mo']):02d}-{int(r['dy']):02d}", 'type': kind, 'mag': r.get('mag', ''), 'lat': la, 'lon': lo, 'dist': round(d, 1)})
    out.sort(key=lambda x: x['date'])
    return {'radiusMi': radius_mi, 'reports': out}


def oni():
    t = text('https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt', pace_iem=False)
    out = []
    for line in t.splitlines():
        m = re.match(r'^([A-Z]{3})\s+(\d{4})\s+(-?[\d.]+)\s+(-?[\d.]+)$', line.strip())
        if m:
            out.append({'season': m.group(1), 'year': int(m.group(2)), 'anom': float(m.group(4))})
    return out


def do_station(line, out_dir, cache, idx):
    parts = line.split()
    icao = parts[0].upper(); start = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else None
    log(f'== {icao}')
    sdir = os.path.join(out_dir, 'data', icao); os.makedirs(sdir, exist_ok=True)
    meta = nws_meta(icao); tz = meta.get('tz') or 'UTC'
    this_year = dt.date.today().year
    cands = [icao[1:], icao] if len(icao) == 4 and icao[0] == 'K' else [icao]
    iem_id = None
    for c in cands:
        for y in (this_year, this_year - 1):
            t = text(iem_url(c, y, tz, True))
            if rows_in(t) > 0:
                iem_id = c; break
        if iem_id:
            break
    if not iem_id:
        log(f'  no IEM data for {icao}; skipped'); return
    years, empty_run = [], 0
    y = this_year
    while y >= (start or 1928):
        path = os.path.join(sdir, f'{y}.csv')
        if y < this_year and os.path.exists(path) and os.path.getsize(path) > 200:
            years.append(y); empty_run = 0; y -= 1; continue
        try:
            t = text(iem_url(iem_id, y, tz))
        except Exception as e:
            log(f'  {y}: {e}'); y -= 1; continue
        n = rows_in(t)
        if n > 0:
            open(path, 'w').write(t); years.append(y); empty_run = 0
            log(f'  {y}: {n} reports')
        else:
            empty_run += 1
            if start is None and empty_run >= 3:
                break
        y -= 1
    years.sort()
    files = {}
    if years:
        try:
            net = f"{meta.get('state')}_ASOS" if meta.get('state') else None
            if net:
                t = text(f'{IEM}/cgi-bin/request/daily.py?network={net}&stations={iem_id}&sts={years[0]}-01-01&ets={years[-1]}-12-31&var=max_temp_f,min_temp_f,precip_in,snow_in,snowd_in&format=csv')
                open(os.path.join(sdir, 'daily.csv'), 'w').write(t); files['daily'] = True
        except Exception as e:
            log(f'  daily climate report: {e}'); files['daily'] = False
    ghcn, wban = ghcn_for(icao, cache)
    if ghcn:
        try:
            trimmed = ghcn_trim(text(f'https://www.ncei.noaa.gov/data/global-historical-climatology-network-daily/access/{ghcn}.csv', timeout=600, pace_iem=False))
            if trimmed:
                open(os.path.join(sdir, 'ghcnd.csv'), 'w').write(trimmed); files['ghcnd'] = True
        except Exception as e:
            log(f'  GHCN-Daily {ghcn}: {e}'); files['ghcnd'] = False
    if meta.get('lat') is not None:
        for name, fn in (('pfds', lambda: pfds(meta['lat'], meta['lon'])), ('spc', lambda: spc_reports(meta['lat'], meta['lon'], cache))):
            try:
                v = fn()
                if v:
                    json.dump(v, open(os.path.join(sdir, f'{name}.json'), 'w')); files[name] = True
            except Exception as e:
                log(f'  {name}: {e}'); files[name] = False
    if meta.get('countyFips'):
        try:
            json.dump(usdm(meta['countyFips']), open(os.path.join(sdir, 'usdm.json'), 'w')); files['usdm'] = True
        except Exception as e:
            log(f'  US Drought Monitor: {e}'); files['usdm'] = False
    meta.update({'ghcn': ghcn, 'wban': wban})
    idx['stations'][icao] = {'iemId': iem_id, 'years': years, 'meta': meta, 'files': files}
    log(f'  {icao}: {len(years)} years ({years[0] if years else "-"} to {years[-1] if years else "-"}), files {files}')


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
            shutil.copy(src, os.path.join(a.out, f))
    open(os.path.join(a.out, '.nojekyll'), 'w').write('')
    idx = {'updated': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%MZ'), 'stations': {}}
    lines = [l.split('#')[0].strip() for l in open(os.path.join(root, a.stations) if not os.path.isabs(a.stations) else a.stations)]
    for line in [l for l in lines if l]:
        try:
            do_station(line, a.out, a.cache, idx)
        except Exception as e:
            log(f'  station {line}: {e}')
    try:
        json.dump(oni(), open(os.path.join(a.out, 'data', 'oni.json'), 'w'))
    except Exception as e:
        log(f'ONI: {e}')
    json.dump(idx, open(os.path.join(a.out, 'data', 'index.json'), 'w'), indent=1)
    log('done:', ', '.join(f'{k} ({len(v["years"])} years)' for k, v in idx['stations'].items()))


if __name__ == '__main__':
    main()
