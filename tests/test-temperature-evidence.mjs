import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
function extract(a,b){
  const start=html.indexOf(a),end=html.indexOf(b,start);
  assert.ok(start>0&&end>start);
  return html.slice(start,end);
}
const C={cT:x=>x,cdT:x=>x,cP:x=>x,pU:()=>"in",tU:()=>'°F'};
const Data={dayIndex:(g,y,m,d)=>g.dayY.findIndex((v,i)=>v===y&&g.dayD[i]===d&&g.dayM[i]===m)};
const A2={records:r=>r.records};
const {evidence,recordsSet,cliTemp,cliCumulative}=vm.runInNewContext([
  extract('const DailyEvidence =','  return {combine,fallFreeze,snowfall,temperatures};'),
  'return {temperatures};})();',
  extract('  function recordsSet(R, days)','  return { query, ordinal'),
  extract('  function recordMarks(days','  function cliAccum'),
  '({evidence:DailyEvidence,recordsSet,cliTemp,cliCumulative})'
].join('\n'),{C,Data,A2,OfficialCalendar:{date:(y,m,d)=>y+'-11-'+String(d).padStart(2,'0')},
  band:()=>[],dayLabels:()=>[],alpha:()=>'',line:()=>({}),base:(x={})=>({legend:{},...x}),
  tipBase:()=>({}),valAxis:x=>x,cliAxis:()=>({}),MUTED:'',HI:'',LO:'',ymd:()=>"",r1:(v,d=0)=>+v.toFixed(d)});
// Same dates and Fahrenheit precision as the Pease chart, plus one partial day.
const g={dayY:[1999,2001,2022,2026,2026,2026,2026,2026],dayM:Array(8).fill(10),
  dayD:[23,2,4,2,4,23,24,25],y0:1999,y1:2026,nDays:8,
  iemDaily:{tmax:[68,71.6,72.5,73,77.7,67.6,NaN,90],tmin:[52,36,39,45,46,45,NaN,40]},
  officialDaily:new Map([['2026-11-02',{tmax:72.5,tmin:46}],['2026-11-04',{tmax:78,tmin:46}],['2026-11-23',{tmax:67.64,tmin:51}]])};
g.dayDoy=g.dayD;
const D={Tmax:new Float64Array(8).fill(NaN),Tmin:new Float64Array(8).fill(NaN)};
D.Tmax[6]=49;D.Tmin[6]=32;
evidence.temperatures(g,D,{},'2026-11-25');
assert.deepEqual([...D.highSource],[2,2,2,1,1,1,3,0]);
assert.ok(Number.isNaN(D.Tmax[7]));
assert.equal(D.Tmin[5],51);
const daily={hi:[],lo:[]},N={hi:[],lo:[]};
for(const d of [3,4,5]){
  const i=g.dayD[d];N.hi[i]=53;N.lo[i]=34;
  daily.hi[i]={v:Math.round(D.Tmax[d]),d:d===5?0:d};
  daily.lo[i]={v:18,d:0};
}
const R={grid:g,daily:D,records:{daily,precipArr:[]}},days=[3,4,5];
const ranks=Array.from(recordsSet(R,days)).filter(r=>r.kind==='hi');
assert.deepEqual(ranks.map(r=>[r.v,r.prev.y,r.tie]),[[73,2001,false],[78,2022,false],[68,1999,true]]);
const chart=cliTemp(R,days,N,recordsSet(R,days));
const diamonds=chart.option.series.find(s=>s.name==='Record high set or tied').data;
assert.deepEqual(Array.from(diamonds,x=>[...x.value,x.set]),[[0,73,true],[1,78,true],[2,68,false]]);
assert.ok(chart.table.rows.every(r=>Number.isInteger(r[5])&&r.at(-2)==='NOAA daily'));
console.log('PASS: daily temperature precedence, partial day, whole-degree record ties, chart and departures.');
// Positive amounts rank at observation precision. Traces and dry days do not qualify.
R.records.precipArr=[0,.4,1.8699999,0,1.87,.0001,0,NaN];
g.cli={snow:[0,6,0,25.599999,0,.001,0,NaN]};
D.type=Array(8).fill(0);
const all=Array.from(recordsSet(R,days));
const wet=all.filter(r=>['p','snow'].includes(r.kind));
assert.deepEqual(wet.map(r=>[r.kind,r.d,r.v,r.tie]),[['snow',3,25.6,false],['p',4,1.87,true]]);
const colors=new Set();
for(const [kind,amounts,k,v] of [['precip',R.records.precipArr,1,1.87],['snow',g.cli.snow,0,25.6]]){
 const plot=cliCumulative(R,days,amounts,[],kind,undefined,all);
 const mark=plot.option.series.find(s=>s.symbol==='diamond');
 colors.add(mark.itemStyle.color);
 assert.equal(mark.data.length,1);
 assert.deepEqual([...mark.data[0].value],[k,v]);
 assert.equal(mark.data[0].tie,kind==='precip');
 assert.match(plot.table.rows[k].at(-1),/Record/);
}
for(const m of chart.option.series.filter(s=>s.symbol==='diamond')){
 colors.add(m.itemStyle.color);
 if(m.name.includes('warm low'))assert.equal(m.data[0].value[1],46);
}
assert.equal(colors.size,6);
D.Tmax[3]=41;
assert.ok(recordsSet(R,days).some(r=>r.d===3&&r.kind==='loHi'));
console.log('PASS: six distinct record markers, ties, trace amounts and dry days.');

