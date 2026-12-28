'use strict';
const assert=require('node:assert/strict');
const {rank,place,board,conditions,missing}=require('../regional-extremes.js'),{scope,addSynop,synopReports}=require('../national-extremes.js');
const now=Date.UTC(2026,11,27,14);
assert.equal(place({name:'Miami',region:'FL',country:'US'},'US'),'Miami, FL');
assert.equal(place({name:'Miami',region:'FL',country:'US'}),'Miami, FL, USA');
assert.equal(place({name:'Toronto',region:'ON',country:'CA'}),'Toronto, ON, Canada');
assert.equal(place({name:'Al Hoceima',region:'TH',country:'MA'}),'Al Hoceima, Morocco');
assert.equal(place({name:'Al Hoceima',region:'TH',country:'MA'},'MA'),'Al Hoceima');
assert.equal(place({name:'Kabul',region:'AF',country:'AF'}),'Kabul, Afghanistan');
{ // every row keeps its label, reading, station and time, with table roles that survive the card layout
  const h=board(['Leader','Reading','Station','Time'],[['Warmest','84°F','Miami, FL','2:53 PM']]);
  for(const c of ['k','v','p','t'])assert.equal(h.split('class="lb-'+c+'"').length,3);
  assert.equal(h.match(/role="cell"/g).length,3);assert.equal(h.match(/role="rowheader"/g).length,1);
}
assert.equal(missing([{label:'Warmest',top:[1]}]),'');
assert.match(missing([{label:'Highest heat index',top:[]},{label:'Warmest',top:[]}]),/highest heat index or warmest\./);
assert.match(conditions([{label:'Hail',stations:[1,2,3,4]}],3,x=>'s'+x),/s1.*s3.*4 airports in all/);
{ // a state view judges readings against neighbors across the line, and counts only its own
  const s=[['KRI1','RI',41.7,-71.4],['KMA1','MA',41.9,-71.2],['KMA2','MA',42,-71.3],['KCT1','CT',41.8,-71.9],['KMA3','MA',42.1,-71.6]].map(([id,region,lat,lon])=>({id,region,lat,lon,elevM:10,country:'US'}));
  const raw=new Map(s.map((x,i)=>[x.id,[{at:now-60000*(5+i),temp:i?40:110}]]));
  const only=x=>scope([x],'state-RI').length>0;
  assert.deepEqual(scope(s,'state-RI').map(x=>x.id),['KRI1']);
  const alone=rank(s.filter(only),raw,{now,qc:true}),r=rank(s,raw,{now,qc:true,only});
  assert.equal(alone.leaders[0].top[0].value,110);
  assert.equal(r.leaders[0].top.length,0);
  assert.equal(r.flagged,1);
  raw.get('KRI1')[0].temp=42;
  const ok=rank(s,raw,{now,qc:true,only});
  assert.deepEqual([ok.reporting,ok.count,ok.leaders[0].n,ok.leaders[0].top[0].s.id],[1,1,1,'KRI1']);
}
{ // SYNOP sites get the same city names as airports
  globalThis.CityNames={KEYW:'Key West'};
  const d={stations:[],rows:new Map()};
  addSynop(d,{stations:{72201:[['Key West Airport','US',24.55,-81.75,1,'America/New_York','KEYW',null,'FL'],[[now/1000-600,68,64,1020,5]]]}},'us',now,3,true,()=>NaN,()=>NaN);
  assert.equal(place(d.stations[0],'US'),'Key West, FL');
  delete globalThis.CityNames;
}
{ // tapping a SYNOP site lists its reports, newest first, with gaps shown as dashes
  const f=v=>v.toFixed(1),fmt={temp:f,dew:f,slp:f,wind:f},esc=x=>String(x).replace(/</g,'&lt;');
  const h=synopReports('24266',[['Verho<jansk','RU',67.55,133.38,137,'Asia/Sakhalin',null,null,'SA'],[[now/1000-10800,-50.1,null,1020,0],[now/1000,-52.2,-58,1021,2]]],fmt,esc);
  assert.match(h,/Verho&lt;jansk.*WMO 24266 · Russia/);
  assert.equal(h.match(/<tr>/g).length,3);
  assert.ok(h.indexOf('-52.2')<h.indexOf('-50.1'));
  assert.match(h,/>-50\.1<\/td><td[^>]*>–<\/td>/);
  assert.match(synopReports('24266',undefined,fmt,esc),/No reports from this station/);
}
console.log('PASS: place names, card markup, state scope with outside neighbors, SYNOP names and SYNOP report lists.');
