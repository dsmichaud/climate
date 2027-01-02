/* Similar days, hour by hour: the past stretches whose hourly readings ran most like a chosen one. Runs as a worker on the
   Similar days page, for any station. `t0` is the day of hour 0, in days since 1970. */
'use strict';
const StretchMatch=(()=>{
 const fields={
  T:['Temperature','°F',8],Td:['Dew point','°F',8],SLP:['Pressure','hPa',8],
  wind:['Wind or gust','mph',12],D:['Wind direction','°',90],V:['Visibility','mi',1],wx:['Weather codes','',1]
 };
 const profiles={storm:['T','SLP','wind','D','V','wx'],thermal:['T','Td','wind'],wind:['SLP','wind','D'],wet:['T','Td','V','wx'],general:['T','Td','SLP','wind','V']};
 const wxNames=['rain','snow','fog','thunder','freezing rain','blowing snow','ice pellets'];
 const pop=Array.from({length:128},(_,x)=>x.toString(2).replace(/0/g,'').length);
 const flags=x=>((x&127)&(x&16?126:127));
 const codes=x=>wxNames.filter((_,i)=>flags(x)&(1<<i)).join(', ')||'No listed code';
 const day=(t,t0)=>{const d=new Date(t0*86400000+t*3600000);return Date.UTC(2000,d.getUTCMonth(),d.getUTCDate())/86400000};
 function diff(k,x,y){
  if(k==='D')return Math.abs(((x-y+540)%360)-180);
  if(k==='wx')return pop[flags(x)^flags(y)]/Math.max(1,pop[flags(x)|flags(y)]);
  return Math.abs(x-y)
 }
 function rank(data,{center,radius,keys,season=0,clock=false,partial=false,n,t0=7670}){
  const len=radius*2+1,lo=center-radius;
  if(lo<0||center+radius>=n)throw Error('The reference window crosses the archive boundary. Choose a shorter window or another date.');
  if(!keys.length)throw Error('Choose at least one measurement.');
  const skipped=[],cols=keys.map(k=>{
   const values=data[k],target=values.slice(lo,lo+len);
   let have=0;
   for(const x of target)if(Number.isFinite(x))have++;
   if(have<.8*len&&partial){skipped.push(k);return null}
   if(have<.8*len)throw Error(fields[k][0]+' has only '+have+' of '+len+' reference hours. Uncheck it or change the window.');
   return {k,values,target,have,scale:fields[k][2]}
  }).filter(Boolean);
  if(!cols.length)throw Error('Too few reports in this window. Try another date or a shorter window.');
  const refDay=day(center,t0),spacing=Math.max(72,len),candidates=[];
  const allowed=new Uint8Array(Math.ceil(n/24));
  for(let d=0;d<allowed.length;d++){
   const gap=Math.abs(day(d*24,t0)-refDay);
   allowed[d]=!season||Math.min(gap,366-gap)<=season
  }
  function compare(at,detail){
   let sum=0,paired=0,possible=0;
   for(const {k,values,target,have,scale} of cols){
    let pairs=0,sq=0,absolute=0;
    for(let j=0;j<len;j++){
     const a=target[j],b=values[at-radius+j];
     if(!Number.isFinite(a)||!Number.isFinite(b))continue;
     pairs++;
     const d=diff(k,a,b);
     absolute+=d;
     const e=k==='V'?Math.log2((a+.25)/(b+.25))/2:d/scale;
     sq+=e*e
    }
    if(pairs<.8*have||pairs<.7*len)return Infinity;
    const loss=sq/pairs+2*(1-pairs/have);
    sum+=loss;paired+=pairs;possible+=have;
    if(detail)detail.fields[k]={pairs,mae:absolute/pairs,loss}
   }
   if(detail)detail.coverage=paired/possible;
   return Math.sqrt(sum/cols.length)
  }
  for(let at=radius;at<n-radius;at++){
   if(!allowed[Math.floor(at/24)]||Math.abs(at-center)<spacing||clock&&at%24!==center%24)continue;
   const score=compare(at);
   if(Number.isFinite(score))candidates.push({at,score})
  }
  candidates.sort((a,b)=>a.score-b.score||b.at-a.at);
  const series=at=>Object.fromEntries(cols.map(({k,values})=>[k,Array.from(values.slice(at-radius,at+radius+1),x=>Number.isFinite(x)?x:null)]));
  const matches=[];
  for(const c of candidates){
   if(matches.some(m=>Math.abs(c.at-m.at)<spacing))continue;
   c.fields={};compare(c.at,c);c.series=series(c.at);matches.push(c);
   if(matches.length===10)break
  }
  return {reference:series(center),matches,count:candidates.length,skipped}
 }
 return {fields,profiles,codes,rank,diff};
})();
if(typeof module!=='undefined')module.exports=StretchMatch;
else if(typeof importScripts==='function')self.onmessage=({data:q})=>{try{postMessage({result:StretchMatch.rank(q.data,q)})}catch(e){postMessage({error:e.message})}};
