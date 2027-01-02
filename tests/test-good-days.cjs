// Good days outside (good-days.js): hour limits, days decided only when certain, days in a row, and the forwarded old address.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),G=require('../good-days.js');
const q={low:50,high:100,wind:null,dry:false,h0:6,h1:9,need:3,run:2},t0=Date.UTC(1999,11,31)/864e5;
assert.equal(G.hour(50,NaN,NaN,q),true);assert.equal(G.hour(101,5,0,q),false);assert.equal(G.hour(NaN,5,0,q),null);
assert.equal(G.hour(70,NaN,0,{...q,wind:15}),null);assert.equal(G.hour(70,16,0,{...q,wind:15}),false);assert.equal(G.hour(70,1,.01,{...q,dry:true}),false);assert.equal(G.hour(70,1,.0001,{...q,dry:true}),true);assert.equal(G.hour(70,1,NaN,{...q,dry:true}),null);
const make=(n,t=70)=>({t0,nDays:n,T:new Float32Array(n*24).fill(t),W:new Float32Array(n*24),P:new Float32Array(n*24)});
{ const s=make(6);s.T[24+6]=NaN;              // one hour missing, three good: still a good day
  s.T[48+6]=NaN;s.T[48+7]=NaN;               // two missing, two good: could go either way
  s.T[72+6]=NaN;s.T[72+7]=20;s.T[72+8]=20;   // cannot reach three
  s.T.fill(NaN,96,120);
  const B=G.build(s,q);
  assert.deepEqual(B.days.map(x=>x.good),[true,true,null,false,null,true]);
  assert.deepEqual(B.days.map(x=>x.run),[true,null,null,null,null,null]);
  assert.equal(B.months[11].good,1);assert.equal(B.dates[365].days,1,'December 31 is the last date');assert.equal(B.dates[0].days,1);
}
{ const B=G.build(make(366*2+40),q);assert.equal(B.dates[59].days,1,'February 29 has its own place');assert.deepEqual(G.typical(B)[3],{n:2,mid:30,low:30,high:30});assert.ok(G.curve(B,'run').every(x=>x===1));assert.equal(G.share(B.months[0],'hour'),1); }
{ // old links keep the station, limits, years and date
  const code=fs.readFileSync(path.join(__dirname,'../comfort/index.html'),'utf8').match(/<script>([^]*?)<\/script>/)?.[1];
  if(code?.includes('location.replace')){let to='';const go=s=>{vm.runInNewContext(code,{URLSearchParams,Date,location:{search:s,replace:u=>{to=u}}});return to};
    assert.equal(go('?a=KBOS&b=KMLB&low=60&high=80&h0=8&h1=17&required=6&run=2&measure=air&y0=1995&y1=2020&wind=15&rain=dry&metric=day&month=6&date=12'),'../#/KBOS/1995-2020/work?good=1&low=60&high=80&h0=8&h1=17&need=6&run=2&wind=15&dry=1&air=1&show=day&date=6-12');
    assert.match(go(''),/^\.\.\/#\/KPSM\/1991-\d{4}\/work\?good=1$/);}
}
console.log('PASS: good days outside.');
