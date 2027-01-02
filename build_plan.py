"""Which parts of a site build a code change needs. refresh.py asks this before it downloads anything.

A nightly build downloads every station's new data and makes everything again. A code change only publishes the page files
with the data already saved, unless the code that makes some of that data changed too. Each part is known by a hash of the
files it is made with: its own code, every local file that code requires, and every local file it names. The hashes of the
last build are kept beside the data, in data/built.json.

    python3 build_plan.py            lists the files behind each part
"""
import datetime as dt, hashlib, json, os, re, urllib.request
from pathlib import Path

HOURS = 30                     # data older than this is downloaded again whatever changed
CORE = ['false-days.cjs', 'hourly.cjs', 'seasons/build.py', 'record-index.cjs']
NAMED = re.compile(r'''(['"`])([\w./-]+\.(?:cjs|mjs|js|py|json|gz|txt|csv))\1''')
LISTS = re.compile(r'^APP_FILES = \[.*?^\]\n|^APP_FILES \+= .*?\n', re.M | re.S)


def files(root, starts):
    """These files and, in turn, every local file they name. Page files are left out: index.html changes all the time."""
    root, todo, seen = Path(root).resolve(), [Path(root).resolve() / s for s in starts], set()
    while todo:
        f = todo.pop()
        if f in seen or not f.is_file() or root not in f.parents:
            continue
        seen.add(f)
        if f.suffix not in ('.cjs', '.mjs', '.js', '.py') or f.name == 'refresh.py':
            continue
        text = f.read_text(encoding='utf-8')
        names = [m[1] for m in NAMED.findall(text)]
        names += [m + '.py' for m in re.findall(r'^\s*(?:from|import) (\w+)', text, re.M)] if f.suffix == '.py' else []
        todo += [(base / n).resolve() for n in names for base in (f.parent, root)]
    return sorted(f.relative_to(root).as_posix() for f in seen)


def parts(root):
    """{part: its files}, in the order they are made."""
    root = Path(root)
    out = {'download': files(root, ['refresh.py', 'stations.txt', 'clean-reports.cjs']), 'core': files(root, CORE)}
    for f in sorted(root.glob('*/nightly.cjs')):
        out['nightly:' + f.parent.name] = files(root, [f'{f.parent.name}/nightly.cjs', 'nightly/step.cjs'])
    out['feed'] = files(root, ['digest/feed.cjs'])
    out['compact'] = files(root, ['fast/nightly-history.cjs'])
    return out


def content(root, name):
    raw = (Path(root) / name).read_bytes()
    return LISTS.sub('', raw.decode('utf-8')).encode() if name == 'refresh.py' else raw    # a new page file needs no new data


def hashes(root):
    out = {}
    for part, names in parts(root).items():
        h = hashlib.sha256()
        for n in names:
            h.update(n.encode() + b'\0' + content(root, n) + b'\0')
        out[part] = h.hexdigest()[:16]
    return out


def canceled():
    """When the last nightly or hand-started run that never ran was due, or None. GitHub keeps one run waiting, so a push that
    arrives while another build is at work takes the waiting nightly run's place. That push then has to do its download."""
    times = []
    for event in ('schedule', 'workflow_dispatch'):
        url = f"{os.environ['GITHUB_API_URL']}/repos/{os.environ['GITHUB_REPOSITORY']}/actions/workflows/refresh.yml/runs?event={event}&status=cancelled&per_page=1"
        ask = urllib.request.Request(url, headers={'Authorization': f"Bearer {os.environ['GITHUB_TOKEN']}", 'Accept': 'application/vnd.github+json'})
        with urllib.request.urlopen(ask, timeout=30) as r:
            times += [dt.datetime.fromisoformat(x['created_at'].replace('Z', '+00:00')) for x in json.load(r)['workflow_runs']]
    return max(times, default=None)


def plan(root, data, event='', now=None, canceled=lambda: None):
    """(parts to make again, why). Only a push may reuse saved data."""
    new, now = hashes(root), now or dt.datetime.now(dt.timezone.utc)
    everything = list(new)
    if event != 'push':
        return everything, 'nightly or started by hand'
    try:
        old = json.loads((Path(data) / 'built.json').read_text())
        last = dt.datetime.fromisoformat(old['downloaded'])
        age = (now - last).total_seconds() / 3600
        assert json.loads((Path(data) / 'index.json').read_text())['stations']
    except Exception:
        return everything, 'no saved data'
    if age > HOURS:
        return everything, f'saved data is {age:.0f} hours old'
    try:
        missed = canceled()
    except Exception as e:
        missed = None; print(f'Could not ask GitHub about canceled nightly runs: {type(e).__name__}: {e}', flush=True)
    if missed and missed > last:
        return everything, f'the nightly run of {missed:%Y-%m-%d %H:%M} UTC was canceled before it ran'
    changed = [p for p in new if old['parts'].get(p) != new[p]]
    if 'download' in changed:
        return everything, 'the download code or the station list changed'
    if 'core' in changed:
        return [p for p in everything if p != 'download'], 'the code behind the station files changed'
    if 'nightly:country' in changed and 'feed' not in changed:
        changed.append('feed')                                       # it reads the country ranks
    return changed, 'changed: ' + ', '.join(changed) if changed else 'only page files changed'


def save(root, data, made, failed=(), now=None):
    """Notes what was made. A part that failed is made again next time."""
    path, now = Path(data) / 'built.json', now or dt.datetime.now(dt.timezone.utc)
    try:
        old = json.loads(path.read_text())
    except Exception:
        old = {'parts': {}}
    new = hashes(root)
    done = {p: new[p] if p in made and p not in failed else None if p in failed else old['parts'].get(p) for p in new}
    path.write_text(json.dumps({'downloaded': now.isoformat() if 'download' in made else old.get('downloaded'),
                                'parts': {p: h for p, h in done.items() if h}}))


if __name__ == '__main__':
    for part, names in parts(Path(__file__).resolve().parent).items():
        print(f'{part}: {", ".join(names)}')
