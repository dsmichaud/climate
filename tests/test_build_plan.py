import datetime as dt, json, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import build_plan as B

# The real parts hold the files they are known to use, and never the pages.
real = B.parts(ROOT)
assert 'quality.js' in real['core'] and 'events/build.cjs' in real['core'] and 'rain-screen.cjs' in real['core']
assert {'country/map.json', 'city/normals.json.gz', 'snow-depth.js', 'nightly/records.cjs'} <= set(real['nightly:city'])
assert 'stations.txt' in real['download'] and 'fast/pack.js' in real['compact']
assert not any(n.endswith('.html') or n in ('index.html', 'sw.js', 'site.css', 'city/app.js') for f in real.values() for n in f)

with tempfile.TemporaryDirectory() as tmp:
    root, data = Path(tmp) / 'r', Path(tmp) / 'd'
    for n, text in {'refresh.py': "APP_FILES = [\n    'a.js',\n]\nAPP_FILES += x()\nget = 1\n", 'stations.txt': 'KPSM', 'clean-reports.cjs': '', 'false-days.cjs': "require('./quality.js')", 'quality.js': '1',
                    'hourly.cjs': '', 'seasons/build.py': '', 'record-index.cjs': '', 'nightly/step.cjs': "require('./records.cjs')", 'nightly/records.cjs': '', 'city/nightly.cjs': "'../country/map.json'",
                    'country/nightly.cjs': "'map.json'", 'country/map.json': '[]', 'digest/feed.cjs': '', 'fast/nightly-history.cjs': '', 'index.html': 'a'}.items():
        (root / n).parent.mkdir(parents=True, exist_ok=True); (root / n).write_text(text)
    data.mkdir(); now = dt.datetime(2027, 1, 1, tzinfo=dt.timezone.utc); every = list(B.hashes(root))
    ask = lambda event='push', hours=1: B.plan(root, data, event, now + dt.timedelta(hours=hours))[0]
    assert ask() == every, 'nothing saved'
    (data / 'index.json').write_text('{"stations": {"KPSM": {}}}'); B.save(root, data, every, now=now)
    assert ask() == [] and ask('schedule') == every and ask('workflow_dispatch') == every and ask('') == every and ask(hours=31) == every
    (root / 'index.html').write_text('b'); (root / 'refresh.py').write_text("APP_FILES = [\n    'a.js',\n    'b.js',\n]\nAPP_FILES += y()\nget = 1\n")
    assert ask() == [], 'pages and the list of page files'
    (root / 'country/map.json').write_text('[1]'); assert ask() == ['nightly:city', 'nightly:country', 'feed']
    B.save(root, data, ask(), ['nightly:city'], now); assert ask() == ['nightly:city'], 'one that failed is made again'
    assert json.loads((data / 'built.json').read_text())['downloaded'] == now.isoformat()
    B.save(root, data, ask(), now=now + dt.timedelta(hours=5)); assert ask() == [] and ask(hours=31) == every, 'the age is that of the download'
    def broken(): raise OSError('no answer')
    due = lambda hours: B.plan(root, data, 'push', now + dt.timedelta(hours=8), lambda: now + dt.timedelta(hours=hours))[0]
    assert due(6) == every and due(-1) == [], 'a push does the download of a nightly run it pushed out, once'
    assert B.plan(root, data, 'push', now + dt.timedelta(hours=8), broken)[0] == [], 'GitHub does not answer'
    (root / 'quality.js').write_text('2'); assert ask() == every[1:]
    B.save(root, data, ask(), now=now); (root / 'stations.txt').write_text('KCON'); assert ask() == every
print('PASS: a code change makes again only what its code makes.')
