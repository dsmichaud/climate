'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=require('../region-depth.js'),{ground}=require('../city/nightly.cjs'),root=path.join(__dirname,'..'),N=NaN,iso=t=>new Date(t*864e5).toISOString().slice(0,10);
const plans={KP:{KPSM:{s:[['USC00000001','Greenland',3.9,[[2014,2015]]]],o:['USW00000001'],x:[[2012,2012]]},KPWM:{o:['USW00000002']}}},asked=[];
globalThis.fetch=async u=>{const k=String(u).match(/plan-(..)/)?.[1];return k?{ok:!!plans[k],status:plans[k]?200:404,json:async()=>plans[k]}:{ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,'depth/winters.json')))}};
(async()=>{
  const p=plans.KP.KPSM;
  assert.equal(R.source(p,2015).name,'Greenland');assert.equal(R.source(p,2012),null,'a refused winter');assert.deepEqual(R.source(p,2020).ids,['USW00000001']);assert.equal(R.source(null,2015),undefined);
  const line=(i,d,v)=>`"${i}","${d}","${String(v).padStart(5)}",",,7,0700"`;
  const getText=async u=>{asked.push(u);return ['"STATION","DATE","SNWD","SNWD_ATTRIBUTES"',line('USC00000001','2015-02-14',254),line('USC00000001','2015-02-15',635),line('USC00000001','2015-02-16',610),line('USW00000002','2015-02-15',0)].join('\n')};
  const got=(await R.days([{id:'KPSM',lat:43,depth:1},{id:'KPWM',lat:43,depth:1},{id:'KZZZ',lat:43,depth:7},{id:'XXXX',lat:43,depth:N}],['2015-02-15'],{getText,today:'2026-01-01'})).stations;
  assert.equal(asked.length,1,'one request for every observer');assert.match(asked[0],/startDate=2015-02-11&endDate=2015-02-19/);
  assert.deepEqual([got[0].before,got[0].depth,got[0].after,got[0].from.name],[10,25,24,'Greenland']);
  assert.deepEqual([got[1].depth,got[1].from],[0,null]);assert.ok(Number.isNaN(got[1].before));assert.equal(got[2].depth,7,'the daily summary stays where no plan names anyone');
  const off=await R.days([{id:'KPSM',lat:43}],['2015-02-15'],{getText:async()=>{throw Error('down')},today:'2026-01-01'});assert.equal(off.missed,1);assert.ok(Number.isNaN(off.stations[0].depth));
  // averages need six winters in ten
  assert.deepEqual(R.average([[10,20,null,30,null],[10,20,null,30,null]],2001,2001,2005),{cover1:20,depth:2,winters:3});
  assert.ok(Number.isNaN(R.average([[10,20,null,null,null],[10,20,null,null,null]],2001,2001,2005).cover1));
  { // winters added up from an observer's own days
    const days={};for(let t=Date.parse('2019-07-01')/864e5;t<Date.parse('2020-07-01')/864e5;t++){const s=iso(t);days[s]=s>='2019-12-01'&&s<='2020-02-29'?5:0}
    assert.deepEqual(R.rows({sources:[{spans:[[2020,2020]],days}],refused:[],south:false},2020,2021),[[91,null],[50,null]]);
  }
  { // the shipped winters
    const w=JSON.parse(fs.readFileSync(path.join(root,'depth/winters.json')));assert.ok(Object.keys(w.stations).length>2000);
    for(const [id,[a,b]] of Object.entries(w.stations)){assert.match(id,/^[A-Z0-9]{4}$/);assert.equal(a.length,35);assert.equal(b.length,35);assert.ok(a.every(v=>v===null||v>=0&&v<=366),id)}
    const c=R.average(w.stations.KBTV,w.first,2017,2026);assert.ok(c.cover1>40&&c.cover1<130,`Burlington ${c.cover1}`);
  }
  { // cities: an impossible depth goes, a gauge that sends zeros goes, averages need ten winters
    const rows=[],start=Date.parse('2000-07-01')/864e5,end=Date.parse('2014-06-30')/864e5;
    for(let t=start;t<=end;t++){
      const s=iso(t),md=s.slice(5),y=+s.slice(0,4)+(md>'06-30'?1:0),snow=['12-10','01-10','02-10'].includes(md),cold=md>='12-10'||md<='03-10';
      rows.push([s,'30','20','0',snow?'10':'0',y===2005?'0':s>='2003-01-20'&&s<='2003-01-31'?'195':cold?'8':'0']);
    }
    const g=ground(rows,end);
    assert.equal(g.best[12][0],8,'195 in is more than fell');assert.equal(g.winters,13,'2005 sends zeros');
    assert.deepEqual([g.from,g.to],[2001,2014]);assert.equal(g.months[0],8);assert.equal(g.months[6],0);assert.ok(g.over[0]>=90&&g.over[0]<92&&g.over[2]===0);
    assert.equal(ground(rows.slice(0,365*5),start+365*5-1).months,undefined);assert.equal(ground([],end),null);
  }
  console.log('PASS: depth around a day, regional averages and city pages.');
})().catch(e=>{console.error(e);process.exit(1)});
