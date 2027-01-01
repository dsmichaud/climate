'use strict';
// canada.js: a gauge's hours land in the right local hour, replace IEM's zeros, and give today's total.
const assert=require('node:assert/strict');
const C=require('../canada.js'),{canadian}=require('../snow/airports.cjs');
require('../live-stations.js');
const H=36e5,sec=s=>Date.parse(s)/1000,near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' is not '+b);
const file={gauges:[['1','Far Town',19],['2','Own Field',.4]],
  spans:[[sec('2026-01-01T00:00Z'),sec('2026-06-01T00:00Z'),0],[sec('2026-06-01T00:00Z'),sec('2026-12-31T06:00Z'),1]],
  hours:{t0:sec('2026-07-01T05:00Z'),n:6,wet:[1,254,2,508],none:[[4,1]]},
  days:{first:'2026-07-01',tmax:[250,null,null],prcp:[-1,254,null],snow:[0,-1,null],snwd:[null,508,null]}};
{ // the daily record: units, traces, and no row for a day without values
  const d=C.days(file);assert.deepEqual([...d.keys()],['2026-07-01','2026-07-02']);
  near(d.get('2026-07-01').tmax,77);assert.equal(d.get('2026-07-01').prcp,.0001);near(d.get('2026-07-02').prcp,1);near(d.get('2026-07-02').snwd,20);
  assert.ok(Number.isNaN(d.get('2026-07-02').tmax));assert.equal(C.days(null),null);
}
const hours=C.hours(file);
assert.deepEqual(hours.map(([t,v])=>[new Date(t).toISOString().slice(11,13),+v.toFixed(3)]),[['05',0],['06',1],['07',0],['08',2],['10',0]]);
{ // the hour ending 2 AM in Toronto is the report at 2 AM; missing hours stay blank and IEM's zeros go
  const t0=Date.UTC(2026,6,1)/864e5,g={t0,nH:48,P:new Float64Array(48)};
  C.place(g,hours,()=>-4*H);
  near(g.P[2],1);near(g.P[4],2);assert.equal(g.P[1],0);assert.ok(Number.isNaN(g.P[5]));assert.equal(g.P[6],0);assert.ok(Number.isNaN(g.P[12]));
}
{ // clocks go back at 06 UTC: 1 AM comes twice and holds both hours
  const t0=Date.UTC(2026,10,1)/864e5,g={t0,nH:24,P:new Float64Array(24)},at=h=>Date.UTC(2026,10,1,h);
  C.place(g,[[at(5),.1],[at(6),.2],[at(7),.3]],t=>(t<at(6)?-4:-5)*H);
  near(g.P[1],.3);near(g.P[2],.3);
}
{ // Newfoundland's half hour goes to the nearest hour, as its reports do
  const t0=Date.UTC(2026,0,1)/864e5,g={t0,nH:24,P:new Float64Array(24)};C.place(g,[[Date.UTC(2026,0,1,8),.1]],()=>-3.5*H);near(g.P[5],.1);
}
{ // without a gauge, years of nothing but zeros are blanked and real amounts stay
  const g={P:new Float64Array(8766*2)};g.P[9000]=.2;C.place(g,null,()=>0);
  assert.ok(Number.isNaN(g.P[5]));assert.equal(g.P[9001],0);assert.equal(g.P[9000],.2);
}
assert.deepEqual(C.join([[1,0],[2,0]],[[2,9],[3,1]]),[[1,0],[2,0],[3,1]]);
assert.deepEqual(C.decode({features:[['2026-12-31T02:00:00Z',2.54],['2026-12-31T01:00:00Z',0],['2026-12-31T03:00:00Z',932.3],['2026-12-31T03:20:00Z',1],['2026-12-31T04:00:00Z',null]].map(([t,v])=>({properties:{'date_tm-value':t,pcpn_amt_pst1hr:v}}))}).map(r=>+r[1].toFixed(2)),[0,.1]);
{ // today's total: the gauge's hours count once each, whatever IEM and the report text say
  const mid=Date.parse('2026-12-31T05:00Z'),now=mid+3*H+20*60000;
  const reports=[0,1,2,3].map(k=>({at:mid+k*H,temp:40,precip:0,raw:`CYYZ 31${String(5+k).padStart(2,'0')}00Z AUTO 05/04 A2990 RMK P0050 SLP100`}));
  const rows=C.today(reports,[[mid,9],[mid+H,.1],[mid+2*H,0],[mid+3*H,.25]]),v=StationLive.daily(rows,mid,now);
  near(v.precip,.35);assert.equal(v.precipComplete,true);assert.equal(v.at,mid+3*H);assert.equal(v.hi,40);
  const gap=StationLive.daily(C.today(reports,[[mid+H,.1]]),mid,now);near(gap.precip,.1);assert.equal(gap.precipComplete,false);
  const none=StationLive.daily(C.today(reports.map(r=>({...r,raw:r.raw.replace(/P0050 /,'')})),[]),mid,now);
  assert.ok(Number.isNaN(none.precip),'IEM’s zeros are not a measurement');
  near(StationLive.daily(C.today(reports.map(r=>({...r,at:r.at-5*60000})),null),mid,now).precip,1.5);     // amounts in the report text count when there is no gauge
}
{ // names appear only for a gauge away from the airport
  assert.deepEqual(C.away(file),[{name:'Far Town',km:19}]);assert.deepEqual(C.away(file,2027),[]);
  assert.equal(C.at(file,'2026-02-01').name,'Far Town');assert.equal(C.at(file,'2026-07-01'),null);assert.equal(C.at(file,'2025-07-01'),null);
  assert.equal(C.now(file,Date.parse('2027-01-02')).id,'2');assert.equal(C.now(file,Date.parse('2027-03-02')),null);assert.equal(C.first(file),2026);
}
{
  const [a]=canadian({CYYZ:{name:'Toronto',prov:'ON',lat:43.7,lon:-79.6,elev:173,y0:1949,own:[['6158731','x',.1],['6158733','y',0]],gauges:[]}});
  assert.deepEqual([a.id,a.state,a.elev,a.own],['CYYZ','ON',568,['CAN06158731','CAN06158733']]);
}
(async()=>{ // ranks use the whole daily record, not the years loaded, unless the setting says so
  const {prepare,fromDaily,compute}=require('../history-ranks.js'),rows=new Map();
  for(let y=1940;y<=2026;y++)rows.set(y+'-07-01',{tmax:y===1950?100:70+y%7,tmin:50,prcp:y%3?0:.5,snow:0});
  rows.set('1939-07-01',{tmax:40,tmin:60,prcp:NaN,snow:NaN});                   // a high below the low
  const f=fromDaily('CYYZ',rows,'Environment Canada').fields;
  assert.deepEqual([f.hi.years,f.p.years,new Date(f.hi.base*864e5).getUTCFullYear()],[87,87,1940]);
  const g={dayY:[2026],dayM:[6],dayD:[1],nDays:1,y0:2026,y1:2026,cli:{snow:[0]},gaugeFile:{},officialDaily:rows},R={grid:g,daily:{Tmax:[90],Tmin:[50]}};
  const full=await prepare(R,{id:'CYYZ'},[0],false,[0],'2026-12-31'),r=compute(full.fields,full.start,full.end,'day',full.current,full.limit);
  assert.deepEqual([r.hi.n,r.hi.high,r.hi.first,full.fields.hi.name],[87,2,1940,'Environment Canada']);
  const few=await prepare(R,{id:'CYYZ'},[0],true,[0],'2026-12-31');assert.equal(few.fields.hi.data.length,1);
  console.log('PASS: Canadian rain and snow.');
})().catch(e=>{console.error(e);process.exit(1)});