// Reject a sampled low above the observed minimum. A reported 24-hour
// extreme can go beyond all the routine hourly readings.
const demo={dayY:[2026,2026,2026],dayM:[10,10,10],dayD:[15,16,17],nDays:3,
  iemDaily:{tmax:[67,58,55],tmin:[56.7,33.8,51]},
  officialDaily:new Map([['2026-11-15',{tmax:66.38,tmaxHourly:true}],['2026-11-16',{tmin:50.72}],['2026-11-17',{tmin:51}]]),
  directDaily:{'2026-11-16':[58.28,33.08]}};
const out={Tmax:[66,58,55],Tmin:[57,33.8,32]};
evidence.temperatures(demo,out,{},'2026-12-18');
assert.equal(out.Tmax[0],67);
assert.equal(out.Tmin[1],33.08);
assert.equal(out.Tmin[2],32);
assert.deepEqual([...out.lowSource],[2,4,3]);

// IEM daily extremes. Between-report highs and lows stay; a peak wind read as a minimum does not.
function oneDay({hi,lo,temps,peak=NaN,extra={}}){
  const grid={dayY:[2014,2014,2014],dayM:[6,6,6],dayD:[12,13,14],nDays:3,qc:[],
    iemDaily:{tmax:[NaN,hi,NaN],tmin:[NaN,lo,NaN]},T:new Float32Array(72).fill(NaN),PK:new Float32Array(72).fill(NaN)};
  temps.forEach((t,h)=>{grid.T[24+h]=t});
  Object.entries(extra).forEach(([h,t])=>{grid.T[h]=t});
  grid.PK[24+14]=peak*1.150779;
  const D={Tmax:[NaN,Math.max(...temps),NaN],Tmin:[NaN,Math.min(...temps),NaN]};
  evidence.temperatures(grid,D,{},'2026-12-27');
  return {hi:D.Tmax[1],lo:D.Tmin[1],flags:grid.qc.map(f=>[f.v,f.val])};
}
const warm=Array(24).fill(70);warm[5]=66.38;warm[14]=86.72;
const pease=oneDay({hi:87.08,lo:26.96,temps:warm,peak:28});
assert.ok(Math.abs(pease.lo-66.38)<.01);assert.equal(pease.hi,87.08);
assert.deepEqual(pease.flags,[['daily low',26.96]]);
const flat=Array(24).fill(70);
assert.deepEqual(oneDay({hi:84,lo:56,temps:flat}),{hi:84,lo:56,flags:[]});
assert.deepEqual(oneDay({hi:85,lo:55,temps:flat}),{hi:85,lo:55,flags:[]});
assert.equal(oneDay({hi:70,lo:54,temps:flat}).lo,70);
assert.equal(oneDay({hi:118,lo:70,temps:flat}).hi,70);
// A front just after midnight supports the low. A smaller gap counts only with the wind code.
assert.equal(oneDay({hi:70,lo:45,temps:flat,extra:{48:46}}).lo,45);
const cool=Array(24).fill(38.3);
assert.equal(oneDay({hi:40,lo:26.42,temps:cool,peak:40}).lo,26.42);
assert.ok(Math.abs(oneDay({hi:40,lo:26.42,temps:cool,peak:31}).lo-38.3)<.01);
console.log('PASS: impossible daily extremes yield to hourly reports; between-report extremes stay.');
