'use strict';
// How pick.cjs chooses observers for an airport and which winters it refuses, with a made-up store.
const assert=require('node:assert/strict');
const {Store,names}=require('../snow/pick.cjs'),{status}=require('../snow/build.cjs'),{listed,match}=require('../snow/airports.cjs'),S=require('../snow/snow.js');
const DAY=86400000,first=Date.UTC(1930,6,1),end=Date.UTC(2026,11,29),size=(end-first)/DAY+1;
const wave=y=>10+(y*7)%5;                           // storms that differ from winter to winter
/** Observers as {id,lat,mult,from,to,say(end,date)}: a storm on the 10th of each month from December to March. */
function store(list){
  const s=Object.create(Store.prototype);s.element='SNOW';s.first=first;s.last='2026-12-29';
  s.value=new Int16Array(size*list.length).fill(-1);s.dry=new Int8Array(size*list.length).fill(-1);
  s.init(list.map((o,i)=>[o.id,o.lat,-71,o.elev??100,o.name||o.id,'NH',0,size,i*size]));
  list.forEach((o,i)=>{for(let d=0;d<size;d++){
    const t=new Date(first+d*DAY),m=t.getUTCMonth()+1,y=t.getUTCFullYear()+(m>6?1:0);if(y<(o.from||1931)||y>(o.to||2027))continue;
    let v=t.getUTCDate()===10&&(m===12||m<4)?Math.round(wave(y)*25.4*(o.mult||1)):0;const x=o.say?.(y,t.toISOString().slice(0,10),v);if(x!==undefined)v=x;
    if(v===null)continue;s.value[i*size+d]=v;s.dry[i*size+d]=v?0:1;
  }});
  return s;
}
const A={id:'KAAA',name:'Aville',lat:43,lon:-71,elev:100,y0:1940,own:['USW1']},who=[['N1',43.1],['N2',43.12],['N3',43.15],['N4',43.2]].map(([id,lat])=>({id:'USC'+id,lat}));
const run=(own,others=who)=>{const s=store([...(own?[{id:'USW1',lat:43,...own}]:[]),...others]),p=s.pick(A);return {s,p,f:s.file(A,p)}};
const by=(f,y)=>f.winters.find(w=>w.end===y)?.source,own=f=>f.sources.filter(s=>s.airport).map(s=>s.id);
{ // the airport keeps its own winters, and the nearest good observer fills the rest
  const {p,f}=run({to:1970});
  assert.equal(by(f,1960),'own');assert.equal(f.sources.find(s=>s.id===by(f,1990)).sid,'USCN1');assert.equal(p.empty.length,0);
  assert.equal(f.now.source,by(f,1990));assert.equal(f.place,'Aville');
  const at=S.filler(f);
  assert.equal(at('1960-01-10'),undefined,'its own reports stay');assert.ok(Math.abs(at('1990-01-10')-wave(1990))<.06);assert.equal(at('1990-01-11'),0);
  assert.ok(Number.isNaN(at('2027-01-10')),'nothing yet');
  assert.deepEqual(S.places(f,['1960-01-10','1990-01-10']),['Uscn1']);assert.equal(S.fillers(f,1980).length,1);
  assert.equal(status(A,f,40,2027),'fill');
}
{ // zeros through snowy winters are not a measurement, and the airport's own do not win
  const {s,p,f}=run({say:y=>y>1995?0:undefined});
  assert.equal(p.mine.has(1990),true);assert.equal(p.mine.has(2005),false);assert.notEqual(by(f,2005),'own');assert.equal(s.by.get('USW1').w.get(2005).bad,'total');
  assert.equal(status(A,run({}).f,40,2027),'own');
}
{ // with nobody to fill them, those winters are left out rather than shown as no snow
  const far=who.map((o,i)=>({...o,lat:43.5+i*.01,elev:1400}));
  const {f}=run({say:y=>y>1995&&y<2010?0:undefined},far);
  assert.ok(f.left.includes(2005));assert.ok(Number.isNaN(S.filler(f)('2005-01-10')));
}
{ // an observer who drifts by a third for years loses those winters only
  const {s,p}=run(null,[{...who[0],mult:1,say:(y,d,v)=>y>=2000&&y<2012?Math.round(v*.7):undefined},...who.slice(1)]),w=s.by.get('USCN1').w;
  assert.equal(w.get(2005).bad,'drift');assert.equal(w.get(1980).bad,undefined);
  const f=s.file(A,p);assert.notEqual(f.sources.find(x=>x.id===by(f,2005)).sid,'USCN1');
}
{ // one winter with two storms missing is refused; a real difference between places is not
  const {s}=run(null,[{...who[0],say:(y,d)=>['2005-01-10','2005-02-10'].includes(d)?0:undefined},{...who[1],mult:1.4},...who.slice(2)]);
  s.check(s.by.get('USCN1'));s.check(s.by.get('USCN2'));
  assert.ok(s.by.get('USCN1').w.get(2005).bad);assert.ok([...s.by.get('USCN2').w.values()].every(w=>!w.bad));
}
{ // too far, too high, or nobody at all
  assert.equal(store(who.map(o=>({...o,elev:3000}))).pick(A).chosen.length,0);
  assert.equal(store(who.map(o=>({...o,lat:o.lat+.6}))).pick(A).chosen.length,0);
  assert.equal(status(A,null,40,2027),'none');assert.equal(status(A,null,.3,2027),'rare');
  assert.equal(status(A,run({to:1960},who.map(o=>({...o,to:1990}))).f,40,2027),'old');
}
{ // an observer already in use stays when another is only a little better
  const s=()=>store([{...who[0],id:'USCN9',lat:43.13},{...who[1],id:'USCN8',lat:43.12},who[2],who[3]]);
  assert.equal(s().pick(A).chosen[0].s.id,'USCN8');assert.equal(s().pick({...A,before:['USCN9']}).chosen[0].s.id,'USCN9');
}
{ // names, and airports matched to NOAA's IDs only when the place agrees
  assert.deepEqual(['DOVER 2.3 NNE','PLYMOUTH','ASPEN 1SW','N HARTLAND LAKE'].map(name=>names({id:'USC1',name},A).at),['Dover','Plymouth','Aspen','North Hartland Lake']);
  assert.equal(names({id:'USW1',name:'X'},A,true).at,'the airport');
  const air=listed('<x id="stn-index">{"nets":{"NH_ASOS":[["AAA","Aville","NH",43,-71,30,1940,0]],"PR_ASOS":[["TJSJ","San Juan","PR",18,-66,3,1940,0]]}}<');
  assert.deepEqual([...air.keys()],['KAAA']);
  match(air,[{sids:['KAAA 5','USW00000001 6'],ll:[-71,43.01]},{sids:['AAA 3','USW00000002 6'],ll:[-90,43]}]);assert.deepEqual(air.get('KAAA').own,['USW00000001']);
}
console.log('PASS: choosing snowfall observers.');
