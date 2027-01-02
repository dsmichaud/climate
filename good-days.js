// Good days outside: how often a station has enough hours within chosen limits, by date and month, and for several days in a row.
// Used by the Work windows page for any station. Temperatures in °F, wind in mph.
(()=>{
  'use strict';
  const ok=Number.isFinite;
  /** One hour: true or false against the limits, null when a reading it depends on is missing. */
  function hour(t,w,p,q){
    if(!ok(t)||q.wind!=null&&!ok(w)||q.dry&&!ok(p))return null;
    return t>=q.low&&t<=q.high&&(q.wind==null||w<=q.wind)&&(!q.dry||p<.005);
  }
  /** `s`: {t0, nDays, T, W, P} with hourly arrays from midnight local standard time. `q`: {low, high, wind, dry, h0, h1, need, run}.
      A day is good or not only when the missing hours could not change the answer. */
  function build(s,q){
    const days=[],span=q.h1-q.h0+1,bucket=()=>({hours:0,fit:0,days:0,good:0,starts:0,runs:0}),months=Array.from({length:12},bucket),dates=Array.from({length:366},bucket),years={};
    for(let d=0;d<s.nDays;d++){
      const at=new Date((s.t0+d)*864e5),m=at.getUTCMonth(),y=at.getUTCFullYear();let n=0,fit=0;
      for(let h=q.h0;h<=q.h1;h++){const v=hour(s.T[d*24+h],s.W[d*24+h],s.P[d*24+h],q);if(v===null)continue;n++;if(v)fit++;}
      days.push({d,y,m,slot:Math.round((Date.UTC(2000,m,at.getUTCDate())-Date.UTC(2000,0,1))/864e5),n,fit,good:!n?null:fit>=q.need?true:fit+span-n<q.need?false:null,run:null});
    }
    for(let i=0;i+q.run<=days.length;i++){ // only stretches with every day known: counting known failures alone would lower the odds
      let all=true,known=true;for(let j=i;j<i+q.run;j++){if(days[j].good===null)known=false;else if(!days[j].good)all=false;}
      if(known)days[i].run=all;
    }
    for(const x of days){
      const ym=(years[x.y]||={y:x.y,m:Array.from({length:12},()=>({days:0,known:0,good:0}))}).m[x.m];ym.days++;
      if(x.good!==null){ym.known++;ym.good+=x.good;}
      for(const b of [months[x.m],dates[x.slot]]){b.hours+=x.n;b.fit+=x.fit;if(x.good!==null){b.days++;b.good+=x.good;}if(x.run!==null){b.starts++;b.runs+=x.run;}}
    }
    return {q,days,months,dates,years:Object.values(years)};
  }
  const share=(b,key)=>key==='hour'?b.fit/b.hours:key==='run'?b.runs/b.starts:b.good/b.days;
  /** Chance on each of the 366 dates, pooled over a week on either side. */
  function curve(B,key){
    return B.dates.map((_,i)=>{const o={hours:0,fit:0,days:0,good:0,starts:0,runs:0};for(let j=-7;j<=7;j++)for(const k in o)o[k]+=B.dates[(i+j+366)%366][k];return share(o,key)});
  }
  /** Good days in each month: the median year and one year in ten either way, from months with at least 80% of days known. */
  function typical(B){
    return B.months.map((_,m)=>{const v=B.years.map(y=>y.m[m]).filter(x=>x.days>=28&&x.known>=.8*x.days).map(x=>x.good*x.days/x.known).sort((a,b)=>a-b),at=p=>{if(!v.length)return NaN;const k=(v.length-1)*p,i=Math.floor(k);return v[i]+(k-i)*((v[i+1]??v[i])-v[i])};return {n:v.length,mid:at(.5),low:at(.1),high:at(.9)}});
  }
  const api={hour,build,share,curve,typical};
  if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.GoodDays=api;
})();
