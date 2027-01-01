'use strict';
// The station check-up finds a drift the neighbors do not share, and stays quiet about weather and about their faults.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const C=require('../checkup/check.js'),N=require('../checkup/notes.js'),step=require('../checkup/nightly.cjs'),root=path.join(__dirname,'..');
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10),START=Date.parse('2010-01-01'),TODAY='2026-12-27',END=Date.parse(TODAY);
let seed=1;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},noise=()=>random()+random()+random()-1.5;
const weather=[];for(let t=START,w=0;t<=END;t+=DAY){w=.7*w+6*noise();weather.push(55-25*Math.cos((t-START)/DAY/365.25*2*Math.PI)+w)}
// A station: the shared weather, its own offset and scatter, and whatever `extra` adds on a date.
const station=(offset,extra=()=>0)=>{const b={hi:new Map(),lo:new Map()};weather.forEach((w,i)=>{const d=iso(START+i*DAY);for(const k of ['hi','lo']){const x=extra(d,k);if(x!==null)b[k].set(d,w+(k==='hi'?10:-10)+offset+2*noise()+x)}});return b};
const five=(...extra)=>[1,-2,3,0,-1].map((o,i)=>station(o,extra[i]));
{ // in step: a warm year everywhere is weather
  const hot=d=>d>='2025-06-01'?4:0,x=C.check(station(0,hot),five(hot,hot,hot,hot,hot),TODAY);
  for(const k of ['hi','lo']){assert.equal(x[k].flag,null);assert.ok(x[k].judged);assert.equal(x[k].recent,undefined)}
  assert.equal(x.through,'2026-11','an unfinished month waits');assert.equal(x.from,'2014-12');assert.equal(x.hi.line.length,144);
}
{ // a drift in highs only
  const x=C.check(station(0,(d,k)=>k==='hi'&&d>='2024-06-01'?1.5:0),five(),TODAY);
  assert.match(x.hi.flag.since,/^2024-0[567]$/,'the month is an estimate');assert.ok(Math.abs(x.hi.flag.size-1.5)<.2);assert.equal(x.hi.flag.of,5);assert.equal(x.hi.sizes.length,5);assert.equal(x.lo.flag,null);
  assert.ok(Math.abs(x.hi.line.at(-1)-1.5)<.3&&Math.abs(x.hi.line[80])<.3,'the chart is zero before the change');
}
{ // one neighbor's drift is not the station's, and is outvoted when the station drifts too
  const up=d=>d>='2023-01-01'?5:0;
  assert.equal(C.check(station(0),five(up),TODAY).hi.flag,null);
  assert.ok(Math.abs(C.check(station(0,d=>d>='2024-01-01'?-1.5:0),five(up),TODAY).lo.flag.size+1.5)<.3);
}
{ // a change that went away is not reported, nor one older than five years
  assert.equal(C.check(station(0,d=>d>='2023-01-01'&&d<'2025-01-01'?2:0),five(),TODAY).hi.flag?.size>0,false);
  assert.equal(C.check(station(0,d=>d>='2019-01-01'?2:0),five(),TODAY).hi.flag,null);
}
{ // too few airports, or a station that has gone quiet
  const x=C.check(station(0,d=>d>='2024-01-01'?3:0),five().slice(0,2),TODAY);assert.equal(x.hi.judged,false);assert.equal(x.hi.flag,null);
  const y=C.check(station(0,d=>d>='2026-08-01'?null:0),five(),TODAY);assert.equal(y.hi.judged,false);assert.equal(y.last,'2026-07-31');
}
{ // a sudden fault shows within two weeks, and a cold spell everywhere does not
  const bad=d=>d>='2026-12-14'?-9:0,x=C.check(station(0,bad),five(),TODAY);
  assert.ok(Math.abs(x.hi.recent.size+9)<1.5);assert.equal(x.hi.recent.to,TODAY);assert.equal(x.hi.flag,null);
  assert.equal(C.check(station(0,bad),five(bad,bad,bad,bad,bad),TODAY).hi.recent,undefined);
}
{ // the sentence other pages show
  const note={hi:{since:'2024-06',size:.95},lo:{since:'2023-11',size:.8}};
  assert.equal(N.text(note),'Since June 2024, highs here have run about 0.9°F warmer against nearby airports than in the five years before. Lows have run about 0.8°F warmer since November 2023.');
  assert.match(N.text(note,{metric:true}),/0\.5°C warmer/);
  assert.equal(N.text(note,{from:'2010-07-01',to:'2010-07-31'}),'','not beside older readings');
  assert.match(N.text(note,{from:'2024-01-01',to:'2024-01-31'}),/^Since November 2023, lows/);
  assert.equal(N.html({KPSM:note},'KBOS'),'');assert.match(N.html({KPSM:note},'KPSM',{base:'../'}),/<a href="\.\.\/checkup\/\?station=KPSM">/);
  const r={recent:{lo:{from:'2026-12-14',to:'2026-12-27',size:-6}}};assert.match(N.text(r,{from:'2026-12-20',to:'2026-12-20'}),/lows ran 6\.0°F cooler than usual/);assert.equal(N.text(r,{to:'2026-11-30'}),'');
}
{ // what the check-up page says about moves
  assert.match(N.history('KGSP'),/moved about 1\.5 miles north-northeast on December 2, 2019\.$/);assert.match(N.history('KORH',true),/12 meters northwest in July 2008\.$/);
  assert.match(N.history('KBOS'),/0\.3 miles south on May 13, 1987\. NOAA’s notes from 2022 say .* April 1996\.$/);
  assert.match(N.history('KSFM'),/keeps no notes/);assert.match(N.history('KDEN'),/do not mention a move/);
}
{ // a known move of the station is named beside the drift it explains, and nowhere else
  const book={KMHT:{lo:{since:'2022-09',size:-1.65}},KPSM:{lo:{since:'2022-09',size:-1.65}}},said=/The weather station was moved about half a mile southeast on August 4, 2022\./;
  assert.match(N.html(book,'KMHT'),said);assert.match(N.html(book,'KMHT',{metric:true}),/about 0\.9 km southeast/);
  assert.doesNotMatch(N.html(book,'KPSM'),said);assert.equal(N.html(book,'KMHT',{to:'2022-07-31'}),'');
  assert.doesNotMatch(N.html({KMHT:{lo:{since:'2025-05',size:-1.5}}},'KMHT'),said);
}
(async()=>{
  const book=step.fromCsv('station,day,max_temp_f,min_temp_f\nX,2026-01-01,40,20\nX,2026-01-02,None,10\nX,2026-01-03,10,30\nX,2005-01-01,1,0\n','2010');
  assert.deepEqual([[...book.hi],[...book.lo]],[[['2026-01-01',40]],[['2026-01-01',20],['2026-01-02',10]]]);
  // The step end to end, with made-up airports standing in for Portsmouth's
  const plan=JSON.parse(fs.readFileSync(path.join(root,'checkup/neighbors.json'))),dir=fs.mkdtempSync(path.join(os.tmpdir(),'checkup-')),out=path.join(dir,'out');
  fs.mkdirSync(path.join(dir,'KPSM'));fs.mkdirSync(out);
  const own=station(0,d=>d>='2024-06-01'?1.5:0);
  fs.writeFileSync(path.join(dir,'KPSM/daily.csv'),'station,day,max_temp_f,min_temp_f\n'+[...own.hi].map(([d,v])=>`PSM,${d},${v},${own.lo.get(d)}`).join('\n'));
  const rows={};for(const n of plan.KPSM){const s=station(1);rows[n.id]=[...s.hi].map(([d,v])=>[d,v.toFixed(1),s.lo.get(d).toFixed(1),'M','M','M'])}
  const records={update:async()=>({fresh:[],stale:[],missing:[]}),read:id=>rows[id]?{rows:rows[id]}:null},now=END+DAY+9*36e5;
  await step({records,data:dir,out,stations:{KPSM:{meta:{name:'Pease'}}}},now);
  const all=JSON.parse(fs.readFileSync(path.join(out,'stations.json'))),notes=JSON.parse(fs.readFileSync(path.join(out,'notes.json')));
  assert.equal(all.today,TODAY);assert.match(all.stations.KPSM.hi.flag.since,/^2024-0[567]$/);assert.equal(all.stations.KPSM.near.length,plan.KPSM.length);assert.equal(notes.notes.KPSM.hi.since,all.stations.KPSM.hi.flag.since);
  await assert.rejects(step({records:{...records,read:()=>null},data:dir,out,stations:{KPSM:{meta:{}}}},now),/Only 0 of 2/,'a dead source keeps the last good files');
  fs.rmSync(dir,{recursive:true});
  // Every archived station has enough airports, none of them itself
  for(const id of fs.readFileSync(path.join(root,'stations.txt'),'utf8').split(/\r?\n/).map(l=>l.split('#')[0].trim().split(/[\s,]+/)[0]).filter(Boolean)){
    const near=plan[id]||plan['K'+id];assert.ok(near?.length>=4,id);assert.ok(near.every(n=>n.id!==id&&n.miles>0&&n.name));
  }
  const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.ok(page.includes('src="./checkup/notes.js?v=3"'));assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("'./checkup/notes.js?v=3'"));
  assert.equal(page.split('data-station-note="').length-1,2);
  console.log('PASS: station check-up.');
})().catch(e=>{console.error(e);process.exit(1)});
