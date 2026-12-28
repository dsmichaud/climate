// Some airports have no official daily rain, so their totals come from summed hourly reports. A faulty gauge there can
// report 33 inches in a day (Pease, August 13, 2008) or 444 in a year (Sanford, 2002). Rain that no official station
// nearby comes close to is blanked, never replaced.
'use strict';
const {falseRain}=require('./quality.js');
const DAY=864e5,finite=Number.isFinite;
const km=(a,b)=>{const r=Math.PI/180;return 6371*Math.hypot((a.lat-b.lat)*r,(a.lon-b.lon)*r*Math.cos(a.lat*r))};
/** `rain` and each entry of `near` map a day (yyyy-mm-dd) to inches. Returns the days to blank. */
function badRain(rain,near){
  const bad=new Set();if(near.length<3)return bad;
  const monthly=m=>{const out=new Map();for(const [d,v] of m){const k=d.slice(0,7),x=out.get(k)||[0,0];x[0]+=v;x[1]++;out.set(k,x)}return out};
  const others=near.map(monthly);
  for(const [k,[sum]] of monthly(rain)){
    const full=others.map(m=>m.get(k)).filter(x=>x&&x[1]>=25).map(x=>x[0]);if(full.length<3)continue;
    const most=Math.max(...full);
    if(sum>2.5*most&&sum-most>=3)for(const d of rain.keys())if(d.startsWith(k))bad.add(d);
  }
  for(const [d,v] of rain){
    if(v<4||bad.has(d))continue;
    const t=Date.parse(d),seen=near.map(m=>Math.max(...[-1,0,1].map(o=>m.get(new Date(t+o*DAY).toISOString().slice(0,10))??-1))).filter(x=>x>=0);
    if(seen.length>=3&&Math.max(...seen)<v/4)bad.add(d);
  }
  return bad;
}
const series=(rows,number)=>new Map(rows.map(r=>[r[0],number('p',r[3])]).filter(r=>finite(r[1])));
/** Blank the bad days in each loaded station whose rain comes from its own hourly reports. `loaded` is [{id,meta,rows,rain}]. */
function screen(loaded,number,log=console.log){
  const official=loaded.filter(s=>s.rain&&s.rain!=='iem').map(s=>({id:s.id,meta:s.meta,rain:series(s.rows[s.rain],number)})),out=new Map();
  for(const s of loaded){
    if(s.rain!=='iem'||!s.rows.iem)continue;
    const near=official.filter(o=>o.id!==s.id&&km(s.meta,o.meta)<130).map(o=>o.rain);
    // number() already refuses 30 inches or more, so read those as reported to blank them too.
    const raw=new Map(s.rows.iem.map(r=>[r[0],parseFloat(r[3])]).filter(r=>finite(r[1])&&r[1]>=0)),bad=new Set();
    // Hours known to be false (quality.js) make the day's total false. The rest is judged without them.
    for(const d of raw.keys())if(falseRain(s.id,d)){bad.add(d);raw.delete(d)}
    for(const d of badRain(raw,near))bad.add(d);
    if(!bad.size)continue;
    for(const r of s.rows.iem)if(bad.has(r[0]))r[3]='None';
    out.set(s.id,bad);log(s.id,'rain blanked on',bad.size,'days');
  }
  return out;
}
/** The same days blanked in one column of the published daily file, everything else untouched. */
function blankRain(text,bad,column='precip_in'){
  const lines=text.split('\n'),head=lines.find(l=>l.startsWith('station,day')||/(^|,)day,/.test(l))?.trim().split(',')||[],d=head.indexOf('day'),p=head.indexOf(column);
  if(d<0||p<0)return text;
  return lines.map(l=>{const f=l.split(',');if(f.length<=p||!bad.has(f[d]))return l;f[p]='None';return f.join(',')}).join('\n');
}
module.exports={km,badRain,screen,blankRain};
