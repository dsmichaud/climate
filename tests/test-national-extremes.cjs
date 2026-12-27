const assert=require('node:assert/strict');
const {decode,url,extras}=require('../national-extremes.js');
const {rank}=require('../regional-extremes.js');
const now=Date.parse('2026-12-16T01:00:00Z');
const airports=[
 {id:'KAAA',sid:'AAA',region:'NH',country:'US',lat:43,lon:-71},
 {id:'PABC',sid:'PABC',region:'AK',country:'US',lat:60,lon:-150},
 {id:'PHAB',sid:'PHAB',region:'HI',country:'US',lat:21,lon:-157},
 {id:'CAA1',sid:'CAA1',region:'ON',country:'CA',lat:44,lon:-79},
 {id:'TJAA',sid:'TJAA',region:'PR',country:'US',lat:18,lon:-66},
 {id:'PMDY',sid:'PMDY',region:'HI',country:'US',lat:28,lon:-177}
];
const feed=['station,valid,lon,lat,tmpf,dwpf,sknt,gust,vsby,mslp,p01i,wxcodes',
'AAA,2026-12-16 00:58,-71,43,33,17,22,M,0.25,990,0,-SN',
'AAA,2026-12-15 17:00,-71,43,61,50,28,55,1,1003,1.1,GR',
'AAA,2026-12-16 00:30,91,22,120,60,19,23,1,1005,0,M',
'PABC,2026-12-16 00:55,-150,60,-30,-37,50,63,0.25,980,M,+SN',
'PHAB,2026-12-16 00:55,-157,21,79,62,3,M,M,M,T,M',
'CAA1,2026-12-16 00:50,-79,44,91,77,4,M,0,M,2,GR',
'TJAA,2026-12-16 00:50,-66,18,95,77,4,M,0,M,2,GR',
'PMDY,2026-12-16 00:50,-177,28,95,77,4,M,0,M,2,GR'].join('\n');
const d=decode(feed,airports,{now,hours:24});
assert.deepEqual([...d.rows.keys()],['KAAA','PABC','PHAB']);
const cur=rank(d.stations,d.rows,{now,hours:3,limit:10,extras});
const day=rank(d.stations,d.rows,{now,hours:24,latest:false,limit:10,extras});
assert.equal(cur.count,3);
assert.equal(day.count,4);
assert.equal(cur.leaders[0].top[1].value,33);
assert.equal(day.leaders[0].top[1].value,61);
assert.equal(day.leaders.find(x=>x.key==='precip').top[0].value,1.1);
assert.equal(day.wx.find(x=>x.label==='Hail reported').stations[0].s.id,'KAAA');
assert.match(url(now,24),/sts=2026-12-15T01%3A00Z/);
assert.match(url(now,24),/ets=2026-12-16T01%3A00Z/);
console.log('PASS: U.S. scope, report windows, duplicate station ID disambiguation, missing fields, precipitation and unusual reports.');
const {scope}=require('../national-extremes.js');
assert.deepEqual(scope(airports,'48').map(s=>s.id),['KAAA']);
assert.equal(scope(airports,'world').length,airports.length);
const canadian=scope(airports,'country-CA');
assert.deepEqual([...decode(feed,canadian,{now,hours:3,scoped:true}).rows.keys()],['CAA1']);
assert.equal(scope([{continent:'AN'},{continent:'AS'}],'continent-AN').length,1);
