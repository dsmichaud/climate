// Airport daily summaries from years without hourly reports can hold a July low of 0 (Manchester, July 22, 1973). A high
// or low 20 degrees or more beyond every official station nearby, the day before and after included, is blanked, never
// replaced. Days with hourly reports are settled first by screen_daily in refresh.py.
'use strict';
const {km}=require('./rain-screen.cjs');
const DAY=864e5,LIMIT=20,COLUMN={hi:'max_temp_f',lo:'min_temp_f'},finite=Number.isFinite;
/** `own` and each entry of `near` map a day (yyyy-mm-dd) to degrees. Returns the days to blank. */
function badDays(own,near){
  const bad=new Set();if(near.length<2)return bad;
  for(const [d,v] of own){
    const t=Date.parse(d),days=[-1,0,1].map(o=>new Date(t+o*DAY).toISOString().slice(0,10));
    const seen=near.map(m=>days.map(x=>m.get(x)).filter(finite)).filter(x=>x.length).map(x=>[Math.min(...x),Math.max(...x)]);
    if(seen.length<2)continue;
    if(v<=Math.min(...seen.map(x=>x[0]))-LIMIT||v>=Math.max(...seen.map(x=>x[1]))+LIMIT)bad.add(d);
  }
  return bad;
}
const series=(rows,i,number)=>new Map(rows.map(r=>[r[0],number(i===1?'hi':'lo',r[i])]).filter(r=>finite(r[1])));
/** Blank bad highs and lows in the summaries of stations with no official series of their own. `loaded` is
 *  [{id,meta,rows,temp:{hi,lo}}], where temp names the source chosen for each. */
function screen(loaded,number,log=console.log){
  const out=new Map(),official=code=>code==='area'||code==='acis';
  for(const s of loaded){
    if(!s.rows.iem||official(s.temp?.hi)&&official(s.temp?.lo))continue;
    const bad={};
    for(const [k,i] of [['hi',1],['lo',2]]){
      const near=loaded.filter(o=>o.id!==s.id&&official(o.temp?.[k])&&km(s.meta,o.meta)<130).map(o=>series(o.rows[o.temp[k]],i,number));
      bad[k]=badDays(series(s.rows.iem,i,number),near);
    }
    // One reading that served as both the high and the low goes from both.
    for(const r of s.rows.iem)if(r[1]===r[2]&&(bad.hi.has(r[0])||bad.lo.has(r[0]))){bad.hi.add(r[0]);bad.lo.add(r[0])}
    if(!bad.hi.size&&!bad.lo.size)continue;
    for(const r of s.rows.iem){if(bad.hi.has(r[0]))r[1]='None';if(bad.lo.has(r[0]))r[2]='None'}
    out.set(s.id,{[COLUMN.hi]:bad.hi,[COLUMN.lo]:bad.lo});
    log(s.id,'highs blanked on',bad.hi.size,'days, lows on',bad.lo.size);
  }
  return out;
}
module.exports={badDays,screen};
