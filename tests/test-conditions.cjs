// Find days with several conditions, and similar stretches (conditions.js, stretch-match.js).
const assert=require('node:assert/strict'),K=require('../conditions.js'),{rank,codes,diff}=require('../stretch-match.js');
const t0=Date.UTC(1991,0,1)/864e5,nDays=730,nH=nDays*24,nan=(n,f)=>new Float32Array(n).fill(f??NaN);
const grid=(o={})=>({t0,nDays,nH,T:nan(nH,50),Td:nan(nH,40),W:nan(nH,5),G:nan(nH),D:nan(nH,200),V:nan(nH,10),C:nan(nH,0),SLP:nan(nH,1015),P:nan(nH,0),wxs:Array(nH).fill(''),routinePresent:new Uint8Array(nH).fill(1),
  dayDoy:Array.from({length:nDays},(_,d)=>d%365),...o});
const fn={rh:()=>50,hi:t=>t,wc:t=>t},src=(g,days={})=>K.source(g,{high:nan(nDays),low:nan(nDays),...days},fn);
{ // a storm across New Year, at night only
  const i=365*24-2,g=grid();for(let h=i;h<i+5;h++){g.V[h]=.25;g.wxs[h]='+BLSN';g.G[h]=35;}
  const q={mode:'hour',from:'1991-12-31',to:'1992-01-01',months:[12,1],h0:22,h1:2,duration:3,join:'all',rules:[['V','le',.25],['wx','eq',7],['wind','ge',35]]};
  assert.deepEqual(K.search(src(g),q).list,[[i,i+4,.25,i]]);
  assert.equal(K.search(src(g),{...q,months:[12]}).hits,0);
  assert.equal(K.search(src(g),{...q,duration:5}).list.length,1);assert.equal(K.search(src(g),{...q,duration:6}).list.length,0);
  g.V[i+2]=NaN;
  assert.equal(K.search(src(g),q).list.length,0,'a missing reading cannot match');
  assert.equal(K.search(src(g),{...q,join:'any'}).hits,5);
  g.routinePresent[i+2]=0;assert.equal(K.search(src(g),{...q,join:'any',duration:1}).list.length,2,'an hour without a report ends a stretch');
}
{ // days, and daily conditions on hours
  const high=nan(nDays,70);high[200]=89.6;high[201]=93;const s=src(grid(),{high});
  const q={mode:'day',months:K.preset('heat').months,duration:2,join:'all',rules:[['high','ge',90]]};
  assert.deepEqual(K.search(s,q).list,[[200,201,93,201]],'whole degrees, as printed');
  assert.deepEqual(K.search(s,q).byYear,{1991:1});
  assert.equal(K.search(s,{...q,mode:'hour',h0:0,h1:23,rules:[['T','ge',50],['high','gt',90]]}).hits,24);
  assert.equal(K.search(s,{...q,from:'1992-02-29',to:'1992-02-29',mode:'hour',h0:0,h1:23}).eligible,24);
}
{ // changes need every hour between
  const g=grid();g.T.set([48,40,38,32,NaN,28,22,18,10]);g.P.set([.01,.03,0,NaN,.03]);const s=src(g),first=(k,n)=>[...s.get(k).slice(0,n)];
  assert.deepEqual(first('Tdelta3',9),[NaN,NaN,NaN,-16,NaN,NaN,NaN,NaN,-18]);
  assert.deepEqual(first('previousT',9),[NaN,48,40,38,32,NaN,28,22,18]);
  assert.deepEqual(first('priorRain',5).map(v=>+v.toFixed(2)),[NaN,NaN,NaN,.04,NaN]);
}
{ // no gust in a report is not a missing reading, and a missing wind is
  const g=grid();g.W[5]=NaN;const r=K.search(src(g),{mode:'hour',months:[1],h0:0,h1:23,duration:1,join:'all',from:'1991-01-01',to:'1991-01-01',rules:[['G','ge',40]]});
  assert.deepEqual([r.eligible,r.known,r.hits],[24,23,0]);
}
{ // percentiles need about ten years, and ties share a place
  const n=365*31,g=grid({nDays:n,nH:n*24,T:nan(n*24,40),dayDoy:Array.from({length:n},(_,d)=>d%365)});g.T[n*24-1]=50;g.T[n*24-2]=30;g.T[n*24-3]=NaN;
  assert.deepEqual([...K.source(g,{},fn).get('pct').slice(-4)],[50,NaN,Math.round(5000*1/465)/100,Math.round(5000*(464+465)/465)/100].map(Math.fround));
  assert.ok(Number.isNaN(src(grid()).get('pct')[0]));
}
{ // queries from old addresses
  const old={station:'KPSM',compare:['KCON'],mode:'hour',duration:2,from:'1991-01-01',to:'2026-12-01',h0:0,h1:23,join:'all',months:[1,2],rules:[['contrast','ge',15],['G','ge',40.28]]};
  assert.deepEqual(K.clean(old).rules,[['G','ge',40.28]]);assert.equal(K.clean({...old,rules:[['contrast','ge',15]]}),null);
  for(const bad of [null,1,{},{rules:'x'},{rules:[['T','zz',1]]},{mode:'day',rules:[['T','ge',1]]},{rules:[['wx','eq',99]]}])assert.equal(K.clean(bad),null);
  for(const p of K.PRESETS)assert.ok(K.clean(K.preset(p[0])).rules.length===p[4].length,p[0]);
}
{ // similar stretches
  assert.equal(diff('D',350,10),20);assert.equal(diff('wx',130,2),0);assert.equal(codes(17),'freezing rain');
  const q={center:100,radius:6,keys:['T','SLP'],season:0,n:900,t0},data={T:nan(900,85),SLP:nan(900,1030)};
  for(const c of [100,158,255,281,420])for(let i=-6;i<=6;i++){data.T[c+i]=40+i;data.SLP[c+i]=990+i*i;}
  data.T[420]=NaN;const a=rank(data,q);
  assert.equal(a.matches[0].score,0);assert.equal(a.matches[0].at,281);assert.ok(a.matches[1].score>0&&a.matches[1].at===420);
  assert.ok(rank(data,{...q,clock:true}).matches.every(m=>m.at%24===4));
  assert.throws(()=>rank(data,{...q,center:0}),/boundary/);
  // the time of year follows the record's own first day
  const year=nan(366*24*2,3),from=d=>rank({T:year},{center:12,radius:6,keys:['T'],season:5,n:year.length,t0:d}).matches.map(m=>new Date(d*864e5+m.at*36e5).getUTCMonth()+1);
  assert.ok(from(Date.UTC(1950,6,1)/864e5).every(m=>m===6||m===7));
  const D=nan(900);assert.throws(()=>rank({T:data.T,D},{...q,keys:['T','D']}),/Wind direction/);
  assert.deepEqual(rank({T:data.T,D},{...q,keys:['T','D'],partial:true}).skipped,['D']);
}
console.log('PASS: several conditions and similar stretches.');
