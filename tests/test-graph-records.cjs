const assert=require('node:assert/strict');
const {modeFor,summarize,selectSources,chartRecords,acisSeries,csvSeries}=require('../climate-check.js');
const until='2026-12-24';
const airport=summarize('iem',[
 ['1948-11-23',66,40,0,null],['1999-11-23',68,50,1,null],
 ['2026-11-23',67.6,49,0.3,null],['2026-12-24',100,8,3,null]
],until);
const area=summarize('area',[
 ['1868-11-23',67,42,'T',0],['2026-11-23',68,49,0.3,3.5]
],until);
const loaded=summarize('loaded',[['2026-11-23',68,49,.3,3.5]],until);
const all={iem:airport,area,loaded};
const auto=selectSources(all,'auto');
assert.equal(auto.hi,airport);
assert.equal(auto.snow,area);
assert.equal(airport.stats.hi.years,3);
assert.equal(airport.records.hi['12-24'],undefined);
assert.equal(selectSources(all,'loaded').hi,loaded);
assert.equal(selectSources(all,'area').hi,area);
assert.equal(selectSources(all,'airport').snow,undefined);
assert.equal(selectSources({loaded},'auto').hi,loaded);
assert.equal(modeFor('KPSM','area'),'auto');
assert.equal(modeFor('KCON','area'),'area');
assert.equal(modeFor('KCON',undefined),'auto');
const R={grid:{y0:2026,y1:2026,dayM:[10],dayD:[23],dayY:[2026],cli:{snow:[3.5]}},daily:{Tmax:[68],Tmin:[49],P:[.3]}};
const result=chartRecords(R,[0],auto);
const tied=result.entries.find(r=>r.kind==='hi');
assert.deepEqual(tied.prev,{v:68,y:1999,d:-1});
assert.ok(tied.tie);
assert.equal(result.extreme(0,'lo').y,1948);
assert.equal(result.entries.find(r=>r.kind==='snow').prev.v,0);
assert.equal(result.entries.some(r=>r.kind==='hiLo'),false);
const city=chartRecords(R,[0],selectSources(all,'area'));
assert.equal(city.entries.find(r=>r.kind==='hi').prev.y,1868);
assert.equal(city.entries.find(r=>r.kind==='hi').tie,false);
R.daily.P[0]=1.87;
const diff=chartRecords(R,[0],auto);
assert.ok(!diff.entries.some(r=>r.kind==='p'));
assert.equal(diff.unconfirmed.find(r=>r.kind==='p').record,'1.00 in');
const leap=csvSeries('iem','day,max_temp_f,min_temp_f,precip_in,snow_in\n2020-02-29,51,38,0,0\n2021-03-01,77,45,1,0',until);
assert.equal(leap.records.hi['02-29'][0],51);
assert.equal(leap.records.hi['03-01'][0],77);
assert.throws(()=>acisSeries('KCON','CONthr',{meta:{sids:['BOSthr 9']},data:[['1990-11-01',78,50,0,0]]},until));
const port=acisSeries('KPWM','PWMthr',{meta:{sids:['PWMthr 9']},data:[['1911-12-23',80,42,2.14,0],['2025-12-23',55,24,.5,0]]},until);
assert.equal(port.records.p['12-23'][0],2.14);
assert.equal(port.records.hi['12-23'][0],55);
console.log('PASS: graph record selection, earlier ties, differing readings, station identity and leap day.');
