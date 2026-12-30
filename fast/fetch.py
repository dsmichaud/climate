"""Copy the published station CSV files from the live site, for the storage trial. python3 fast/fetch.py DATA"""
import json, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
SITE = 'https://dsmichaud.github.io/climate/data/'
out = Path(sys.argv[1])

def get(name):
    for k in range(4):
        try:
            with urllib.request.urlopen(SITE + name, timeout=60) as r:
                return r.read()
        except OSError:
            if k == 3:
                raise

def save(name):
    p = out / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(get(name))

names = []
for code, st in json.loads(get('index.json'))['stations'].items():
    names += [f'{code}/{y}.csv.gz' for y in st['years']]
    names += [f'{code}/{n}.csv.gz' for n in ('daily', 'ghcnd') if st.get('files', {}).get(n)]
with ThreadPoolExecutor(6) as pool:
    list(pool.map(save, names))
print(len(names), 'files')
