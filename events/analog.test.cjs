const assert=require('node:assert/strict');
const {rank,codes,diff}=require('./analog-core.js');
assert.equal(diff('D',350,10),20);
assert.equal(diff('D',0,360),0);
assert.equal(diff('wx',130,2),0);
assert.equal(diff('wx',130,0),1);
assert.equal(codes(17),'freezing rain');
const q={center:100,radius:6,keys:['T','SLP'],season:0,n:900};
const data={T:new Float32Array(q.n).fill(85),SLP:new Float32Array(q.n).fill(1030)};
for(const center of [100,158,255,281,420]){
 for(let i=-6;i<=6;i++){
  data.T[center+i]=40+i;
  data.SLP[center+i]=990+i*i
 }
}
data.T[420]=NaN;
const a=rank(data,q);
assert.equal(a.matches[0].score,0);
assert.equal(a.matches[0].at,281);
assert.ok(a.matches[1].score>0&&a.matches[1].at===420);
assert.equal(a.matches[1].series.T[6],null);
assert.ok(a.matches.every((m,i)=>Math.abs(m.at-q.center)>=72&&a.matches.slice(0,i).every(n=>Math.abs(n.at-m.at)>=72)));
assert.ok(rank(data,{...q,clock:true}).matches.every(m=>m.at%24===q.center%24));
const winter=new Float32Array(366*24).fill(3);
const b=rank({T:winter},{...q,n:winter.length,center:12,keys:['T'],season:5});
assert.ok(b.matches.some(m=>m.at>=360*24));
assert.throws(()=>rank(data,{...q,center:0}),/boundary/);
data.SLP.fill(NaN,94,101);
assert.throws(()=>rank(data,q),/Pressure/);
console.log('Analog tests passed');
