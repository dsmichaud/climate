"""Copy the stored airports of airports/index.json from the storage bucket into SITE/airports/, for the site build.

    python3 fast/airports.py SITE

A file that is missing leaves that airport's page to load from Iowa State, as before it was stored.
"""
import json, os, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent


def main(site):
    want = json.loads((ROOT / 'airports' / 'index.json').read_text())['stations']
    out = Path(site) / 'airports'; out.mkdir(parents=True, exist_ok=True)
    names = ['daily.csv.gz', 'ghcnd.csv.gz', 'extrema24.json', 'history.bin.gz']
    cmd = ['aws', 's3', 'cp', f"s3://{os.environ['BUCKET']}/stations/", str(out), '--recursive', '--only-show-errors', '--exclude', '*',
           *[x for n in names for x in ('--include', f'*/{n}')], '--endpoint-url', os.environ['ENDPOINT']]
    for _ in range(3):
        if not subprocess.run(cmd).returncode:
            break
    missing = []
    for d in out.iterdir():
        if d.is_dir() and d.name not in want:      # stored, but not on the site
            for f in d.iterdir(): f.unlink()
            d.rmdir()
    for i, s in want.items():
        missing += [f'{i}/{f}' for f in s['files'] if not (out / i / f).is_file()]
    size = sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    print(f'{len(want)} airports, {size / 1e6:.0f} MB, {len(missing)} files missing')
    if missing:
        print('::warning::Stored airport files missing:', ', '.join(missing[:20]))


if __name__ == '__main__':
    main(sys.argv[1])
