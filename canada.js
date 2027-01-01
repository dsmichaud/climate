/* Canadian airports: Environment Canada's daily record and hourly precipitation, which IEM does not have.
   canada/build.py makes one file an airport each day. The nearest automatic gauge that worked serves each month.
   Today's hours come straight from Environment Canada. Rules and evidence: canada/README.md. */
(root=>{
  'use strict';
  const FILES='https://airports.station-climate.workers.dev/canada/',SWOB='https://api.weather.gc.ca/collections/swob-realtime/items?';
  const H=36e5,DAY=864e5,IN=25.4,TRACE=.0001,AT=3;  // km: a gauge this close is at the airport
  const inches=mm10=>mm10/10/IN;
  const ok=r=>{if(!r.ok)throw Error('HTTP '+r.status);return r};
  async function unzip(r){
    const buf=new Uint8Array(await r.arrayBuffer());
    return JSON.parse(buf[0]===31&&buf[1]===139?await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(buf));
  }
  let index=null;
  const files=new Map();
  /** An airport's file, or null when Environment Canada has nothing for it. Fails when it cannot be read. */
  async function load(id){
    if(!index||Date.now()-index.at>H){
      const list=fetch(FILES+'index.json',{signal:AbortSignal.timeout(12000)}).then(r=>ok(r).json());
      index={at:Date.now(),list};list.catch(()=>{index=null});
    }
    const x=await index.list;
    if(!Object.hasOwn(x.airports,id))return null;
    const key=id+x.v;
    if(!files.has(key)){
      if(files.size>=6)files.delete(files.keys().next().value);
      const f=fetch(`${FILES}${id}.json.gz?v=${x.v}`,{signal:AbortSignal.timeout(25000)}).then(ok).then(unzip);
      files.set(key,f);f.catch(()=>files.delete(key));
    }
    return files.get(key);
  }
  /** The daily record as Map(date, row), in the units and form of Data.parseGhcnd. */
  function days(file){
    const d=file?.days;if(!d)return null;
    const n=Math.max(...['tmax','tmin','prcp','snow','snwd'].map(k=>d[k]?.length||0)),first=Date.parse(d.first),out=new Map();
    const c=v=>v==null?NaN:v*.18+32,rain=v=>v==null?NaN:v<0?TRACE:v/254,deep=v=>v==null?NaN:v<0?TRACE:v/25.4;
    for(let i=0;i<n;i++){
      const date=new Date(first+i*DAY).toISOString().slice(0,10);
      const r={date,tmax:c(d.tmax?.[i]),tmin:c(d.tmin?.[i]),prcp:rain(d.prcp?.[i]),snow:deep(d.snow?.[i]),snwd:deep(d.snwd?.[i]),tmaxHourly:false,tminHourly:false,flagged:true};
      if([r.tmax,r.tmin,r.prcp,r.snow,r.snwd].some(Number.isFinite))out.set(date,r);
    }
    return out;
  }
  /** Each hour with a report as [end of the hour, inches]. */
  function hours(file){
    const h=file?.hours;if(!h)return [];
    const v=new Float64Array(h.n);let k=0;
    for(let i=0;i<h.wet.length;i+=2){k+=h.wet[i];v[k]=inches(h.wet[i+1])}
    for(const [a,n] of h.none)v.fill(NaN,a,a+n);
    const out=[];
    v.forEach((x,i)=>{if(x>=0)out.push([h.t0*1000+i*H,x])});
    return out;
  }
  /** The gauge that served last, while it still reports: {id, name, km}. */
  function now(file,at=Date.now()){
    const s=file?.spans?.at(-1);if(!s||at-s[1]*1000>10*DAY)return null;
    const [id,name,km]=file.gauges[s[2]];return {id,name,km};
  }
  const recent=new Map();
  /** The gauge's hours since the file was made, straight from Environment Canada, as hours() gives them. */
  function live(file,at=Date.now()){
    const g=now(file,at);if(!g)return Promise.resolve([]);
    const kept=recent.get(g.id);if(kept&&at-kept.at<180000)return kept.rows;
    const from=Math.max(at-3*DAY,(file.hours.t0+(file.hours.n-1)*3600)*1000-DAY),iso=t=>new Date(t).toISOString().slice(0,19)+'Z';
    const q=new URLSearchParams({f:'json','msc_id-value':g.id,datetime:iso(from)+'/'+iso(at),'_is-minutely_obs-value':'false',properties:'date_tm-value,pcpn_amt_pst1hr',skipGeometry:'true',limit:'500'});
    const rows=fetch(SWOB+q,{signal:AbortSignal.timeout(12000)}).then(r=>ok(r).json()).then(decode);
    if(recent.size>=8)recent.delete(recent.keys().next().value);
    recent.set(g.id,{at,rows});rows.catch(()=>recent.delete(g.id));
    return rows;
  }
  /** No daily total can check these yet, and some gauges send false hours of 600 to 1,000 mm, so over 50 mm is left out. */
  function decode(reply){
    const by=new Map();
    for(const {properties:p} of reply.features||[]){
      const t=Date.parse(p['date_tm-value']),v=p.pcpn_amt_pst1hr;
      if(t%H===0&&typeof v==='number'&&v>=0&&v<=50)by.set(t,v/IN);
    }
    return [...by].sort((a,b)=>a[0]-b[0]);
  }
  /** The file's hours, then any later ones. */
  function join(old,more){
    const have=new Set(old.slice(-400).map(r=>r[0]));
    return old.concat(more.filter(r=>!have.has(r[0]))).sort((a,b)=>a[0]-b[0]);
  }
  /** Put the gauge's hours in a grid in place of IEM's, which are zero at every staffed airport, rain or not.
      An hour goes where a report at its end would. When clocks go back, the hour that comes twice holds both.
      Without a gauge, IEM's years of nothing but zeros are blanked. offset(t): local time minus UTC. */
  function place(g,rows,offset){
    if(!rows?.length){
      const n=g.P.length,year=8766;
      for(let a=0;a<n;a+=year){const part=g.P.subarray(a,Math.min(n,a+year));if(!part.some(v=>v>0))part.fill(NaN)}
      return;
    }
    g.P.fill(NaN);
    const at=new Map(),day=d=>{let o=at.get(d);if(o===undefined)at.set(d,o=offset(d*DAY));return o};
    for(const [t,v] of rows){
      const d=Math.floor(t/DAY),a=day(d),h=Math.round((t+(a===day(d+1)?a:offset(t)))/H)-g.t0*24;
      if(h>=0&&h<g.nH)g.P[h]=(Number.isFinite(g.P[h])?g.P[h]:0)+v;
    }
  }
  /** Today's reports with the gauge's hours in place of IEM's amounts. Without a gauge, only amounts in the report text count. */
  function today(reports,rows){
    const on=!!rows?.length,out=reports.map(({trace,...r})=>({...r,precip:NaN,noGauge:on}));
    if(on)for(const [t,v] of rows)out.push({at:t-60000,precip:v,trace:false,gauge:true});      // the last minute of its hour
    return out.sort((a,b)=>a.at-b.at);
  }
  /** The gauges away from the airport behind these years, the most used first: [{name, km}]. */
  function away(file,from=0){
    const n=new Map(),start=Date.UTC(from||1,0,1)/1000;
    for(const [a,b,k] of file?.spans||[])if(b>start&&file.gauges[k][2]>AT)n.set(k,(n.get(k)||0)+b-Math.max(a,start));
    return [...n].sort((a,b)=>b[1]-a[1]).map(([k])=>({name:file.gauges[k][1],km:file.gauges[k][2]}));
  }
  /** The gauge's name on a date ('2026-09-01'), or null when it is at the airport or there was none. */
  function at(file,date){
    const t=Date.parse(date)/1000+43200,s=file?.spans?.find(([a,b])=>t>=a&&t<b)||(t>=(file?.spans?.at(-1)?.[1]??Infinity)?now(file)&&file.spans.at(-1):null);
    const g=s&&file.gauges[s[2]];return g&&g[2]>AT?{name:g[1],km:g[2]}:null;
  }
  const first=file=>file?.spans?.length?new Date(file.spans[0][0]*1000).getUTCFullYear():null;
  const api={load,days,hours,live,decode,join,place,today,away,at,now,first,AT};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Canada=api;
})(globalThis);
