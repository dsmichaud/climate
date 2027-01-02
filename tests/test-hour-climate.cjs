// Hourly climate (hour-climate.js): exact dates against a week either side, ties, leap days and how often weather is reported.
const assert=require('node:assert/strict'),H=require('../hour-climate.js');
const t0=Date.UTC(2000,0,1)/864e5,nDays=366+365*3,n=nDays*24,g={t0,nDays},col=new Float32Array(n).fill(NaN),day=(y,m,d)=>Date.UTC(y,m-1,d)/864e5-t0;
const by=H.index(g,2000,2003),jul=H.place(7,4);
[[2000,70],[2001,80],[2002,80],[2003,70]].forEach(([y,v])=>{col[day(y,7,4)*24+15]=v});
let r=H.hour(by,col,jul,15);
assert.deepEqual([r.years,r.mean,r.low.y,r.high.y,r.n,r.usual],[4,75,2000,2002,4,null],'the earliest low and the latest high; too few for a usual range');
for(let y=2000;y<2004;y++)for(let d=1;d<=11;d++)if(d!==4)col[day(y,7,d)*24+15]=60;
r=H.hour(by,col,jul,15);assert.equal(r.years,4);assert.equal(r.n,44);assert.deepEqual(r.usual,[60,60,67.00000000000001].map((v,i)=>i<2?60:r.usual[2]));
assert.equal(H.hour(by,col,H.place(7,3),15).mean,60);
assert.equal(H.index(g,2001,2003)[jul].length,3,'only the years asked for');
assert.equal(by[59].length,1,'February 29');assert.equal(by[365].length,4);
assert.deepEqual([H.month(by,col,7,15).v,H.month(by,col,7,15,true).v],[80,60]);assert.equal(H.month(by,col,6,15),null);
const c={wx:col.slice().fill(NaN),C:col.slice().fill(NaN),V:col.slice().fill(NaN),W:col.slice().fill(NaN),D:col.slice().fill(NaN)},i=day(2001,1,1)*24+6,k=day(2000,12,30)*24+6;
Object.assign(c.wx,{[i]:1+4,[k]:2});Object.assign(c.V,{[i]:.5,[k]:4});Object.assign(c.C,{[i]:4});Object.assign(c.W,{[i]:0,[k]:5});Object.assign(c.D,{[k]:350});
const o=H.often(by,c,0,6);
assert.deepEqual([o.reports,o.rain,o.snow,o.fog,o.thunder,o.skies,o.sky[4],o.seen,...o.below,o.winds,o.calm,o.from[0]],[2,1,1,1,0,1,1,2,1,1,2,2,1,1],'across New Year');
console.log('PASS: hourly climate.');
