"""A folder with a nightly.cjs publishes its page files without a line in refresh.py."""
import os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from refresh import APP_FILES, feature_files

with tempfile.TemporaryDirectory() as root:
    for f in ('snow/nightly.cjs', 'snow/index.html', 'snow/app.js', 'snow/README.md', 'snow/test.cjs', 'snow/make.py', 'snow/.x',
              'snow/img/a.svg', 'snow/tests/b.js', 'other/index.html'):
        os.makedirs(os.path.dirname(os.path.join(root, f)), exist_ok=True)
        open(os.path.join(root, f), 'w').close()
    assert feature_files(root) == ['snow/app.js', 'snow/index.html', 'snow/img/a.svg'], feature_files(root)
assert len(APP_FILES) == len(set(APP_FILES))
print('PASS: feature folders publish their page files.')
