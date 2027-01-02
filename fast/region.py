"""Download, check and store the airports of the states in fast/region.txt.

    python3 fast/region.py WORK
    python3 fast/region.py WORK --year [ID ...]      adds the year that just finished to the airports already stored

For each airport: the station's files as the nightly build makes them, the entry check over its whole history, special and
20-minute reports of finished years, and one compact history. They go to the storage bucket under stations/ID/.
status.json goes last, so an airport that has one is complete and is skipped next time. One that fails leaves a note under
failed/ and gets one more try in a later job. Nothing on the site changes.
Several airports are worked on at once (WORKERS), but they share one lock, so IEM still gets one request at a time, IEM_GAP
seconds apart. One airport's checking and packing fills the time another spends waiting for its download.
"""
import datetime as dt, json, os, queue, shutil, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
WORK = Path(sys.argv[1]).resolve()
WORK.mkdir(parents=True, exist_ok=True)
os.environ.update(BULK='1', IEM_BLOCK='20', IEM_LOCK=str(WORK / 'iem.lock'))     # refresh.py reads these, here and in the checks
import refresh

# A year is finished two days after it ends. By then every time zone has left it and IEM has its last reports.
THIS_YEAR = int(os.environ.get('THIS_YEAR') or (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=2)).year)
BUCKET, ENDPOINT = os.environ['BUCKET'], os.environ['ENDPOINT']
WORKERS = int(os.environ.get('WORKERS') or 3)
LIMIT = 5.2 * 3600          # leave before the job is stopped
KEEP = ['station.json', 'daily.csv.gz', 'ghcnd.csv.gz', 'extrema24.json', 'history.bin.gz', 'specials.bin.gz', 'check.md']


def aws(*a, **kw):
    return subprocess.run(['aws', 's3', *map(str, a), '--endpoint-url', ENDPOINT], capture_output=True, text=True, **kw)


def stored():
    r = aws('ls', f's3://{BUCKET}/stations/', '--recursive')
    if r.returncode and r.stderr.strip():
        raise RuntimeError(r.stderr.strip())
    return {l.split('/')[-2]: l[:16] for l in r.stdout.split('\n') if l.endswith('/status.json')}     # airport: when


def failures():
    """{airport: tries that failed}"""
    out = {}
    for l in aws('ls', f's3://{BUCKET}/failed/').stdout.split('\n'):
        if l.strip():
            i = l.split()[-1].split('-')[0]; out[i] = out.get(i, 0) + 1
    return out


def put(path, key):
    kind = 'application/json' if key.endswith('.json') else 'text/markdown' if key.endswith('.md') else 'application/octet-stream'
    r = aws('cp', path, f's3://{BUCKET}/{key}', '--content-type', kind, '--cache-control', 'public, max-age=3600', '--only-show-errors')
    if r.returncode:
        raise RuntimeError(r.stderr.strip())


def specials(sdir, st):
    """Special reports, which hold the 20-minute ones too, for finished years."""
    out = sdir / 'specials'; out.mkdir()
    years = [y for y in st['years'] if y < THIS_YEAR]
    for i in range(0, len(years), 20):
        b = years[i:i + 20]
        url = refresh.iem_url(st['iemId'], b[0], b[-1], st['tz']).replace('report_type=3', 'report_type=4')
        by = refresh.split_years(refresh.text(url, timeout=refresh.IEM_TIMEOUT))
        for y in b:
            if refresh.rows_in(by.get(y, '')):
                t = by[y]
                (out / f'{y}.csv').write_text(t if t.endswith('\n') else t + '\n')
    subprocess.run(['node', ROOT / 'fast' / 'specials.cjs', sdir], check=True)


