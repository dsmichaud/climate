import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url),'utf8');
for (const [, a, c] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if (c.trim() && !a.includes('application/json')) new vm.Script(c);
}
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+1));
const H = 3600000;
const now = Date.parse('2026-12-08T11:42:00Z'), head = Math.floor(now/H)*H;
const f = (i) => Date.UTC(2026,11,i)/864e5, origin = f(5);
const grid = {
 nDays: 5,
 dayDoy:[340,341,342,343,344],
 T:new Float64Array(120).fill(NaN),
};
grid.T[(f(6)-origin)*24+6] = 28;
grid.T[(f(8)-origin)*24+5] = 40;
const C = {NDOY:366,MON:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
 doyOf:(m,d)=>335+d,quantileSorted:(a,q)=>a[Math.floor((a.length-1)*q)]};
const ctx={C,Data:{dayIndex:(_,y,m,d)=>Date.UTC(y,m,d)/864e5-origin},Astro:{tzOffset:()=>0}};
const {LiveBridge,forecastHourlyRows} = vm.runInNewContext(
 slice('const LiveBridge =','const OfficialCalendar =')+
 slice('  const observedRecordCache = ','  /* ======================= Now ======================= */')+
 '\n({LiveBridge,forecastHourlyRows});',ctx);
assert.equal(LiveBridge.pop(0),0);
assert.equal(LiveBridge.pop(24),20);
assert.equal(LiveBridge.pop(25),30);
assert.equal(LiveBridge.pop(100),100);
const iso=(at)=>new Date(at).toISOString();
assert.equal(LiveBridge.pressure([[1001,iso(now-3*H-1)]],now),null);
assert.equal(LiveBridge.pressure([[1000,iso(now-4*H)],[1015,iso(now-H)]],now),1015);
const obs=[{at:head-5*60000,value:38,source:'NWS'},{at:head-2*60000,value:36,source:'NWS'},{at:now+60000,value:200,source:'NWS'}];
assert.equal(LiveBridge.buckets(obs,now).get(head).value,36);
assert.equal(LiveBridge.buckets([{at:now,value:35}],now).get(head).value,35);
const fc=(at,t)=>({startTime:iso(at),temperature:t,temperatureUnit:'F',isDaytime:true});
const rows=forecastHourlyRows({grid},[fc(head-H,99),fc(head,77),fc(head+H,43)],'UTC',[],new Map(),obs,now);
const at=(h)=>rows.find(r=>r.at===head+h*H);
assert.equal(at(0).value,undefined);
assert.equal(at(0).observed.value,36);
assert.equal(at(-1).observed,null);
assert.equal(at(-1).value,undefined);
assert.equal(at(1).value,43);
assert.equal(at(1).observed,null);
assert.equal(at(-6).observed.value,40);
assert.equal(at(-53).observed.value,28);
assert.equal(at(0).observedPct,null); // insufficient same-hour archive values
assert.ok(forecastHourlyRows({grid},null,'UTC',[],new Map(),obs,now).some(r=>r.observed?.value===36));
console.log('PASS: exact obs timestamps, hourly deduplication, archive handoff, genuine gaps, no future obs, pressure freshness, and PoP.');
assert.equal(rows.length,337);
assert.equal(rows.filter(r=>Math.abs(r.at-head)<=24*H).length,49);
const wind=LiveBridge.forecastWind({windSpeed:'8 to 12 mph',windDirection:'WNW'});
assert.equal(wind.wind,10);
assert.equal(wind.dir,292.5);
assert.ok(Number.isNaN(LiveBridge.forecastWind({windSpeed:'8 mph',windDirection:'VRB'}).dir));
assert.deepEqual({...LiveBridge.barbParts(65*1.150779)},{flags:1,full:1,half:true});
const raw=(valid,metar='KPSM 290455Z AUTO')=>({valid,metar});
const hist=LiveBridge.historicSlots([
 raw('2026-10-28 23:55'),
 raw('2026-10-29 00:55'),
 raw('2026-10-29 01:55','KCON 290555Z AUTO'),
 raw('2026-10-29 04:40'),
 raw('2026-10-29 06:55'),
 raw('2026-10-29 06:55','KPSM 291055Z COR'),
 raw('2026-10-29 23:55')
],'2026-10-29','KPSM',i=>i===1);
assert.deepEqual([...hist.keys()],[0,7]);
assert.match(hist.get(7).r.metar,/COR/);
console.log('PASS: 24-hour and 7-day windows, wind barb increments, same-station historical fill, and midnight rollover.');

const T=new Float64Array(3*24).fill(NaN),Td=new Float64Array(3*24).fill(NaN);
for(let h=0;h<24;h++){
  T[h]=40+h/4; T[24+h]=50+h/4; Td[h]=30+h/4; Td[24+h]=34+h/4;
}
for(let h=0;h<24;h+=3){T[48+h]=70+h/4;Td[48+h]=60+h/4;}
const cohort={nDays:3,dayDoy:[343,343,343],dayY:[1980,2000,1950],dayM:[11,11,11],dayD:[8,8,8],T,Td};
const comparison=forecastHourlyRows({grid:cohort},[],'UTC',[],new Map(),[],now);
for(const [h,r] of [6,7].map(h=>[h,comparison.find(x=>x.at===Date.UTC(2026,11,8,h))])){
  assert.equal(r.coTMax,50+h/4);
  assert.equal(r.coTdMax,34+h/4);
  assert.equal(r.tMax,(h===6?70:50)+h/4);
  assert.equal(r.tdMax,(h===6?60:34)+h/4);
  assert.equal(r.tCohortN,2);
  assert.equal(r.tRecordN,h===6?3:2);
}
Td[25]=NaN;
const gaps=forecastHourlyRows({grid:cohort},[],'UTC',[],new Map(),[],now).find(x=>x.at===Date.UTC(2026,11,8,6));
assert.equal(gaps.coTdMax,null);assert.equal(gaps.tdMax,61.5);
console.log('PASS: Same 24-hour historical cohort removes sampling jumps without changing actual records.');
