"""Compress annual METAR files after derived products are built. Safe on cache restores."""
import gzip, hashlib, json, os, re
from pathlib import Path
from datetime import datetime, timezone

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def publish(site):
    root = Path(site)
    data = root / 'data'
    idx = json.loads((data / 'index.json').read_text())
    archive = {}
    raw_bytes = packed_bytes = 0
    for station in sorted(data.iterdir()):
        if not station.is_dir() or not re.fullmatch('[A-Z0-9]{3,4}', station.name):
            continue
        for csv in station.glob('[0-9][0-9][0-9][0-9].csv'):
            raw = csv.read_bytes()
            packed = gzip.compress(raw, compresslevel=6, mtime=0)
            dest = csv.with_suffix('.csv.gz')
            tmp = dest.with_suffix('.gz.tmp')
            tmp.write_bytes(packed)
            if gzip.decompress(tmp.read_bytes()) != raw:
                raise ValueError(f'Archive round trip failed for {csv}')
            tmp.replace(dest)
            csv.unlink()
    for code, st in idx['stations'].items():
        years = {}
        for year in sorted(st['years']):
            dest = data / code / f'{year}.csv.gz'
            raw = gzip.decompress(dest.read_bytes())
            if not raw.startswith(b'station,valid,') or b'\n' not in raw:
                raise ValueError(f'Invalid annual CSV {dest}')
            raw_bytes += len(raw)
            packed_bytes += dest.stat().st_size
            years[str(year)] = {'sha256': digest(raw), 'bytes': len(raw)}
        archive[code] = {'tz': st['meta']['tz'], 'years': years}
    last = datetime.now(timezone.utc).year - 1
    (data / 'archives.json').write_text(json.dumps({'through':last,'stations':archive},sort_keys=True))
    idx['annualCompression'] = 'gzip'
    (data / 'index.json').write_text(json.dumps(idx, indent=1))
    files = [p for p in root.rglob('*') if p.is_file()]
    total = sum(p.stat().st_size for p in files)
    report = (f'### Pages storage\n\n{total/1e6:.2f} MB in {len(files):,} files. '
              f'Annual observations compressed from {raw_bytes/1e6:.2f} to {packed_bytes/1e6:.2f} MB. '
              f'Budget used {total/1e7:.1f}% of 1,000 MB.\n')
    print(report)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f:
            f.write(report)
    if total >= 950_000_000:
        raise SystemExit('::error::Pages build exceeds the 950 MB safety threshold.')
    if total >= 800_000_000:
        print('::warning::Pages build exceeds 800 MB. Review storage before expanding.')
