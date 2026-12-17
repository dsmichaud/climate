const assert=require('node:assert/strict');
const {rank,phenomena}=require('../regional-extremes.js');
const H=3600000, now=Date.UTC(2026,11,15,18), s=['KPSM','KCON','KDAW'].map(id=>({id}));
const row=(h,f)=>({at:now-h*H,...f});
const raw=new Map([
  ['KPSM',[row(2,{temp:40,dew:30,wind:15,gust:22,slp:1030,visibility:10}),row(1,{temp:35,dew:28,wind:10,slp:1026,visibility:10})]],
  ['KCON',[row(24,{temp:10,dew:-1,slp:1001,visibility:.25,wind:36,metar:'METAR KCON 141800Z 02032KT 1/4SM BLSN RMK SLP010'}),
           row(8,{temp:50,dew:49,wind:8,slp:1060,weather:'TSRAGR'}),row(2,{temp:35,gust:43,slp:1026,visibility:4,weather:'FZRA'}),row(-1,{temp:59})]],
  ['KDAW',[row(25,{temp:100}),row(4,{temp:34,slp:1200,visibility:-1,metar:'METAR KDAW 00000KT 10SM CLR 01/M01 RMK FC IN DISTANCE'})]],
]);
const find=(r,key,high=1)=>r.leaders.find(x=>x.key===key&&x.high===high);
const cur=rank(s,raw,{now});
assert.equal(cur.reporting,2);
assert.equal(find(cur,'temp').top[0].s.id,'KPSM');
assert.equal(find(cur,'temp').tied,2);
assert.equal(find(cur,'gust').top[0].value,43);
assert.equal(find(cur,'dew').n,1);
assert.equal(cur.wx[0].label,'Freezing rain or drizzle');
const d=rank(s,raw,{now,hours:24,latest:false});
assert.equal(d.reporting,3);
assert.equal(find(d,'temp').top[0].value,50);
assert.equal(find(d,'temp',-1).top[0].value,10);
assert.equal(find(d,'slp').n,2);
assert.equal(find(d,'visibility',-1).top[0].value,.25);
assert(d.wx.some(x=>x.label==='Hail reported'));
assert(d.wx.some(x=>x.label==='Blizzard-like observation'));
assert(!d.wx.some(x=>x.label.includes('Funnel')));
assert.equal(phenomena({weather:'+FC'})[0][0],'Tornado or waterspout reported');
assert.equal(phenomena({weather:'FC'})[0][0],'Funnel cloud reported');
assert.equal(phenomena({weather:'-SN',visibility:.25,wind:15}).length,0);
console.log('Regional extremes: current/24h, boundaries, ties, missing and rare report codes passed.');
