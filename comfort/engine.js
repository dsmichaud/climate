'use strict';
// Inputs use the event archive's integer hundredths, including temperature and mph.
function comfortHour(data,i,q){
 const NA=-2147483648;
 let t=data.T[i];
 if(t===NA)return null;
 if(q.feels){
  if(t<=5000){
   if(data.W[i]===NA)return null;
   if(data.W[i]>300)t=data.WC[i]
  }else if(t>=8000)t=data.HI[i];
  if(t===NA)return null
 }
 if((q.wind!==null&&data.W[i]===NA)||(q.dry&&data.P[i]===NA))return null;
 return t>=100*q.low&&t<=100*q.high&&(q.wind===null||data.W[i]<=q.wind*100)&&(!q.dry||data.P[i]===0)
}
function comfortStats(series,q,start,end){
 const slots=q.h1-q.h0+1;
 const bucket=()=>({n:0,h:0,d:0,t:0,years:0,days:0,trips:0,possible:0});
 const station=()=>({all:bucket(),months:Array.from({length:12},bucket),cells:Array.from({length:384},bucket),records:[]});
 const out=series.map(station);
 const visited=new Set();
 for(let day=start;day<end;day++){
  const dt=new Date(Date.UTC(1991,0,1+day)),m=dt.getUTCMonth(),j=32*m+dt.getUTCDate(),year=dt.getUTCFullYear();
  const count=series.map(()=>0);
  let known=0;
  for(let h=q.h0;h<=q.h1;h++){
   const i=24*day+h;
   const hits=series.map(s=>comfortHour(s,i,q));
   if(hits.includes(null))continue;
   known++;hits.forEach((v,k)=>count[k]+=Number(v))
  }
  const ym=year*12+m;
  out.forEach((s,k)=>{
   const ok=known===slots?count[k]>=q.required:null;
   const groups=[s.all,s.months[m],s.cells[j]];
   for(const [idx,b] of groups.entries()){
    b.possible+=slots;b.n+=known;b.h+=count[k];
    if(known&&(idx===2||!visited.has(idx===0?'y'+year:ym)))b.years++;
    if(ok!==null){b.days++;b.d+=Number(ok)}
   }
   s.records.push({m,j,ok,day,count:count[k],known,trip:null})
  });
  if(known){visited.add(ym);visited.add('y'+year)}
 }
 for(const s of out){
  for(let i=0;i+q.run<=s.records.length;i++){
   const r=s.records[i],window=s.records.slice(i,i+q.run);
   if(window.some(v=>v.ok===null))continue;
   r.trip=window.every(v=>v.ok);
   for(const b of [s.all,s.months[r.m],s.cells[r.j]]){b.trips++;b.t+=Number(r.trip)}
  }
 }
 return out
}
if(typeof module!=='undefined')module.exports={comfortHour,comfortStats};
