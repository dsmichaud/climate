const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../record-finder.js').test, html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const g={t0:Date.UTC(2026,11,14)/864e5,nDays:2,dayY:[2026,2026],dayM:[11,11],dayD:[14,15],dayDoy:[347,348],T:new Float64Array(48).fill(NaN),Td:new Float64Array(48).fill(NaN)};
g.T[7]=60;g.Td[8]=61;
const ls=T.liveSlots([{valid:'2026-12-14 23:51',tmpf:'58',dwpf:'56'},{valid:'2026-12-15 06:51',tmpf:'60',dwpf:'59'},{valid:'2026-12-15 07:20',tmpf:'62',dwpf:'60'},{valid:'2026-12-15 10:51',tmpf:'64',dwpf:'61'},{valid:'2026-12-15 23:51',tmpf:'85',dwpf:'80'}],'2026-12-15',g);
assert.equal(ls.get(24).T,58);
assert.equal(ls.get(31).time,'06:51');
assert.equal(ls.has(48),false);
for(const [query,value] of [['warmest December at 7 am',60],['highest December dewpoint',61]]){
 const rows=T.collect({grid:g},T.parse(query),{},ls).rows;
 assert.deepEqual(rows.map(r=>r.rank),[1,1]); assert.equal(rows[1].value,value);
 assert.ok(rows[1].report);assert.ok(!rows[0].report);
}
assert.ok(Number.isNaN(g.T[31]));
let now=Date.parse('2026-12-15T19:00:00Z'), sequence=0, calls=0;
require('../station-weather.js');
const ctx={StationWeather:globalThis.StationWeather,Date:class extends Date {static now(){return now;}},URLSearchParams,getJSON:async()=>{
 calls++; if(sequence===1)throw Error('offline');
 return {features:[{properties:{timestamp:'2026-12-15T18:55:00Z',temperature:{value:17},dewpoint:{value:sequence===0?16:null}}}]};
}};
const from=html.indexOf('  const recentCache'),to=html.indexOf('  /* ---------- live NWS products',from);
const fetchRecent=vm.runInNewContext(html.slice(from,to)+'fetchRecent;',ctx);
(async()=>{
 const meta={id:'KCON'};
 assert.equal((await fetchRecent(meta))[0].td,60.8);
 now+=181000;sequence=1;
 assert.equal((await fetchRecent(meta))[0].value,62.6);
 now+=1000;sequence=2;const before=calls;
 assert.equal((await fetchRecent(meta))[0].td,60.8);
 assert.ok(calls>before);
 now+=49*3600e3;sequence=1;
 assert.equal((await fetchRecent(meta)).length,0);
 console.log('PASS: same-day ranking and ties; service outage preserves valid observations and can recover immediately.');
})().catch(e=>{console.error(e);process.exitCode=1;});
