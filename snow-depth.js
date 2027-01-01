/* Snow on the ground at any station, worldwide: which reports to believe, which blanks mean bare ground, and the
   averages, records and winters the pages show. Depths are inches, one value a day, NaN where nothing was reported.
   A day is an index into arrays of equal length; `day0` is days since 1970 of the first one. */
(root=>{
  'use strict';
  const fin=Number.isFinite,DAY=864e5,iso=t=>new Date(t*DAY).toISOString().slice(0,10),COVER=1;

  /** Set aside single reports that the days around them contradict. Returns [[day, value, reason]] and blanks them.
      A jump up is kept when measured snowfall supports it. */
  function clean(depth,snowfall){
    const out=[],n=depth.length,beside=(d,step)=>{for(let k=1;k<=3;k++){const v=depth[d+step*k];if(fin(v))return v}return NaN};
    for(let d=0;d<n;d++){
      const v=depth[d];if(!fin(v))continue;
      const a=beside(d,-1),b=beside(d,1);if(!fin(a)||!fin(b))continue;
      const hi=Math.max(a,b),lo=Math.min(a,b),fell=(snowfall?.[d]>0?snowfall[d]:0)+(snowfall?.[d-1]>0?snowfall[d-1]:0);
      const why=v>=hi+12&&v>=2*hi&&fell<(v-a)/2?'one-day jump in snow depth that the days around it contradict'
        :lo>=8&&v<=lo/4&&hi-lo<=.35*hi?'one-day drop in snow depth between two deep days':null;
      if(why)out.push([d,v,why]);
    }
    for(const [d] of out)depth[d]=NaN;
    return out;
  }

  /** Many countries send a depth only while snow lies, so bare ground is a blank. In the years when a station works that
      way (under one report in twenty is zero, over that year and the two on each side), a blank is taken as bare when the
      nearest reports on both sides are 2 in or less, in a year from one summer to the next with at least five reports.
      A blank beside deeper snow stays missing. Returns the days filled, as 1s. */
  function bare(depth,day0,south=false,until=depth.length){
    const filled=new Uint8Array(depth.length),by=new Map();
    const season=d=>{const t=new Date((day0+d)*DAY);return t.getUTCFullYear()+(!south&&t.getUTCMonth()>5?1:0)};
    depth.forEach((v,d)=>{if(!fin(v))return;const y=season(d),c=by.get(y)||{n:0,zero:0};c.n++;if(v===0)c.zero++;by.set(y,c)});
    const snowOnly=new Set([...by].filter(([y,c])=>{
      let n=0,zero=0;for(let k=y-2;k<=y+2;k++){const w=by.get(k);if(w){n+=w.n;zero+=w.zero}}
      return c.n-c.zero>=5&&n>=30&&zero<=n/20;
    }).map(([y])=>y));
    if(!snowOnly.size)return filled;
    const next=new Int32Array(depth.length).fill(-1);
    for(let d=depth.length-1,k=-1;d>=0;d--){next[d]=k;if(fin(depth[d])){k=d;next[d]=d}}
    for(let d=0,last=-1;d<until;d++){
      if(fin(depth[d])){last=d;continue}
      if(!snowOnly.has(season(d)))continue;
      const a=last>=0&&season(last)===season(d)?depth[last]:0,b=next[d]>=0&&season(next[d])===season(d)?depth[next[d]]:0;
      if(a<=2&&b<=2)filled[d]=1;
    }
    for(let d=0;d<until;d++)if(filled[d])depth[d]=0;
    return filled;
  }

  /** Winters, each July to June (January to December in the south): deepest, days with an inch, first and last cover.
      `whole` when nine in ten of the days from November to April (May to October in the south) have a depth. */
  function winters(depth,day0,{south=false,end=depth.length}={}){
    const by=new Map();
    for(let d=0;d<end;d++){
      const t=new Date((day0+d)*DAY),m=t.getUTCMonth(),y=t.getUTCFullYear()+(!south&&m>5?1:0),v=depth[d];
      let w=by.get(y);if(!w)by.set(y,w={end:y,max:NaN,maxDay:-1,cover:0,days:0,cold:0,had:0,first:-1,last:-1,run:0});
      const cold=south?m>=4&&m<=9:m>=10||m<=3;
      if(cold)w.cold++;
      if(!fin(v)){w._r=0;continue}
      w.days++;if(cold)w.had++;
      if(!(v<=w.max)){w.max=v;w.maxDay=d}
      if(v>=COVER){w.cover++;if(w.first<0)w.first=d;w.last=d;w._r=(w._r||0)+1;w.run=Math.max(w.run,w._r)}else w._r=0;
    }
    return [...by.values()].filter(w=>w.days).map(({_r,...w})=>({...w,whole:w.cold>=181&&w.had>=.9*w.cold}));
  }

  /** The deepest on each calendar date ('01-14') with the year, and how many years have a depth that day. */
  function byDate(depth,day0,end=depth.length){
    const out={};
    for(let d=0;d<end;d++){
      const v=depth[d];if(!fin(v))continue;
      const s=iso(day0+d),o=out[s.slice(5)]||={max:NaN,years:[],n:0};
      o.n++;if(!(v<=o.max)){o.max=v;o.years=[+s.slice(0,4)]}else if(v===o.max&&v>0)o.years.push(+s.slice(0,4));
    }
    return out;
  }
  /* ---------- who measured it ---------- */
  // depth/plan-XX.json, made by tools/snow-depth-sources.py, holds for each station `s`, the observers for the winters it
  // did not measure itself, [NOAA ID, place, miles, [[first winter, last winter], ...]], `x`, its own winters that the
  // stations around it contradict, and in the U.S. and Canada `o`, NOAA's IDs for its own record. A winter is named for its spring, or in the south for its calendar year.
  const V=2,NCEI='https://www.ncei.noaa.gov/access/services/data/v1?dataset=daily-summaries&dataTypes=SNWD&format=csv&includeAttributes=true&stations=';
  const winterOf=(date,south)=>+date.slice(0,4)+(!south&&+date.slice(5,7)>6?1:0);
  const within=(spans,y)=>spans.some(([a,b])=>y>=a&&y<=b);
  const files=new Map();
  function plan(id){
    const k=String(id).slice(0,2);
    if(!/^[A-Z0-9]{2}$/.test(k))return Promise.resolve(null);
    if(!files.has(k))files.set(k,fetch(`./depth/plan-${k}.json?v=${V}`,{signal:AbortSignal.timeout(10000)}).then(r=>{if(r.status===404)return {};if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{files.delete(k);throw e}));
    return files.get(k).then(all=>Object.hasOwn(all,id)?all[id]:null);
  }
  /** NOAA's daily-summaries reply as {date: inches}, without values that failed its checks. A trace is 0. */
  function parse(text){
    const out={};
    for(const m of text.matchAll(/^"[^"]*","(\d{4}-\d\d-\d\d)","\s*(\d+)","([^"]*)"/gm)){
      if(m[3].split(',')[1]?.trim())continue;
      out[m[1]]=Math.round(+m[2]/2.54)/10;
    }
    return out;
  }
  /** The observers and their depths for one station, or null when it measured everything itself. An observer who fails to
      load is left out and named in `missed`. */
  async function load(id,{south=false,getText,cacheGet,cachePut,signal}={}){
    const p=await plan(id);if(!p?.s&&!p?.x)return null;
    const today=new Date().toISOString().slice(0,10),missed=[];
    const sources=await Promise.all((p.s||[]).map(async([sid,name,miles,spans])=>{
      const from=`${spans[0][0]-(south?0:1)}-${south?'01':'07'}-01`,end=spans.at(-1)[1],open=end===9999,to=open?today:`${end}-${south?'12-31':'06-30'}`,key=`snwd1|${sid}|${from}|${open?'':to}`;
      let days=null;
      try{
        const kept=await cacheGet?.(key);
        if(kept&&(!open||kept.day===today))days=kept.days;
        else{
          days=parse(await getText(`${NCEI}${sid}&startDate=${from}&endDate=${to}`,{signal,timeout:20000,retries:1}));
          if(Object.keys(days).length)await cachePut?.(key,{day:today,days});
        }
      }catch(e){if(signal?.aborted)throw e;missed.push(name)}
      return days&&{sid,name,miles,spans,days};
    }));
    return {sources:sources.filter(Boolean),refused:p.x||[],south,missed};
  }
  /** What to show on a date: inches, NaN where the observer has nothing, or undefined to keep the station's own value.
      A winter comes whole from one observer. */
  function filler(fill){
    return date=>{
      const y=winterOf(date,fill.south),s=fill.sources.find(s=>within(s.spans,y));
      return s?s.days[date]??NaN:within(fill.refused,y)?NaN:undefined;
    };
  }
  /** The places that filled these dates, the most used first: [{name, miles}]. Those within 2 miles are the station itself. */
  function places(fill,dates){
    const n=new Map();
    for(const d of dates){const y=winterOf(d,fill.south),s=fill.sources.find(s=>within(s.spans,y));if(s&&s.miles>2)n.set(s,(n.get(s)||0)+1)}
    return [...n.keys()].sort((a,b)=>n.get(b)-n.get(a));
  }
  const api={clean,bare,winters,byDate,plan,parse,load,filler,places,winterOf,COVER};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SnowDepth=api;
})(globalThis);
