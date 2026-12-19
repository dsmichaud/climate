const assert=require('node:assert/strict'),{comfortStats,comfortHour}=require('./engine.js');
const NA=-2147483648,q={h0:6,h1:7,feels:true,wind:null,dry:false,low:50,high:100,required:2,run:2};
let a={T:[5000,8000,5500,5000,7900],WC:[NA,NA,NA,4700],HI:[NA,10000],W:[300,0,NA,500,0],P:[0,1,0,0,NA]};
assert.deepEqual(a.T.map((_,i)=>comfortHour(a,i,q)),[true,true,true,false,true]);
assert.equal(comfortHour(a,4,{...q,dry:true}),null);
assert.equal(comfortHour(a,1,{...q,dry:true}),false);
assert.equal(comfortHour(a,2,{...q,wind:10}),null);
const t=new Int32Array(96).fill(7000),u=t.slice();u[30]=NA;u[78]=3000;
const r=comfortStats([{T:t},{T:u}],{...q,feels:false},0,4);
assert.deepEqual(r.map(s=>[s.all.n,s.all.h,s.all.days,s.all.d,s.all.trips,s.all.t]),[[7,7,3,3,1,1],[7,6,3,2,1,0]]);
assert.equal(r[0].records[0].trip,null);
assert.equal(comfortStats([{T:new Int32Array(426*24).fill(7000)}],q,364,426)[0].cells[61].days,1);
console.log('Comfort tests passed')
