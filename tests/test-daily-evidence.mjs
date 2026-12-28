import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import Quality from '../quality.js';
const h=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const pick=(a,b)=>h.slice(h.indexOf(a),h.indexOf(b,h.indexOf(a)));
const days=86400000, dayIndex=(g,y,m,d)=>Date.UTC(y,m,d)/days-g.t0;
const Core={isLeap:y=>y%4===0&&(y%100!==0||y%400===0)};
const {OfficialCalendar:O,DailyEvidence:E,parseGhcnd,yearSpans}=vm.runInNewContext([
  'const {num,numT}=Quality;',
  pick('  function splitCsv(line)','  async function ghcnIdFor'),
  pick('const OfficialCalendar =','/* ---------------------------------------------------------------------------\n   Climatology analysis.'),
  pick('  const BASIS_START =','  function precipMethod'),
  '({OfficialCalendar,DailyEvidence,parseGhcnd,yearSpans})'
].join('\n'),{Data:{dayIndex}, C:Core, Quality});
function grid(y0,y1){
  const t0=Date.UTC(y0,0,1)/days,nDays=Date.UTC(y1+1,0,1)/days-t0;
  const a=Array.from({length:nDays},(_,d)=>new Date((t0+d)*days));
  return {t0,nDays,y0,y1,dayY:a.map(x=>x.getUTCFullYear()),dayM:a.map(x=>x.getUTCMonth()),dayD:a.map(x=>x.getUTCDate()),T:new Float32Array(nDays*24).fill(NaN),P:new Float32Array(nDays*24).fill(NaN),ptype:new Int8Array(nDays*24)};
}
const g=grid(2023,2026), arr=()=>new Float64Array(g.nDays).fill(NaN);
const i=(y,m,d)=>dayIndex(g,y,m,d);
const D={Tmin:arr(),P:arr(),snow:arr()};
let rows=parseGhcnd('STATION,DATE,TMIN,TMIN_ATTRIBUTES,PRCP,PRCP_ATTRIBUTES,SNOW,SNOW_ATTRIBUTES,SNWD,SNWD_ATTRIBUTES\nUSW00004743,2026-08-06,100,",,2",0,"T,,X",,,0,",,X"\nUSW00004743,2026-08-07,90,"H,S,2",401,"A,,X",,,\nUSW00004743,2026-08-08,85,",,2",254,",,X",,,');
assert.equal(rows[0].tmin,50);assert.equal(rows[0].prcp,.0001);assert.equal(rows[0].snwd,0);
assert.ok(Number.isNaN(rows[1].prcp));assert.ok(Number.isNaN(rows[1].tmin));assert.equal(rows[2].prcp,1);
g.officialDaily=new Map(rows.map(r=>[r.date,r]));g.iemDaily={snow:arr(),depth:arr(),precip:arr()};
const add=(m,d,o)=>g.officialDaily.set(O.date(2026,m,d),o);
for(let n=1;n<=5;n++)add(10,n,{snow:n===1?1:0});
add(7,1,{tmin:52,prcp:.6,flagged:true});
add(7,2,{tmin:33,prcp:0,flagged:true});
add(7,3,{tmin:33,prcp:.0001,flagged:true});
add(7,4,{tmin:33,prcp:0,flagged:false});
add(7,5,{tmin:50,prcp:0,flagged:true});g.ptype[i(2026,7,5)*24]=3;
g.iemDaily.precip[i(2026,7,11)]=0; // untrusted IEM placeholder
g.iemDaily.depth[i(2024,11,25)]=8;
const cold=i(2026,9,18);g.T[24*cold+7]=29; // one measurement suffices to prove the freeze
g.climateDaily=E.combine(g,D,{tz:'UTC'},'2026-12-08');
assert.equal(g.climateDaily.precip[i(2026,7,8)],1);
assert.ok(Number.isNaN(g.climateDaily.precip[i(2026,7,11)]));
for(const day of [1,2])assert.equal(g.climateDaily.snowKind[i(2026,7,day)],2);
for(const day of [3,4,5])assert.ok(Number.isNaN(g.climateDaily.snow[i(2026,7,day)]));
assert.ok(Number.isNaN(g.climateDaily.depth[i(2026,7,2)]));
assert.equal(E.snowfall(NaN,true,50,false,false),NaN);
assert.equal(E.fallFreeze(g,D,2026,'2026-12-08').happened,cold);
assert.equal(E.fallFreeze(g,D,2026,'2026-12-08').beforeGap,true);
assert.equal(E.fallFreeze(g,D,2026,'2026-10-18').happened,-1);
assert.equal(O.christmas(g,g.officialDaily,'2026-12-08').yes,1);
const spans=yearSpans({grid:g},'calendar',2026,i(2026,11,6));
assert.ok(spans.every(x=>g.dayM[x.days.at(-1)]===11&&g.dayD[x.days.at(-1)]===6));
assert.equal(spans.find(x=>x.key===2024).days.length,341);
assert.equal(spans.find(x=>x.key===2026).days.length,340);
const leap=yearSpans({grid:g},'calendar',2024,i(2024,1,29));
assert.equal(g.dayD[leap.find(x=>x.key===2026).days.at(-1)],28);
if(process.argv.length>3){
 const a=grid(1948,2026),raw=parseGhcnd(fs.readFileSync(process.argv[2],'utf8'));
 a.officialDaily=new Map(raw.map(r=>[r.date,r]));a.iemDaily={depth:new Float64Array(a.nDays).fill(NaN)};
 const [head,...lines]=fs.readFileSync(process.argv[3],'utf8').trim().split(/\r?\n/),keys=head.split(',');
 for(const l of lines){const f=l.split(','),date=f[keys.indexOf('day')];const [y,m,d]=date.split('-').map(Number),v=+f[keys.indexOf('snowd_in')];if(Number.isFinite(v))a.iemDaily.depth[dayIndex(a,y,m-1,d)]=v;}
 const c=O.christmas(a,a.officialDaily,'2026-12-08');
 assert.deepEqual([c.yes,c.n,c.missing.length,c.nFallback],[13,17,61,1]);
}
console.log('PASS: independent daily variables, trace and QC flags, constrained snow zeros, leap cutoffs, observed freeze and snow-depth gaps.');
