const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {start}=require('../staged-load.js');
const root=path.join(__dirname,'..'),base={page:'now',y0:1900,y1:2026,first:1948,clim:'last30',thisYear:2026};
// The first stage holds the 30 complete years behind the default normals, plus the current year.
assert.equal(start(base),1996);
assert.equal(start({...base,clim:undefined}),1996);
assert.equal(start({...base,page:undefined}),1996);
// A past end year still leaves 30 complete years.
assert.equal(start({...base,y1:2020}),1991);
// Other climatology periods widen the first stage, or turn it off when they need every year.
assert.equal(start({...base,clim:'normals'}),1991);
assert.equal(start({...base,clim:[1961,1990]}),1961);
assert.equal(start({...base,clim:[2010,2020]}),1996);
assert.equal(start({...base,clim:'all'}),null);
// Pages built on the whole record wait for it.
for(const page of ['records','tables','longrec','trends','events','find','storms','analogs','h','hw','hs','diagnostics'])assert.equal(start({...base,page}),null,page);
// Short records and short requested periods load in one go.
assert.equal(start({...base,first:1991}),null);
assert.equal(start({...base,y0:1991}),null);
assert.equal(start({...base,first:1988}),1996);
assert.equal(start({...base,first:undefined}),1996);
// Shipped everywhere the app expects its scripts.
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
assert.match(read('index.html'),/src="\.\/staged-load\.js\?v=1"/);
assert.match(read('sw.js'),/'\.\/staged-load\.js\?v=1'/);
assert.match(read('refresh.py'),/'staged-load\.js',/);
assert.match(read('refresh.py'),/'emptyYears': sorted\(known_empty\), 'meta'/);
console.log('PASS: staged loading keeps normals complete and leaves whole-record pages alone.');
