"""Download, check and store the airports of the states in fast/region.txt.

    python3 fast/region.py WORK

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
THIS_YEAR = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=2)).year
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


def main():
    start = time.time()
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
            one(i, home)
            row[0] = 0
        except Exception as e:
            why = f'{type(e).__name__}: {str(e)[:300]}'
            print(f'FAILED {i}: {why}', flush=True)
            try:
                (home / 'failed.txt').write_text(why)
                put(home / 'failed.txt', f'failed/{i}-{int(time.time())}.txt')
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
