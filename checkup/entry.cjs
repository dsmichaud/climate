// The check-up over a station's whole history, made once before the station joins the site. Run by tools/entry-check.cjs.
// It looks back with the same rules as the nightly check (check.js) and adds rain, gaps and NOAA's own record.
// How the limits were chosen, and what it found at stations already here, is in README.md.
'use strict';
const {RULE,monthly,clearest,meets,month,label,median}=require('./check.js');
const DAY=864e5,iso=n=>new Date(n*DAY).toISOString().slice(0,10),num=d=>Date.parse(d)/DAY,round=(v,k=10)=>Math.round(v*k)/k;
const mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
const LIMIT={
  airports:8,scatter:2,far:4,block:60,           // the steadiest airports are picked again every five years, since airports open and close
  rain:{months:3,inches:5,low:.4,high:2.5,agree:.75,rare:4}, // three months together, against the usual share of the airports' rain
  rare:6,plain:9,                          // a fault is six times the usual scatter for the season, or 9°F. Less is probably weather
  day:{inches:3,others:.25,sure:5,none:.05}, // a wet day that no airport saw. 5 inches with next to nothing nearby needs a look
  noaa:{size:5,share:.05},                 // days 5°F or more from NOAA, as a share of the year
  year:.9,                                 // a full year has this share of its days
  hourly:18                                // reports a day. Fewer leaves hourly pages with holes
};
/** How much the monthly difference moves from one year to the next over months a to b. */
function scatter(diffs,a,b){
  const d=[];for(let i=Math.max(12,a);i<=b;i++)if(diffs[i]!==null&&diffs[i-12]!==null)d.push(diffs[i]-diffs[i-12]);
  if(d.length<36)return NaN;
  const mid=median(d);return median(d.map(v=>Math.abs(v-mid)))*1.4826/Math.SQRT2;
}
/** The airports used for each five years: indexes into `all`, steadiest first, highs and lows together. */
function choose(hi,lo,months,limit=LIMIT.scatter){
  const plan=[];
  for(let a=0;a<months;a+=LIMIT.block){
    const from=a-LIMIT.block,to=Math.min(months-1,a+LIMIT.block-1);
    plan.push(hi.map((_,j)=>[j,Math.hypot(scatter(hi[j],from,to),scatter(lo[j],from,to))]).filter(x=>x[1]<=limit).sort((x,y)=>x[1]-y[1]).slice(0,LIMIT.airports).map(x=>x[0]));
  }
  return plan;
}
/** Every drift the nightly check would have flagged, had it run each month. `all` is the monthly differences by airport. */
function drifts(all,plan,from){
  const out=[],judged=[];let on=null,open=null;
  for(let e=RULE.reference+RULE.months;e<(all[0]?.length||0);e++){
    const set=plan[Math.floor(e/LIMIT.block)].map(j=>all[j]),x=set.length>=RULE.neighbors?clearest(set,from,e):null;
    judged[e]=!!x;
    const was=on;on=x&&meets(x,on&&on.size*x.size>0?RULE.off:RULE.on)?x:null;
    if(!on)continue;
    // The same change seen a month later goes with the last one, also after a short break.
    if(open&&open.best.size*on.size>0&&(was||e-open.last<=12)&&Math.abs(on.at-open.best.at)<=24){open.last=e;if(Math.abs(on.sure)>Math.abs(open.best.sure))open.best=on}
    else out.push(open={first:e,last:e,best:on});
  }
  const end=(all[0]?.length||0)-1;
  return {judged:judged.filter(Boolean).length,first:judged.indexOf(true)<0?null:label(judged.indexOf(true)+from),
    list:out.map(({last,best})=>({since:label(best.at+from),size:round(best.size,100),agree:best.agree,of:best.of,now:last===end}))};
}
/** Two-week stretches far from the same weeks of the five years before, as in check.js, tried every five days. */
function faults(own,others,plan,from,start,end){
  const R=RULE.recent,n=end-start+1,off=y=>Math.round(365.25*y);
  const sums=others.map(o=>{const s=new Float64Array(n+1),c=new Int32Array(n+1);for(let i=0;i<n;i++){const k=iso(start+i),v=own.get(k),w=v===undefined?undefined:o.get(k),ok=w!==undefined;s[i+1]=s[i]+(ok?v-w:0);c[i+1]=c[i]+ok}return {s,c}});
  const stretch=({s,c},to)=>{const a=to-R.days+1;if(a<0||to>=n)return null;const k=c[to+1]-c[a];return k>=R.least?(s[to+1]-s[a])/k:null};
  const out=[],every=[],bin=i=>+iso(start+i).slice(5,7)-1;
  for(let i=n-1;i>=off(1)+R.days;i-=5){
    const set=plan[Math.floor((month(iso(start+i))-from)/LIMIT.block)]||[],far=[];
    for(const j of set){
      const now=stretch(sums[j],i);if(now===null)continue;
      const past=[];for(let y=1;y<=5;y++)for(let w=-21;w<=21;w+=7){const v=stretch(sums[j],i-off(y)+w);if(v!==null)past.push(v)}
      if(past.length>=18)far.push(now-median(past));
    }
    if(far.length<RULE.neighbors)continue;
    const size=median(far);every.push([bin(i),size]);
    if(Math.abs(size)<R.size||far.filter(v=>v*size>0&&Math.abs(v)>=.5*Math.abs(size)).length<R.agree*far.length)continue;
    const x={from:start+i-R.days+1,to:start+i,size},prev=out.at(-1);
    if(prev&&prev.size*size>0&&prev.from-x.to<=10){prev.from=x.from;if(Math.abs(size)>Math.abs(prev.size))prev.size=size}else out.push(x);
  }
  // How far such stretches usually are from zero in the month and the two beside it. Sea breezes and valley fog make some
  // stations wander, and that is weather.
  const wide=Array.from({length:12},(_,m)=>{const v=every.filter(x=>[0,1,11].includes((x[0]-m+12)%12)).map(x=>Math.abs(x[1]));return Math.max(.5,v.length?1.4826*median(v):0)});
  return out.reverse().map(x=>({from:iso(x.from),to:iso(x.to),size:round(x.size),rare:round(Math.abs(x.size)/wide[bin(x.from-start+7)])}));
}
/** Months together when the gauge caught far less or far more than its usual share, and wet days no airport saw. */
function rain(own,others,from,through){
  const n=through-from+1,usable=others.map(o=>{
    const a=new Float64Array(n),b=new Float64Array(n),c=new Int32Array(n);
    for(const [d,v] of own){const i=month(d)-from,w=o.get(d);if(w===undefined||i<0||i>=n)continue;a[i]+=v;b[i]+=w;c[i]++}
    const r=[];for(let i=2;i<n;i++){const s=b[i]+b[i-1]+b[i-2];if(c[i]+c[i-1]+c[i-2]>=75&&s>=2)r.push((a[i]+a[i-1]+a[i-2])/s)}
    return r.length>=24?{a,b,c,usual:median(r)}:null}).filter(x=>x&&x.usual>0);
  const R=LIMIT.rain,all=[],out=[],days=[];let judged=0;
  for(let i=R.months-1;i<n;i++){
    const share=[],expected=[];let got=0;
    for(const {a,b,c,usual} of usable){let x=0,y=0,k=0;for(let m=0;m<R.months;m++){x+=a[i-m];y+=b[i-m];k+=c[i-m]}if(k>=R.months*25){share.push(x/Math.max(.01,y*usual));expected.push(y*usual);got=x}}
    if(share.length<RULE.neighbors)continue;
    judged++;
    const want=median(expected),mid=median(share);
    if(Math.max(want,got)<R.inches)continue;
    all.push(Math.abs(Math.log(Math.max(.01,mid))));
    const low=mid<=R.low&&share.filter(v=>v<=R.low*1.25).length>=R.agree*share.length,high=mid>=R.high&&share.filter(v=>v>=R.high*.8).length>=R.agree*share.length;
    if(!low&&!high)continue;
    const kind=low?'low':'high',prev=out.at(-1),far=all.at(-1);
    if(prev&&prev.kind===kind&&i-R.months+1<=prev.to+1){prev.to=i;prev.far=Math.max(prev.far,far)}else out.push({kind,from:i-R.months+1,to:i,far});
  }
  // Where summer rain is patchy, three months can differ a lot between good gauges.
  const wide=Math.max(.1,all.length?1.4826*median(all):0);
  for(const x of out){let got=0;const want=[];usable.forEach(({a,b,usual},j)=>{let s=0,t=0;for(let i=x.from;i<=x.to;i++){s+=a[i];t+=b[i]}if(t){want.push(t*usual);got=Math.max(got,s)}});Object.assign(x,{got:round(got),usual:round(median(want))})}
  for(const [d,v] of own){
    if(v<LIMIT.day.inches)continue;
    const t=num(d),seen=others.map(o=>{const w=[-1,0,1].map(k=>o.get(iso(t+k))).filter(x=>x!==undefined);return w.length?Math.max(...w):null}).filter(x=>x!==null);
    if(seen.length>=RULE.neighbors&&Math.max(...seen)<LIMIT.day.others*v)days.push({day:d,got:v,most:Math.max(...seen)});
  }
  return {judged,airports:usable.length,stretches:out.map(x=>({kind:x.kind,from:label(x.from+from),to:label(x.to+from),got:x.got,usual:x.usual,rare:round(x.far/wide)})),days};
}
/** Share of each year's days with a reading, and the long gaps, from the first reading on. */
function gaps(book,today){
  const days=[...book.keys()].filter(d=>d<=today).sort(),years={},holes=[];
  if(!days.length)return {first:null,last:null,years,holes};
  for(const d of days)years[d.slice(0,4)]=(years[d.slice(0,4)]||0)+1;
  const end=num(today);
  for(const y in years)years[y]=round(years[y]/((+y===+today.slice(0,4)?end:num(y+'-12-31'))-num(y+'-01-01')+1),1000);
  [...days,iso(end+1)].reduce((a,b)=>{if(num(b)-num(a)>30)holes.push({from:iso(num(a)+1),to:iso(num(b)-1)});return b});
  return {first:days[0],last:days.at(-1),years,holes};
}
/** Years when the site's own daily value is often far from the one NOAA keeps for the same airport. */
function against(own,noaa){
  const by={};
  for(const [d,v] of own){const w=noaa.get(d);if(w===undefined)continue;const y=by[d.slice(0,4)]??={n:0,far:0};y.n++;if(Math.abs(v-w)>=LIMIT.noaa.size)y.far++}
  return {days:Object.values(by).reduce((n,y)=>n+y.n,0),years:Object.entries(by).filter(([,y])=>y.n>=60&&y.far/y.n>=LIMIT.noaa.share).map(([y,x])=>({year:+y,far:x.far,of:x.n}))};
}
/** The whole check. `own`, `noaa` and each of `others` are {hi,lo,rain}, maps of date to °F or inches. */
function entry({own,others,noaa,today,scatter}){
  const next=iso(num(today)+1),through=month(next)-1,dates=[...own.hi.keys(),...own.lo.keys()].filter(d=>d<=today).sort();
  if(!dates.length)throw Error('No highs or lows');
  const from=month(dates[0]),start=num(dates[0]),end=num(today),d={};
  for(const k of ['hi','lo'])d[k]=others.map(o=>monthly(own[k],o[k],from,through));
  const plan=choose(d.hi,d.lo,through-from+1,scatter),out={today,from:label(from),through:label(through),plan:plan.map((set,i)=>({from:label(from+i*LIMIT.block),airports:set}))};
  for(const k of ['hi','lo']){
    out[k]={...gaps(own[k],today),drift:drifts(d[k],plan,from),faults:faults(own[k],others.map(o=>o[k]),plan,from,start,end)};
    if(noaa)out[k].noaa=against(own[k],noaa[k]);
  }
  out.rain={...gaps(own.rain,today),...rain(own.rain,others.map(o=>o.rain),month([...own.rain.keys()].sort()[0]||today),through)};
  return out;
}
module.exports={LIMIT,choose,drifts,faults,rain,gaps,against,entry};
