// Two airports hour by hour (hour-pairs.js): clocks, wind sectors, missing hours, thresholds and the cooling-while-warming screen.
const assert=require('node:assert/strict'),P=require('../hour-pairs.js'),t0=Date.UTC(1991,0,1)/864e5,N=NaN;
const pad=a=>Float32Array.from({length:24},(_,i)=>i in a?a[i]:N);
const f={t0,nDays:1,a:pad([70,68,66,60,N]),b:pad([70,71,72,80,75]),d:pad([90,180,N,90,90]),w:pad([0,4,4,4,4])};
const q={m0:12,m1:2,h0:0,h1:4,wind:false,dir0:45,dir1:160,speed:3,gap:20,level:70,from:1991,to:1991};
let z=P.compare(f,q);
assert.deepEqual([z.possible,z.paired,z.over,z.missed,z.reached],[5,4,1,3,4]);assert.equal(z.days[0].split.gap,20);assert.equal(z.cells[3].sum,20);
assert.deepEqual(P.compare(f,{...q,wind:true}).picked,[3],'calm, missing and other directions are left out');
assert.deepEqual(P.compare({...f,d:pad([,,,360])},{...q,wind:true,dir0:315,dir1:45}).picked,[3],'a sector across north');
assert.equal(P.compare({...f,a:pad([70,N,66,60])},q).days[0].split,null,'a missing hour breaks the three-hour change');
assert.equal(P.compare(f,{...q,m0:2}).paired,0);assert.equal(P.compare(f,{...q,h0:22,h1:1}).paired,2,'hours across midnight');assert.equal(P.compare(f,{...q,from:1992,to:1992}).paired,0);
assert.equal(P.compare({...f,a:f.b,b:f.a},q).under,1);
{ // noon in New York is 9 AM in Los Angeles; records that start on different days
  const la={t0:t0-1,nDays:3},col=new Float32Array(72).fill(N);col[24+9]=55;col[24+23]=40;
  const out=P.align({t0,nDays:2},la,col,()=>-3);assert.equal(out[12],55);assert.equal(out[26],40);assert.ok(Number.isNaN(out[11]));
  assert.ok(Number.isNaN(P.align({t0,nDays:2},{t0:t0+5,nDays:3},col,null)[0]));
}
console.log('PASS: two airports hour by hour.');
