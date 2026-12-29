'use strict';
// The entry check finds faults anywhere in a station's history, stays quiet about weather, and every new station has one.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const E=require('../checkup/entry.cjs'),C=require('../checkup/check.js'),T=require('../tools/entry-check.cjs'),root=path.join(__dirname,'..');
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10),START=Date.parse('1996-01-01'),TODAY='2026-12-27',END=Date.parse(TODAY);
let seed=7;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},noise=()=>random()+random()+random()-1.5;
const weather=[];for(let t=START,w=0;t<=END;t+=DAY){w=.7*w+6*noise();weather.push([55-25*Math.cos((t-START)/DAY/365.25*2*Math.PI)+w,random()<.3?random():0])}
const station=(offset,extra=()=>0,wet=()=>1)=>{const b={hi:new Map(),lo:new Map(),rain:new Map()};weather.forEach(([w,r],i)=>{const d=iso(START+i*DAY);for(const k of ['hi','lo']){const x=extra(d,k);if(x!==null)b[k].set(d,w+(k==='hi'?10:-10)+offset+2*noise()+x)}const m=wet(d);if(m!==null)b.rain.set(d,Math.max(0,r*(.8+.4*random())*m))});return b};
const others=[1,-2,3,0,-1].map(o=>station(o)),run=own=>{const x=E.entry({own,others,noaa:null,today:TODAY});x.hourly={};return x};
{ // a sound station
  const x=run(station(0)),v=T.verdict(x);
  assert.equal(v.result,'Ready',JSON.stringify(v));assert.ok(x.hi.drift.judged>300&&x.rain.judged>300);assert.deepEqual(x.hi.holes,[]);
}
{ // old faults the nightly check can no longer see
  const own=station(0,(d,k)=>k==='lo'&&d>='2004-08-01'&&d<'2004-09-15'?-14:k==='hi'&&d>='2009-06-01'?-1.5:d>='2013-02-01'&&d<'2013-05-01'?null:0,d=>d>='2007-03-01'&&d<'2007-12-01'?0:1);
  own.rain.set('2018-07-04',9);for(const o of others)for(const d of ['2018-07-03','2018-07-04','2018-07-05'])o.rain.set(d,0);
  const now=C.check(own,others,TODAY);assert.equal(now.hi.flag,null);assert.equal(now.lo.recent,undefined);
  const x=run(own),v=T.verdict(x),f=x.lo.faults.find(f=>f.from>='2004-07'&&f.from<'2004-10');
  assert.ok(f&&f.size<-9&&f.rare>=6,JSON.stringify(x.lo.faults));
  const d=x.hi.drift.list.find(d=>d.size<-1);assert.match(d.since,/^2009-0[4-8]$/);assert.equal(d.now,false);
  const r=x.rain.stretches.find(r=>r.kind==='low');assert.ok(r&&r.from>='2007-01'&&r.to<='2008-02'&&r.got<r.usual);
  assert.deepEqual(x.rain.days.map(d=>d.day),['2018-07-04']);assert.ok(x.lo.holes.some(h=>h.from==='2013-02-01'&&h.to==='2013-04-30'));
  assert.equal(v.result,'Settle first');
  for(const say of [/^Lows ran about −\d/,/far too little from/,/^Very wet days.*2018-07-04 \(9 in\)/])assert.ok(v.settle.some(t=>say.test(t)),String(say));
  assert.ok(v.know.some(t=>/^Highs moved −1\.\d°F/.test(t)),'an old drift is only noted');
}
{ // too few airports is said, not passed
  const x=E.entry({own:station(0),others:others.slice(0,2),noaa:null,today:TODAY});x.hourly={};assert.equal(T.verdict(x).result,'Partly checked');
}
{ // a year unlike NOAA's
  const own=station(0),noaa={hi:new Map(own.hi),lo:new Map(own.lo)};for(const [d,v] of noaa.hi)if(d.startsWith('2010-0'))noaa.hi.set(d,v+6);
  const x=E.against(own.hi,noaa.hi);assert.deepEqual(x.years.map(y=>y.year),[2010]);assert.deepEqual(E.against(own.lo,noaa.lo).years,[]);
}
{ // the order station pages use
  const own=T.shown({daily:'station,day,max_temp_f,min_temp_f,precip_in\nX,2020-01-01,40,20,0.1\nX,2020-01-02,41,21,0.2\nX,2020-01-03,42,22,None\n',
    noaa:'date,tmax,tmin,prcp,snow,snwd,tmax_origin,tmin_origin\n2020-01-01,50,30,0.5,,,,H\n2020-01-02,51,31,,,,,\n',reports:{'2020-01-02':[60,null]}});
  assert.deepEqual([[...own.hi.values()],[...own.lo.values()],[...own.rain.values()]],[[50,60,42],[20,31,22],[.5,.2]]);
}
{ // the page, and what was written by hand surviving a new run
  const x=run(station(0)),near=['KAAA','KBBB','KCCC','KDDD','KEEE'].map(id=>({id,miles:9})),first=T.report('KXXX',{name:'Test'},x,near,'');
  assert.ok(first.startsWith('# KXXX Test: entry check\n\n**Ready.**')&&first.includes('KAAA (9 mi)')&&first.includes(T.EMPTY));
  const again=T.report('KXXX',{name:'Test'},x,near,first.replace(T.EMPTY,'Looked at 2004.'));assert.ok(again.endsWith(`${T.HAND}\n\nLooked at 2004.\n`));
}
{ // no station joins without one
  const old=new Set('KCON KPSM KBOS KDAW KPHX KBOI KMIA KDEN KMDW KGSP KMLB KSFM KALB KMHT K1P1 KBVY KPWM KLEB KBTV'.split(' '));
  for(const id of fs.readFileSync(path.join(root,'stations.txt'),'utf8').split(/\r?\n/).map(l=>l.split('#')[0].trim().split(/[\s,]+/)[0]).filter(Boolean)){
    if(old.has(id))continue;
    const file=path.join(root,'checkup/entries',id+'.md');assert.ok(fs.existsSync(file),`${id}: run tools/entry-check.cjs first (checkup/README.md)`);
    const page=fs.readFileSync(file,'utf8');assert.ok(page.includes('**Ready.**')||!page.trimEnd().endsWith(T.EMPTY),`${id}: write under "Checked by hand" how each point was settled`);
  }
}
console.log('PASS: entry check.');
