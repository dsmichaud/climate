/* Snow on the ground at many stations at once, for the Region pages. Who measured it comes from depth/plan-XX.json (see
   depth/README.md), the depths from NOAA. Winters in the U.S. and Canada are added up already, in depth/winters.json. */
(root=>{
  'use strict';
  const S=typeof module!=='undefined'&&module.exports?require('./snow-depth.js'):root.SnowDepth;
  const fin=Number.isFinite,DAY=864e5,iso=t=>new Date(t*DAY).toISOString().slice(0,10),num=s=>Date.parse(s)/DAY;
  const NCEI='https://www.ncei.noaa.gov/access/services/data/v1?dataset=daily-summaries&dataTypes=SNWD&format=csv&includeAttributes=true&stations=';
  const MANY=40,V=1;
  /** Runs fn over a list, a few at a time. */
  async function pool(list,n,fn){let i=0;await Promise.all(Array.from({length:Math.min(n,list.length)},async()=>{while(i<list.length){const x=list[i++];await fn(x)}}))}
  /** Who measured a station's depth in one winter: {ids, name, miles}, null when nobody trusted did, undefined when the plan does not say. */
  function source(plan,winter){
    const has=spans=>spans.some(([a,b])=>winter>=a&&winter<=b),s=plan?.s?.find(s=>has(s[3]));
    if(s)return {ids:[s[0]],name:s[1],miles:s[2]};
    if(plan?.x&&has(plan.x))return null;
    return plan?.o?{ids:plan.o,name:'',miles:0}:undefined;
  }
  /** From one station's daily depths, {date: inches}: the deepest in the period, and the days before and after it. */
  function around(days,dates){
    const a=num(dates[0]),z=num(dates.at(-1)),from=a-4,v=Array.from({length:z-from+5},(_,i)=>days[iso(from+i)]??NaN);
    S.clean(v);
    const during=v.slice(4,4+z-a+1).filter(fin);
    return {before:v[3],after:v[z-from+1],depth:during.length?Math.max(...during):NaN};
  }
  /** Adds depth, before, after and who measured it to each station of fetchRegionDays. `depth` from IEM stays only where
      the plan names nobody. Stations that could not be read are blank. */
  async function days(stations,dates,{getText,cacheGet,cachePut,signal,today=iso(Date.now()/DAY)}={}){
    const who=new Map(),ids=new Set();let missed=0;
    await pool(stations,24,async x=>{
      const p=await S.plan(x.id).catch(()=>{missed++;return null}),w=source(p,S.winterOf(dates[0],x.lat<0));
      who.set(x,w);w?.ids.forEach(i=>ids.add(i));
    });
    const list=[...ids].sort(),sets=[],got={},from=iso(num(dates[0])-4),to=[iso(num(dates.at(-1))+4),today].sort()[0];
    for(let i=0;i<list.length;i+=MANY)sets.push(list.slice(i,i+MANY));
    await pool(sets,3,async set=>{
      const key=`snwdr|${from}|${to}|${set.join(',')}`;let text=await cacheGet?.(key);
      if(text==null)try{
        text=await getText(NCEI+set.join(',')+`&startDate=${from}&endDate=${to}`,{signal,timeout:25000,retries:1});
        if(num(to)<num(today)-20)await cachePut?.(key,text);
      }catch(e){if(signal?.aborted)throw e;missed++;return}
      const by={};for(const line of text.split('\n')){const id=line.slice(1,12);(by[id]||=[]).push(line)}
      for(const id of set)got[id]=S.parse((by[id]||[]).join('\n'));
    });
    return {missed,stations:stations.map(x=>{
      const w=who.get(x);
      if(w===undefined)return {...x,before:NaN,after:NaN,from:null};
      const d=w?Object.assign({},...w.ids.map(i=>got[i]||{}).reverse()):{};
      return {...x,...around(d,dates),from:w&&w.miles>2?{name:w.name,miles:w.miles}:null};
    })};
  }
  let winters=null;
  const loadWinters=()=>winters||=fetch(`./depth/winters.json?v=${V}`,{signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{winters=null;throw e});
  const mean=a=>{const b=a.filter(fin);return b.length?b.reduce((s,v)=>s+v,0)/b.length:NaN};
  /** Averages over the winters ending y0 to y1, when at least six in ten of them were measured. */
  function average(row,first,y0,y1){
    const cut=a=>Array.from({length:y1-y0+1},(_,i)=>a[y0+i-first]).map(v=>v??NaN),cover=cut(row[0]),deep=cut(row[1]),need=Math.ceil((y1-y0+1)*.6);
    return {cover1:cover.filter(fin).length>=need?mean(cover):NaN,depth:deep.filter(fin).length>=need?mean(deep)/10:NaN,winters:cover.filter(fin).length};
  }
  /** The same two rows for a station elsewhere, from its observers' own days: days with 1 in, and ten times the mean depth of its three coldest months. */
  function rows(fill,y0,y1){
    const south=fill.south,a=num(south?`${y0}-01-01`:`${y0-1}-07-01`),n=num(south?`${y1+1}-01-01`:`${y1}-07-01`)-a,value=S.filler(fill),v=Array.from({length:n},(_,i)=>value(iso(a+i))??NaN);
    S.clean(v);S.bare(v,a,south);
    const cold=south?[5,6,7]:[11,0,1],by=new Map(S.winters(v,a,{south}).filter(w=>w.had>=.85*w.cold).map(w=>[w.end,w])),heart=new Map();
    v.forEach((x,i)=>{const d=iso(a+i);if(!fin(x)||!cold.includes(+d.slice(5,7)-1))return;const y=S.winterOf(d,south),h=heart.get(y)||[];h.push(x);heart.set(y,h)});
    const out=[[],[]];
    for(let y=y0;y<=y1;y++){const w=by.get(y),h=heart.get(y)||[];out[0].push(w?w.cover:null);out[1].push(w&&h.length>=75?mean(h)*10:null)}
    return out;
  }
  const FAR=40;                                                       // stations outside the U.S. and Canada read one by one
  /** Adds depth and cover1 (days a winter with 1 in) to stations of fetchRegionClimate. */
  async function averages(stations,y0,y1,{onProgress,...net}={}){
    const all=await loadWinters(),out=new Map(),rest=[];
    for(const x of stations){const row=all.stations[x.id];if(row)out.set(x,average(row,all.first,y0,y1));else if(!/^(K...|P[AFGHKLMOPTW]..|C[A-Z0-9]{3})$/.test(x.id))rest.push(x)}
    const near=rest.sort((a,b)=>a.km-b.km).slice(0,FAR);let done=0;
    await pool(near,5,async x=>{
      try{const f=await S.load(x.id,{south:x.lat<0,...net});if(f?.sources.length)out.set(x,average(rows(f,y0,y1),y0,y0,y1))}catch(e){if(net.signal?.aborted)throw e}
      onProgress?.(`Loading snow depth for ${++done} of ${near.length} stations`,done/near.length);
    });
    return stations.map(x=>({...x,depth:NaN,cover1:NaN,...out.get(x)}));
  }
  const api={source,around,days,average,rows,averages};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RegionDepth=api;
})(globalThis);
