// Compares a station with the airports around it and finds a drift that they do not share. Used by nightly.cjs, the
// tool that picks the airports and the tests. How the limits were chosen is in README.md.
'use strict';
const DAY=864e5,YEARS5=60;
const RULE={
  neighbors:3,           // fewest airports that can judge a station
  days:20,               // days both must have in a month
  reference:36,          // fewest months in the five years before a change
  months:6,              // shortest change looked for
  on:{size:.75,sure:5,agree:.75,now:.6},     // a flag starts when all four are met...
  off:{size:.6,sure:4,agree:.6,now:.4},      // ...and ends when one of these is missed, so that it does not flicker
  recent:{days:14,least:11,size:5,agree:.75} // a sudden fault in the last two weeks
};
const mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
const median=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2};
const month=date=>+date.slice(0,4)*12+ +date.slice(5,7)-1;
const label=m=>Math.floor(m/12)+'-'+String(m%12+1).padStart(2,'0');
const round=v=>Math.round(v*1000)/1000;

/** Mean difference by month between two maps of date to temperature. Null where too few days have both. */
function monthly(own,other,from,to){
  const sum=new Float64Array(to-from+1),n=new Uint8Array(to-from+1);
  for(const [date,v] of own){
    const i=month(date)-from,w=other.get(date);
    if(w===undefined||i<0||i>=sum.length)continue;
    sum[i]+=v-w;n[i]++;
  }
  return Array.from(sum,(s,i)=>n[i]>=RULE.days?s/n[i]:null);
}

/** The usual difference in each calendar month over months a to b, or null when the airport has too few. */
function usual(diffs,from,a,b){
  const by=Array.from({length:12},()=>[]);let n=0;
  for(let i=Math.max(0,a);i<b;i++)if(diffs[i]!==null){by[(i+from)%12].push(diffs[i]);n++}
  return n<RULE.reference||by.some(m=>m.length<2)?null:by.map(mean);
}

/** If the station changed at month c and stayed changed through month e, by how much, and how sure is that? */
function change(all,from,c,e){
  const a=Math.max(0,c-YEARS5),sizes=Array(all.length).fill(null),cells=Array.from({length:e-a+1},()=>[]);
  all.forEach((diffs,j)=>{
    const base=usual(diffs,from,a,c);
    if(!base)return;
    const after=[],off=[];
    for(let i=a;i<=e;i++)if(diffs[i]!==null){const v=diffs[i]-base[(i+from)%12];off.push([i-a,v]);if(i>=c)after.push(v)}
    if(after.length<Math.max(4,.6*(e-c+1)))return;
    sizes[j]=mean(after);
    for(const [i,v] of off)cells[i].push(v);
  });
  const used=sizes.filter(v=>v!==null);
  if(used.length<RULE.neighbors)return null;
  // One line for the station: the middle airport each month, so that one that drifts itself does not count.
  const line=cells.map(v=>v.length>=RULE.neighbors?median(v):null),before=line.slice(0,c-a).filter(v=>v!==null),after=line.slice(c-a).filter(v=>v!==null);
  if(before.length<RULE.reference||after.length<4)return null;
  const size=median(used),m=mean(before);
  // The scatter, with an allowance for the 12 monthly averages taken out and for months that resemble the one before.
  let square=0,pairs=0;
  before.forEach((v,i)=>{square+=(v-m)**2;if(i)pairs+=(v-m)*(before[i-1]-m)});
  const r=square?Math.min(.7,Math.max(0,pairs/square)):0,spread=Math.max(.2,Math.sqrt(square/before.length)*1.12);
  const sure=size/(spread*Math.sqrt((1+r)/(1-r)*(1/after.length+1/before.length)));
  return {at:c,size,sure,sizes,of:used.length,agree:used.filter(v=>v*size>0&&Math.abs(v)>=.4*Math.abs(size)).length,now:mean(after.slice(-12))};
}

/** The clearest change in the five years to month e. */
function clearest(all,from,e){
  let best=null;
  for(let c=Math.max(RULE.reference,e-YEARS5+1);c<=e-RULE.months+1;c++){
    const x=change(all,from,c,e);
    if(x&&(!best||Math.abs(x.sure)>Math.abs(best.sure)))best=x;
  }
  return best;
}
const meets=(x,lim)=>Math.abs(x.size)>=lim.size&&Math.abs(x.sure)>=lim.sure&&x.agree>=lim.agree*x.of&&x.now*Math.sign(x.size)>=lim.now;

