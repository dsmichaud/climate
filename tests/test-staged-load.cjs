const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {start,usable,saved}=require('../staged-load.js');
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
// A saved copy opens only for a request it fully answers.
const copy={req:[1900,2026],period:[1948,2026]};
assert(usable(copy,1900,2026));assert(usable(copy,1948,2026));
assert(usable(copy,1880,2026),'the station is known to start in 1948');
assert(!usable(copy,1991,2026),'a shorter period has its own records');
assert(!usable(copy,1900,2020));
assert(!usable(copy,1900,2027),'a new year needs a new load');
assert(!usable({req:[1948,2026],period:[1948,2026]},1900,2026),'earlier years may exist');
assert(usable({req:[1900,2026],period:[1950,1998]},1900,2027),'a closed station stays complete');
// Saved years: the current year never counts against a station, a real gap does.
const have=new Set([2020,2021,2022,2023,2024,2025]);
assert(saved(have,{y0:2020,y1:2026,thisYear:2026}));assert(saved(have,{y0:2019,y1:2026,thisYear:2026}));
assert(!saved(have,{y0:2010,y1:2026,thisYear:2026}));assert(!saved(new Set(),{y0:2025,y1:2026,thisYear:2026}));
assert(!saved(new Set(),{y0:2026,y1:2026,thisYear:2026}));
// Shipped everywhere the app expects its scripts.
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
assert.match(read('index.html'),/src="\.\/staged-load\.js\?v=2"/);
assert.match(read('sw.js'),/'\.\/staged-load\.js\?v=2'/);
assert.match(read('refresh.py'),/'staged-load\.js',/);
assert.match(read('refresh.py'),/'emptyYears': sorted\(known_empty\), 'meta'/);
console.log('PASS: staged loading keeps normals complete and leaves whole-record pages alone.');
