import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const snippet=html.slice(html.indexOf('const OfficialCalendar ='),html.indexOf('/* ---------------------------------------------------------------------------\n   Climatology analysis.'));
assert(snippet.startsWith('const OfficialCalendar ='));
const Ms=86400000;
const calendar=(y0,y1)=>{
 const t0=Date.UTC(y0,0,1)/Ms,nDays=Date.UTC(y1+1,0,1)/Ms-t0;
 return {y0,y1,t0,nDays,dayM:Array.from({length:nDays},(_,d)=>new Date((t0+d)*Ms).getUTCMonth()),dayD:Array.from({length:nDays},(_,d)=>new Date((t0+d)*Ms).getUTCDate())};
};
const index=(g,y,m,d)=>Date.UTC(y,m,d)/Ms-g.t0;
const S=vm.runInNewContext(snippet+'\nOfficialCalendar;', { Data:{dayIndex:index} });
const g=calendar(2018,2026);
g.cli={depth:new Float64Array(g.nDays).fill(NaN)};
g.cli.depth[index(g,2022,11,25)]=0;
g.cli.depth[index(g,2023,11,25)]=2;
g.cli.depth[index(g,2024,11,25)]=3;
const sample=new Map([['2023-12-25',{snwd:0}],['2025-12-25',{snwd:6}]]);
const wc=S.christmas(g,sample,'2026-12-06');
assert.deepEqual([wc.yes,wc.n,wc.nOfficial,wc.nFallback,wc.eligible],[2,4,2,2,8]);
assert.equal(wc.missing.includes(2026),false);
assert.equal(wc.values.find(r=>r.y===2023).value,0);
assert.equal(S.christmas(g,new Map([['2025-12-25',{snwd:25/25.4}]]),'2026-12-06').yes,3);
const leap=S.sample(g,1,29,null,'tmax',null,'2026-12-06');
assert.equal(leap.eligible,2);
const r=S.rank({n:5,values:[{y:1,value:45},{y:2,value:40},{y:3,value:40},{y:4,value:50},{y:5,value:55}]},2,true);
assert.deepEqual([r.rank,r.opposite,r.ties],[4,1,2]);
assert.equal(S.today('America/New_York',Date.parse('2026-12-25T01:00:00Z')),'2026-12-24');

if(process.argv.length>=4){
 const table=(file, dateKey)=>{const [head,...lines]=fs.readFileSync(file,'utf8').trim().split(/\r?\n/);
  const fields=head.split(','); return lines.map((line)=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],fields[i]===dateKey?v:v.trim()&&v!=='None'?Number(v):NaN]))); };
 const station=calendar(1948,2026);
 station.cli={depth:new Float64Array(station.nDays).fill(NaN)};
 for(const r of table(process.argv[2],'day')){
  const [y,m,d]=r.day.split('-').map(Number);station.cli.depth[index(station,y,m-1,d)]=r.snowd_in;
 }
 const official=new Map(table(process.argv[3],'date').map(r=>[r.date,r]));
 const old=S.christmas(station,null,'2026-12-06'), fixed=S.christmas(station,official,'2026-12-06');
 assert.deepEqual([old.yes,old.n,old.eligible,fixed.yes,fixed.n,fixed.eligible],[8,14,78,51,75,78]);
 assert.equal(fixed.missing.join(','),'2000,2009,2010');
 for (let d=1;d<=31;d++)for(const field of ['tmax','tmin']){
   const x=S.sample(station,6,d,official,field,null,'2026-12-06');
   assert.deepEqual([x.n,x.nOfficial,x.eligible],[79,79,79]);
 }
 console.log('KCON archive: IEM 8/14; NOAA 51/75 (78 eligible); every July high and low date 79/79 official.');
}
console.log('PASS: NOAA calendar priority, missing vs recorded zeros, cutoffs, leap dates, and tied ranks.');
