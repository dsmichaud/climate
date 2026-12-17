const assert = require('node:assert/strict');
const hist = require('../station-history.js');
const comp = require('../station-time-compare.js');
const H = 24, ts = s => Date.parse(s+'T00:00:00Z') / 864e5;
const presence=new Uint8Array(H).fill(1,0,17);
assert.deepEqual(hist.coverage({nDays:1, dayY:[2026],routinePresent:presence},0),
 [{year:2026,days:1,hours:17,coveredDays:1,pct:71,perCoveredDay:'17.0'}]);
assert.equal(comp.scope('day','2026-12-01').length,24);
assert.equal(comp.scope('month','2024-02-10').length,29);
assert.equal(comp.scope('month','2023-02-10').length,28);
assert.equal(comp.scope('last30','2026-01-03')[0].label,'2025-12-05');
assert.equal(comp.scope('year','2026-12-01')[1].days.length,28);
const t0=ts('1991-01-01'), nDays=ts('2027-01-01')-t0;
const dayY=Array.from({length:nDays},(_,i)=>new Date((i+t0)*864e5).getUTCFullYear());
const T=new Float32Array(nDays*24).fill(40), Td=new Float32Array(nDays*24).fill(32);
for(let h=(ts('2026-12-01')-t0)*24;h<(ts('2026-12-01')-t0+1)*24;h++){T[h]=50;Td[h]=37;}
const D={Tavg:new Float32Array(nDays).fill(45),Tmax:new Float32Array(nDays).fill(55)};
const entry={grid:{nDays,t0,dayY,T,Td},R:{daily:D}};
const bins=comp.scope('day','2026-12-01');
assert.deepEqual(comp.compute(entry,bins)[7],{label:'07:00',obs:50,normal:40,n:1,expected:1,refN:1});
assert.equal(comp.compute(entry,bins,'Td')[7].obs,37);
assert.equal(comp.compute(entry,comp.scope('month','2026-12-01'),'high')[0].obs,55);
console.log('PASS: post-finalization reporting coverage and date comparison scopes/metrics.');