def one(sid, WORK):
    data = WORK / 'data'
    shutil.rmtree(data, ignore_errors=True)
    (WORK / f'{sid}.json').unlink(missing_ok=True)
    page = ROOT / 'checkup' / 'entries' / f'{sid}.md'
    r = subprocess.run(['node', ROOT / 'tools' / 'entry-check.cjs', WORK, sid], timeout=3600, capture_output=True, text=True)
    print(r.stdout[-6000:] + r.stderr[-800:], flush=True)
    sdir = data / sid
    st = json.loads((sdir / 'station.json').read_text())     # no file: the download itself failed
    result, notes = 'Not checked', []
    if page.exists():
        t = page.read_text()
        result = t.split('**')[1].rstrip('.')
        notes = [l[2:] for l in t.split('## To settle')[1].split('##')[0].split('\n') if l.startswith('- ') and l != '- Nothing found.']
        shutil.move(page, sdir / 'check.md')
    specials(sdir, st)
    subprocess.run(['node', ROOT / 'fast' / 'nightly-history.cjs', data, '1'], check=True, env={**os.environ, 'THIS_YEAR': str(THIS_YEAR)})
    entry = json.loads((data / 'index.json').read_text())['stations'][sid]
    for name in KEEP:
        if (sdir / name).exists():
            put(sdir / name, f'stations/{sid}/{name}')
    status = {'id': sid, 'result': result, 'notes': notes, 'years': st['years'], 'emptyYears': st['emptyYears'], 'compact': entry.get('compact'),
              'meta': entry['meta'], 'iemId': st['iemId'], 'files': {n: (sdir / n).stat().st_size for n in KEEP if (sdir / n).exists()},
              'updated': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')}
    (WORK / 'status.json').write_text(json.dumps(status))
    put(WORK / 'status.json', f'stations/{sid}/status.json')
    print(f'STORED {sid} {result} {len(st["years"])} years {sum(status["files"].values())} bytes', flush=True)


def unpack(packed, into):
    """The yearly CSVs of a compact file, exactly as they went in."""
    into.mkdir(exist_ok=True)
    subprocess.run(['node', '-e', """const P=require(process.argv[1]),fs=require('fs'),h=P.unpack(new Uint8Array(require('zlib').gunzipSync(fs.readFileSync(process.argv[2]))));
        for(const [n] of h.parts)fs.writeFileSync(process.argv[3]+'/'+n,P.csv(h,n))""", ROOT / 'fast' / 'pack.js', packed, into], check=True)


def splice(old, new, day, key):
    """The old lines before `day`, then the new ones from it on."""
    a, b = old.strip().split('\n'), new.strip().split('\n')
    if a[0] != b[0]:
        raise RuntimeError('the columns have changed')
    return '\n'.join([a[0], *(l for l in a[1:] if key(l) < day), *(l for l in b[1:] if key(l) >= day)]) + '\n'


def add_year(sid, WORK, year):
    """Downloads only `year` and what has come since, and puts it behind the stored years. The check's findings stay."""
    data, old, sdir = WORK / 'data', WORK / 'old', WORK / 'data' / sid
    shutil.rmtree(data, ignore_errors=True); shutil.rmtree(old, ignore_errors=True)
    (WORK / 'cache' / 'reports' / f'{sid}.csv.gz').unlink(missing_ok=True)
    data.mkdir(parents=True); (WORK / 'cache').mkdir(exist_ok=True)
    if aws('cp', f's3://{BUCKET}/stations/{sid}/', old, '--recursive', '--only-show-errors').returncode:
        raise RuntimeError('the stored files could not be read')
    status = json.loads((old / 'status.json').read_text())
    idx = {'stations': {}}
    refresh.do_station(f'{sid} {year}', str(WORK), str(WORK / 'cache'), idx, refresh.station_list(str(ROOT)), gz=True)
    st = json.loads((sdir / 'station.json').read_text())
    if st['tz'] != status['meta']['tz'] or year not in st['years']:
        raise RuntimeError(f"{'no reports for the year' if st['tz'] == status['meta']['tz'] else 'the time zone has changed'}")
    jan1 = f'{year}-01-01'
    daily = refresh.read_text(str(sdir / 'daily.csv'))
    if (old / 'daily.csv.gz').exists() and daily:
        iday = daily.split('\n', 1)[0].split(',').index('day')
        refresh.write_text(str(sdir / 'daily.csv'), splice(refresh.read_text(str(old / 'daily.csv')), daily, jan1, lambda l: l.split(',')[iday]), True)
    past = json.loads((old / 'extrema24.json').read_text()) if (old / 'extrema24.json').exists() else {}
    fresh = json.loads((sdir / 'extrema24.json').read_text()) if (sdir / 'extrema24.json').exists() else {}
    if past or fresh:
        (sdir / 'extrema24.json').write_text(json.dumps({**{d: v for d, v in past.items() if d < jan1}, **{d: v for d, v in fresh.items() if d >= jan1}}, separators=(',', ':')))
    years = sorted({*(y for y in status['years'] if y < year), *st['years']})
    if status.get('compact'):
        unpack(old / 'history.bin.gz', old / 'years')
        for f in (old / 'years').iterdir():
            if int(f.stem) < year:
                refresh.write_text(str(sdir / f.name), f.read_text(), True)
    missing = [y for y in years if y < THIS_YEAR and not (sdir / f'{y}.csv.gz').exists()]
    if missing:
        raise RuntimeError(f'years missing: {missing}')
    specials(sdir, {**st, 'years': [year]})        # leaves specials/ behind, with this year in it
    if (old / 'specials.bin.gz').exists():
        unpack(old / 'specials.bin.gz', old / 'sp')
        for f in (old / 'sp').iterdir():
            if int(f.stem) < year:
                shutil.copy(f, sdir / 'specials' / f.name)
        subprocess.run(['node', ROOT / 'fast' / 'specials.cjs', sdir], check=True)
    st.update({'years': years, 'emptyYears': sorted({*status['emptyYears'], *st['emptyYears']} - set(years))})
    (sdir / 'station.json').write_text(json.dumps(st))
    idx['stations'][sid]['years'] = years
    refresh.write_index(str(WORK), idx)
    subprocess.run(['node', ROOT / 'fast' / 'nightly-history.cjs', data, '1'], check=True, env={**os.environ, 'THIS_YEAR': str(THIS_YEAR)})
    compact = json.loads((data / 'index.json').read_text())['stations'][sid].get('compact')
    if not compact or compact['to'] != year or compact['from'] != years[0]:
        raise RuntimeError(f'the compact history is not whole: {compact}')
    for name in KEEP:
        if (sdir / name).exists():
            put(sdir / name, f'stations/{sid}/{name}')
    status.update({'years': years, 'emptyYears': st['emptyYears'], 'compact': compact, 'updated': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'),
                   'files': {**status['files'], **{n: (sdir / n).stat().st_size for n in KEEP if (sdir / n).exists()}}})
    (WORK / 'status.json').write_text(json.dumps(status))
    put(WORK / 'status.json', f'stations/{sid}/status.json')
    print(f"YEAR {sid} {compact['from']} to {compact['to']}, {status['files']['history.bin.gz']} bytes", flush=True)


def need_year(year, only):
    """Stored airports that reported in `year` or later but whose compact history ends before it."""
    d = WORK / 'statuses'
    aws('cp', f's3://{BUCKET}/stations/', d, '--recursive', '--exclude', '*', '--include', '*/status.json', '--only-show-errors')
    all_ = [json.loads(f.read_text()) for f in sorted(d.glob('*/status.json'))]
    out = [s['id'] for s in all_ if s['years'][-1] >= year and (s.get('compact') or {}).get('to', 0) < year and (not only or s['id'] in only)]
    print(f'{len(all_)} stored, {len(out)} need {year}', flush=True)
    return out


def airports_to_do():
    lines = [l for l in (ROOT / 'fast' / 'region.txt').read_text().split('\n') if not l.startswith('#')]
    states = [w for l in lines if not l.startswith('AGAIN') for w in l.split()]
    again = {i: ' '.join(l.split()[1:3]) for l in lines if l.startswith('AGAIN') for i in l.split()[3:]}      # AGAIN 2026-12-31 19:00 ID ...
    on_site = {l.split()[0] for l in (ROOT / 'stations.txt').read_text().split('\n') if l.strip() and not l.startswith('#')}
    known = refresh.station_list(str(ROOT))
    # State by state, so that neighbors' daily records are already here
    ids = sorted((i for i, k in known.items() if k['us'] and k['region'] in states and i not in on_site), key=lambda i: (states.index(known[i]['region']), i))
    done, tried = stored(), failures()
    done = {i for i, when in done.items() if when >= again.get(i, '')}      # one stored before the time given is made again
    ids.sort(key=lambda i: i not in again)
    todo = [i for i in ids if i not in done and tried.get(i, 0) < 2]
    print(f'{len(ids)} airports, {len(set(ids) & done)} stored, {len(todo)} to do. Given up after two tries:', *[i for i in ids if i not in done and tried.get(i, 0) >= 2], flush=True)
    return todo


def main():
    start = time.time()
    adding, job, where = '--year' in sys.argv, one, 'failed'
    if adding:
        todo = need_year(THIS_YEAR - 1, set(sys.argv[3:]))
        job, where = (lambda i, home: add_year(i, home, THIS_YEAR - 1)), 'failed-year'
    else:
        todo = airports_to_do()
    # Each worker has its own folder, so two airports never write the same file. The first one's cache is the one kept.
    spare = queue.Queue()
    for n in range(WORKERS):
        home = WORK / f'w{n}' if n else WORK
        if n and (WORK / 'cache').exists() and not (home / 'cache').exists():
            shutil.copytree(WORK / 'cache', home / 'cache')
        home.mkdir(exist_ok=True)
        spare.put(home)
    failed, lock, row = [], threading.Lock(), [0]

    def work(i):
        if row[0] >= 6:      # six in a row: the fault is Iowa State's or ours, not the airports'
            return
        if time.time() - start > LIMIT:
            with lock:
                if 'time' not in failed:
                    print('Out of time. Run it again for the rest.', flush=True); failed.append('time')
            return
        home = spare.get()
        try:
            job(i, home)
            row[0] = 0
        except Exception as e:
            why = f'{type(e).__name__}: {str(e)[:300]}'
            print(f'FAILED {i}: {why}', flush=True)
            try:
                (home / 'failed.txt').write_text(why)
                put(home / 'failed.txt', f'{where}/{i}-{int(time.time())}.txt')
            except Exception as x:
                print(f'  not noted: {x}', flush=True)
            with lock:
                failed.append(i); row[0] += 1
        finally:
            spare.put(home)
    with ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(work, todo))
    print('Not stored:', failed or 'none')     # the next job goes on from here


if __name__ == '__main__':
    main()
