// Find days, several conditions: every stretch of hours or days at a station that meets up to eight conditions at once.
// Used by the Find days and Similar days pages for any station. Values stay in °F, mph, inches, miles and millibars.
(()=>{
  'use strict';
  const ok=Number.isFinite,HOUR={},DAY={};
  const hour=(k,label,unit)=>{HOUR[k]={label,unit}},day=(k,label,unit)=>{DAY[k]={label,unit}};
  hour('T','Temperature','T');hour('Td','Dew point','T');hour('RH','Humidity','%');hour('W','Wind','S');hour('G','Gust','S');hour('wind','Wind or gust','S');
  hour('D','Wind direction','°');hour('V','Visibility','mi');hour('SLP','Sea-level pressure','mb');hour('P','Precipitation in the hour','P');hour('HI','Heat index','T');hour('WC','Wind chill','T');
  hour('C','Sky cover','sky');hour('wx','Weather','wx');hour('pct','Temperature percentile for the date and hour','pct');hour('priorRain','Precipitation in the 3 hours before','P');hour('previousT','Temperature an hour before','T');
  for(const [base,title,unit] of [['T','Temperature','dT'],['Td','Dew point','dT'],['SLP','Pressure','mb']])for(const n of [1,3,6,12,24]){hour(`${base}delta${n}`,`${title} change in ${n} h`,unit);Object.assign(HOUR[`${base}delta${n}`],{base,hours:n});}
  day('high','Daily high','T');day('low','Daily low','T');day('range','High minus low','dT');day('precip','Daily precipitation','P');day('snow','Daily snowfall','P');day('depth','Snow depth','P');
  day('maxwind','Peak wind or gust','S');day('minvis','Lowest visibility','mi');day('hours','Hours with a report','n');
  const VARS={...HOUR,...DAY},isDay=k=>Object.hasOwn(DAY,k);
  const WX=['Rain or drizzle','Snow','Fog','Thunder','Freezing rain or drizzle','Blowing snow','Ice pellets','Snow or blowing snow'];
  const CODES=[/RA|DZ/,/SN|SG/,/FG/,/TS/,/FZRA|FZDZ/,/BLSN/,/PL/,/SN|SG|BLSN/];
  const OPS={ge:'at least',gt:'above',le:'at most',lt:'below',eq:'exactly'};
  const weather=s=>{s=(s||'').replace(/VC\w+/g,'');return CODES.reduce((n,re,k)=>n+(re.test(k===1?s.replace(/(BL|DR)SN/g,''):s)?2**k:0),0)};
  const pass=(k,x,op,v)=>k==='wx'?!!(x&(1<<v)):op==='ge'?x>=v:op==='gt'?x>v:op==='le'?x<=v:op==='lt'?x<v:x===v;
  const PRESETS=[
    ['heat','Heat wave','day',3,[['high','ge',90]]],['night','Warm nights','day',2,[['low','ge',70]]],['muggy','Hot and humid','hour',3,[['T','ge',85],['Td','ge',70]]],['humid','Tropical dew point','hour',1,[['Td','ge',75]]],
    ['warm99','Unusual warmth','hour',1,[['pct','ge',99]]],['cold01','Arctic outbreak','hour',3,[['pct','le',1]]],['cold','Bitter wind chill','hour',6,[['WC','le',0]]],
    ['cooling','Rapid cooling','hour',1,[['Tdelta3','le',-15]]],['warming','Rapid warming','hour',1,[['Tdelta3','ge',15]]],['surge','30°F rise in 6 h','hour',1,[['Tdelta6','ge',30]]],['swing','Large daily range','day',1,[['range','ge',40]]],['dry','Dew point drop','hour',1,[['Tddelta6','le',-15]]],
    ['crossing','Freeze crossing','hour',1,[['previousT','gt',32],['T','le',32]]],['flash','Flash freeze','hour',1,[['previousT','gt',32],['T','le',32],['priorRain','ge',.01]]],['freeze','Freezing rain','hour',1,[['wx','eq',4],['T','le',32]]],['ice','Prolonged icing','hour',3,[['wx','eq',4],['T','le',32]]],
    ['snow','Blizzard conditions','hour',3,[['wind','ge',35],['V','le',.25],['wx','eq',7]]],['pease','Northeast wind and snow','hour',2,[['G','ge',40],['D','ge',30],['D','le',90],['V','le',.5],['wx','eq',1]]],
    ['storm','Thunderstorms','hour',1,[['wx','eq',3]]],['pressure','Pressure fall','hour',1,[['SLPdelta3','le',-6]]],['wind','High winds','hour',1,[['G','ge',50]]],['fog','Dense fog','hour',2,[['V','le',.25],['wx','eq',2]]],['wet','Heavy rain','day',1,[['precip','ge',2]]]
  ];
  const ALL=[1,2,3,4,5,6,7,8,9,10,11,12];
  const preset=k=>{const p=PRESETS.find(x=>x[0]===k)||PRESETS[0];return {mode:p[2],duration:p[3],join:'all',months:ALL.slice(),h0:0,h1:23,rules:p[4].map(r=>r.slice())}};

  /* The station's columns, each worked out when first asked for. `g` is the hourly grid, `days` the daily series the pages show,
     `fn` the formulas for humidity, heat index and wind chill. Temperatures are whole degrees, as the pages print them. */
  function source(g,days,fn){
    const kept={},n=g.nH,whole=a=>Float32Array.from(a,Math.round),each=f=>{const o=new Float32Array(n);for(let h=0;h<n;h++)o[h]=f(h);return o},sh=g.precipShift||0;
    const make={
      T:()=>whole(g.T.subarray(0,n)),Td:()=>whole(g.Td.subarray(0,n)),W:()=>g.W,G:()=>g.G,V:()=>g.V,C:()=>g.C,SLP:()=>g.SLP,
      P:()=>each(h=>g.P[h+sh]??NaN),D:()=>each(h=>g.W[h]>0&&g.D[h]>=0&&g.D[h]<=360?g.D[h]:NaN),
      RH:()=>each(h=>Math.min(100,fn.rh(g.T[h],g.Td[h]))),HI:()=>each(h=>Math.round(fn.hi(g.T[h],g.Td[h]))),WC:()=>each(h=>Math.round(fn.wc(g.T[h],g.W[h]))),
      wind:()=>each(h=>ok(g.W[h])?Math.max(g.W[h],ok(g.G[h])?g.G[h]:0):g.G[h]),
      wx:()=>each(h=>g.routinePresent&&!g.routinePresent[h]?NaN:weather(g.wxs[h])),
      pct:()=>percentiles(g),previousT:()=>each(h=>h?get('T')[h-1]:NaN),
      priorRain:()=>{const p=get('P');return each(h=>h<3?NaN:p[h-1]+p[h-2]+p[h-3])},
      range:()=>Float32Array.from(get('high'),(v,d)=>v-get('low')[d]),
      high:()=>whole(days.high),low:()=>whole(days.low),
      hours:()=>{const o=new Float32Array(g.nDays);for(let h=0;h<g.nDays*24;h++)o[(h/24)|0]+=g.routinePresent?g.routinePresent[h]:+ok(g.T[h]);return o}
    };
    function change({base,hours}){ // an hour missing in between breaks the interval
      const a=get(base),o=new Float32Array(n).fill(NaN);let run=0;
      for(let h=0;h<n;h++){run=ok(a[h])?run+1:0;if(run>hours)o[h]=base==='SLP'?Math.round((a[h]-a[h-hours])*10)/10:a[h]-a[h-hours];}
      return o;
    }
    const get=k=>kept[k]||=make[k]?make[k]():VARS[k]?.hours?change(VARS[k]):days[k]||new Float32Array(isDay(k)?g.nDays:n).fill(NaN);
    return {t0:g.t0,nDays:g.nDays,get,present:h=>!g.routinePresent||!!g.routinePresent[h],
      // blanks that say something: no gust in a report with wind, no direction in calm air, no wind chill when it is mild
      blank:(k,h)=>k==='G'||k==='WC'&&ok(g.T[h])||k==='D'&&g.W[h]===0?ok(g.W[h]):false};
  }
  /** Where each temperature falls among readings at the same hour within a week of the date, in all years loaded. */
  function percentiles(g){
    const out=new Float32Array(g.nH).fill(NaN),by=Array.from({length:365},()=>[]);
    for(let d=0;d<g.nDays;d++)by[g.dayDoy[d]].push(d);
    const pool=new Float64Array(16*(Math.ceil(g.nDays/365)+1)*2);
    for(let s=0;s<365;s++){
      const near=[];for(let j=-7;j<=7;j++)near.push(...by[(s+j+365)%365]);
      for(let h=0;h<24;h++){
        let n=0;for(const d of near){const v=g.T[d*24+h];if(ok(v))pool[n++]=v;}
        if(n<150)continue;
        const a=pool.subarray(0,n).sort(),at=(x,after)=>{let lo=0,hi=n;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<x||after&&a[m]===x)lo=m+1;else hi=m;}return lo};
        for(const d of by[s]){const i=d*24+h,x=g.T[i];if(ok(x))out[i]=Math.round(5000*(at(x,false)+at(x,true))/n)/100;}
      }
    }
    return out;
  }

  /** Every stretch that meets the query. `list` rows are [first, last, extreme of the first condition, where it was]. */
  function search(src,q){
    const step=q.mode==='hour'?24:1,day=s=>Date.parse(s)/864e5-src.t0,from=Math.max(0,q.from?day(q.from):0),to=Math.min(src.nDays-1,q.to?day(q.to):src.nDays-1);
    const tests=q.rules.map(([k,op,v])=>({k,op,v,day:isDay(k),a:src.get(k)})),all=q.join!=='any',months=new Set(q.months),low=/^l/.test(tests[0].op);
    const list=[],byYear={},valid=tests.map(()=>0);let begin=-1,best=NaN,at=-1,eligible=0,known=0,hits=0;
    const year=d=>new Date((src.t0+d)*864e5).getUTCFullYear();
    const finish=end=>{
      if(begin>=0&&end-begin>=q.duration){list.push([begin,end-1,best,at]);const y=year(Math.floor(begin/step));byYear[y]=(byYear[y]||0)+1;hits+=end-begin;}
      begin=-1;best=NaN;at=-1;
    };
    for(let d=from;d<=to;d++){
      if(!months.has(new Date((src.t0+d)*864e5).getUTCMonth()+1)){finish(d*step);continue;}
      for(let h=0;h<step;h++){
        const i=d*step+h;
        if(step===24&&!(q.h0<=q.h1?h>=q.h0&&h<=q.h1:h>=q.h0||h<=q.h1)){finish(i);continue;}
        eligible++;
        if(step===24&&!src.present(i)){finish(i);continue;}
        let good=all,have=0,first=NaN;
        for(let t=0;t<tests.length;t++){
          const {k,op,v,a,day}=tests[t],x=a[day?d:i];
          if(!ok(x)){if(all)good=false;if(!day&&src.blank(k,i))have++;continue;}
          have++;valid[t]++;
          const yes=pass(k,x,op,v);
          if(!t&&yes)first=k==='wx'?v:x;
          if(all?!yes:yes)good=!all;
        }
        if(have===tests.length)known++;
        if(!good){finish(i);continue;}
        if(begin<0)begin=i;
        if(ok(first)&&(!ok(best)||(low?first<best:first>best))){best=first;at=i;}
      }
    }
    finish((to+1)*step);
    return {list,byYear,eligible,known,hits,valid,from,to};
  }
  /** A query from an address or a saved search, or null when it is not one. Conditions this page does not have are dropped. */
  function clean(q){
    if(!q||typeof q!=='object'||!Array.isArray(q.rules))return null;
    const mode=q.mode==='day'?'day':'hour',date=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&ok(Date.parse(s))?s:'',num=(v,lo,hi,or)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:or;
    const rules=q.rules.filter(r=>Array.isArray(r)&&Object.hasOwn(VARS,r[0])&&(mode==='hour'||isDay(r[0]))&&Object.hasOwn(OPS,r[1])&&ok(r[2])&&!(r[0]==='wx'&&!WX[r[2]])).slice(0,8).map(r=>r.slice(0,3));
    if(!rules.length)return null;
    const months=Array.isArray(q.months)?ALL.filter(m=>q.months.includes(m)):[];
    return {mode,duration:num(q.duration,1,999,1),join:q.join==='any'?'any':'all',months:months.length?months:ALL.slice(),h0:num(q.h0,0,23,0),h1:num(q.h1,0,23,23),from:date(q.from),to:date(q.to),rules};
  }
  const api={HOUR,DAY,VARS,WX,OPS,PRESETS,preset,source,search,clean,isDay,weather};
  if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.Conditions=api;
})();
