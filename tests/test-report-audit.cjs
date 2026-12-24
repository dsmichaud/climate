'use strict';
const assert=require('node:assert/strict');
const {clock,boundaries,reports,record,audit}=require('../cli-audit.cjs');
const {summarize}=require('../climate-check.js');
const {rows}=require('../report-audit.js');
const cal=clock(2025,'America/New_York');
assert.equal(cal.standard,-5);
assert.equal(clock(2024,'America/New_York').dates.length,366);
assert.equal(clock(2025,'America/Phoenix').summer.size,0);
const r={station:'KCON',valid:'2025-06-23',product:'202506240830-KGYX-CDUS41-CLICON-CCA',
  high:97,high_record:94,high_record_years:[1888,1975,2020],low:59,low_record:44,low_record_years:[1931],
  precip:'T',precip_record:1.23,precip_record_years:[1960],snow:0,snow_record:'T',snow_record_years:[1900]};
const partial={...r,product:'202506240459-KGYX-CDUS41-CLICON'};
assert.ok(reports('KCON',cal,[partial]).get(r.valid).early);
assert.equal(reports('KCON',cal,[r,partial]).get(r.valid).early,false);
assert.throws(()=>reports('KCON',cal,[{...r,station:'KPSM'}]));
assert.throws(()=>reports('KCON',cal,[{...r,product:r.product.replace('KGYX','KBOX')}]));
assert.throws(()=>reports('KCON',cal,[{...r,valid:'2025-02-29'}]));
const obs=['valid,tmpf',...Array.from({length:24},(_,h)=>'2025-06-23 '+String(h).padStart(2,'0')+':50,'+(h?79:55)),'2025-06-24 00:50,97'];
const hourly=boundaries(obs.join('\n'),cal);
assert.deepEqual(hourly[r.valid],[[79,97],[55,79]]);
assert.deepEqual(boundaries(obs.slice(0,-1).join('\n'),cal),{});
assert.deepEqual(boundaries(obs.slice(7).join('\n'),cal),{});
assert.deepEqual(boundaries(obs.join('\n'),clock(2025,'America/Phoenix')),{});
assert.deepEqual(record('hi',[94,[1975]],97,2025,[2025]),[97,[2025]]);
assert.deepEqual(record('lo',[32,[1960]],32,2025,[1960,2025]),[32,[1960,2025]]);
const data={area:[['1960-06-23',91,44,1.24,0],['1975-06-23',94,45,0,0],['2025-06-23',97,59,'T',0],['2026-06-23',101,55,3,0]],
  iem:[['2025-06-23',96.8,58,0.0001,null]]};
const book={id:'KCON',area:'CONthr',sources:{}};
for(const code in data)book.sources[code]=summarize(code,data[code],'2026-12-24');
const a=audit(book,data,cal,reports('KCON',cal,[r]),hourly,'current');
const test=mode=>rows(a,mode).filter(x=>x.k).map(x=>x.status);
assert.deepEqual(test('records'),['Match','Year differs','Value differs','Excluded']);
assert.deepEqual(test('iem'),['Match','Value differs','Excluded','Excluded']);
assert.deepEqual(test('hours'),['Standard only','Neither']);
assert.equal(rows(a,'records').filter(x=>x.status==='No report').length,364);
const b=audit(book,data,cal,new Map(),hourly,'offline');
assert.equal(b.hasCLI,false);
assert.ok(rows(b,'iem').every(x=>x.gap));
assert.equal(rows(b,'hours')[0].left,'97°F');
console.log('Annual comparisons, tie years, traces, gaps, identity, corrections and day boundaries passed.');
(async()=>{
  const {retrieve}=require('../cli-audit.cjs');
  const waits=[];
  let tries=0;
  const retrieved=await retrieve(async()=>{
    tries++;
    if(tries===1)throw Error('fetch failed');
    if(tries===2)return {ok:false,status:503};
    return {ok:true,json:async()=>({results:[r]})};
  },'KCON',2025,cal,ms=>waits.push(ms));
  assert.deepEqual(waits,[2000,4000]);
  assert.equal(retrieved.byDate.size,1);
  let failures=0;
  await assert.rejects(retrieve(async()=>{failures++;throw Error('offline')},'KCON',2025,cal,()=>{}),/offline/);
  assert.equal(failures,4);
})().catch(e=>{console.error(e);process.exitCode=1});