/** The flag as it stands at month e, or null. It is worked out again from five years back each time, so the result
    depends only on the readings and not on what was published before. */
function drift(all,from,e){
  let on=null;
  for(let i=Math.max(RULE.reference+RULE.months,e-YEARS5+1);i<=e;i++){
    const x=clearest(all,from,i);
    on=x&&meets(x,on&&on.size*x.size>0?RULE.off:RULE.on)?x:null;
  }
  return on;
}

/** 12-month averages of the station against its airports, for the chart. Zero is the usual difference in months a to b. */
function curve(all,from,a,b,e){
  const base=all.map(d=>usual(d,from,a,b)),line=[];
  for(let i=0;i<=e;i++){const v=all.flatMap((d,j)=>base[j]&&d[i]!==null?[d[i]-base[j][(i+from)%12]]:[]);line.push(v.length>=RULE.neighbors?median(v):null)}
  return line.map((_,i)=>{const w=line.slice(Math.max(0,i-11),i+1).filter(v=>v!==null);return i>=11&&w.length>=9&&line[i]!==null?Math.round(mean(w)*100)/100:null});
}

/** The two weeks to `last` against the same weeks of the five years before. Null unless the station is far off. */
function sudden(own,others,last){
  const R=RULE.recent,end=Date.parse(last)/DAY,iso=n=>new Date(n*DAY).toISOString().slice(0,10);
  const stretch=(other,to)=>{const d=[];for(let i=to-R.days+1;i<=to;i++){const k=iso(i),v=own.get(k),w=other.get(k);if(v!==undefined&&w!==undefined)d.push(v-w)}return d.length>=R.least?mean(d):null};
  const off=[];
  for(const other of others){
    const now=stretch(other,end);
    if(now===null)continue;
    const past=[];
    for(let y=1;y<=5;y++)for(let s=-21;s<=21;s+=7){const v=stretch(other,end-Math.round(365.25*y)+s);if(v!==null)past.push(v)}
    if(past.length>=18)off.push(now-median(past));
  }
  if(off.length<RULE.neighbors)return null;
  const size=median(off),agree=off.filter(v=>v*size>0&&Math.abs(v)>=.5*Math.abs(size)).length;
  return Math.abs(size)>=R.size&&agree>=R.agree*off.length?{size:round(size),agree,of:off.length,from:iso(end-R.days+1),to:last}:null;
}

/** The whole check for one station. `own` and each of `others` are {hi,lo}, maps of date to °F. `today` is the last
    finished day. Months count once they have ended. */
function check(own,others,today,years=12){
  const next=new Date(Date.parse(today)+DAY).toISOString().slice(0,10),through=month(next)-1,from=through-years*12-YEARS5+1,out={};
  const dates=[...own.hi.keys(),...own.lo.keys()].filter(d=>d<=today);
  const last=dates.reduce((a,d)=>d>a?d:a,'');
  for(const k of ['hi','lo']){
    const all=others.map(o=>monthly(own[k],o[k],from,through)),e=through-from;
    // The latest month with enough airports. A station silent for longer than that month and the next is not judged.
    let seen=e;while(seen>=0&&all.filter(d=>d[seen]!==null).length<RULE.neighbors)seen--;
    const flag=e-seen<=1?drift(all,from,seen):null;
    // Zero on the chart is the five years before a flagged change, or else the last ten years.
    const line=curve(all,from,flag?flag.at-YEARS5:e-119,flag?flag.at:e+1,e).slice(-years*12);
    out[k]={judged:e-seen<=1&&all.filter(d=>usual(d,from,seen-YEARS5,seen+1)).length>=RULE.neighbors,line,sizes:flag&&flag.sizes.map(v=>v===null?null:round(v)),
      flag:flag&&{since:label(flag.at+from),size:round(flag.size),now:round(flag.now),agree:flag.agree,of:flag.of}};
    const w=last&&Date.parse(today)-Date.parse(last)<=5*DAY?sudden(own[k],others.map(o=>o[k]),last):null;
    if(w)out[k].recent=w;
  }
  return {last:last||null,through:label(through),from:label(through-years*12+1),...out};
}
module.exports={RULE,monthly,clearest,change,drift,meets,sudden,check,month,label,median};
