// Hourly climatology and event files for every archived station. The grid, report parsing and quality rules are the page's own (quality.js).
const {createGrid,doyOf,ingestIEM,finalize,qcGrid}=require('./quality.js');
  function quantileSorted(s, q) {
    const n = s.length; if (!n) return NaN;
    const pos = (n - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return s[lo] + (s[hi] - s[lo]) * (pos - lo);
  }
  function rhFromTTd(tF, tdF) {
    const t = (tF - 32) / 1.8, td = (tdF - 32) / 1.8, a = 17.625, b = 243.04;
    return 100 * Math.exp((a * td) / (b + td) - (a * t) / (b + t));
  }
  function heatIndexF(tF, tdF) {
    if (!(tF >= 80) || isNaN(tdF)) return NaN;
    const R = rhFromTTd(tF, tdF), T = tF;
    let hi = 0.5 * (T + 61 + (T - 68) * 1.2 + R * 0.094);
    if (hi >= 80) {
      hi = -42.379 + 2.04901523 * T + 10.14333127 * R - 0.22475541 * T * R - 0.00683783 * T * T - 0.05481717 * R * R
        + 0.00122874 * T * T * R + 0.00085282 * T * R * R - 0.00000199 * T * T * R * R;
      if (R < 13 && T <= 112) hi -= ((13 - R) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
      else if (R > 85 && T <= 87) hi += ((R - 85) / 10) * ((87 - T) / 5);
    }
    return hi;
  }
  /** NWS wind chill (°F); defined only at 50 °F or colder with wind above 3 mph, NaN otherwise. */
  function windChillF(tF, mph) {
    if (!(tF <= 50) || !(mph > 3)) return NaN;
    const v = Math.pow(mph, 0.16);
    return 35.74 + 0.6215 * tF - 35.75 * v + 0.4275 * tF * v;
  }
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const base=process.argv[2]||'data',last=new Date().getUTCFullYear()-1;
const finite=Number.isFinite, round=x=>Math.round(x*100)/100;
const monthDays=[31,29,31,30,31,30,31,31,30,31,30,31];
function summary(entries){
 if(!entries.length)return null;
 entries.sort((a,b)=>a[0]-b[0]);
 let v=entries.map(e=>e[0]);
 return [v.length,round(v.reduce((a,b)=>a+b,0)/v.length),...[.1,.5,.9].map(p=>round(quantileSorted(v,p))),
 round(v[0]),entries[0][1],round(v.at(-1)),entries.at(-1)[1]];
}
function summarizeSlot(g,days,h){
 const cols=Array.from({length:8},()=>[]),counts=new Array(24).fill(0);
 for(let day of days){
  const i=day*24+h,y=g.dayY[day],t=g.T[i],td=g.Td[i],w=g.W[i],dir=g.D[i],v=g.V[i],sky=g.C[i];
  [t,td,Math.min(100,rhFromTTd(t,td)),w,g.G[i],v,heatIndexF(t,td),windChillF(t,w)].forEach((x,j)=>{if(finite(x))cols[j].push([x,y])});
  if(w===0)counts[8]++;else if(w>0&&finite(dir))counts[Math.round(dir/45)%8]++;
  if(finite(sky))counts[9+sky]++;
  if(g.routinePresent[i]){
   counts[14]++;
   const code=(g.wxs[i]||'').replace(/VC\w+/g,'');
   [/RA|DZ/,/(?:^|[^L])SN|SG/,/FG/,/TS/].forEach((re,j)=>{if(re.test(code.replace(/(?:BL|DR)SN/g,'')))counts[15+j]++});
  }
  if(finite(v)){counts[19]++;[1,3,5].forEach((lim,j)=>{if(v<lim)counts[20+j]++})}
  if(finite(g.G[i]))counts[23]++;
 }
 return [...cols.map(summary),counts]
}
function processStation(id,st){
 const dir=path.join(base,id),g=createGrid(1991,last+1,0,id),loaded=[],eventYears=[];
 for(const y of st.years.filter(y=>y>=1991&&y<=last+1).sort()){
  let p=path.join(dir,y+'.csv');
  let raw=fs.existsSync(p)?fs.readFileSync(p):z.gunzipSync(fs.readFileSync(p+'.gz'));
  if(ingestIEM(g,raw.toString())){
   eventYears.push(y);
   if(y<=last)loaded.push(y)
  }
 }
 if(!loaded.length)return;
 finalize(g);const flags=qcGrid(g).length;
 require('./events/build.cjs')(dir,g,{rhFromTTd,heatIndexF,windChillF});
 for(const [from,to] of [[1991,2020],[1991,last],[last-9,last]]){
  const days=Array.from({length:12},()=>Array.from({length:32},()=>[])),buckets=Array.from({length:365},()=>[]);
  for(let i=0;i<g.nDays;i++)if(g.dayY[i]>=from&&g.dayY[i]<=to){
   days[g.dayM[i]][g.dayD[i]].push(i);buckets[g.dayDoy[i]].push(i)
  }
  let reports=0;
  for(let m=0;m<12;m++){
   const rows=[],samples={};
   for(let d=1;d<=monthDays[m];d++){
    const ord=doyOf(m,d);
    for(let k=-7;k<=7;k++){
     const j=(ord+k+365)%365;
     if(!samples[j])samples[j]=Array.from({length:24},(_,h)=>[g.T,g.Td].map(field=>buckets[j].map(i=>field[i*24+h]).filter(finite).map(round).sort((a,b)=>a-b)))
    }
    for(let h=0;h<24;h++){
     let slot=summarizeSlot(g,days[m][d],h);
     reports+=slot[8][14];
     for(let v=0;v<2;v++){
      let a=[];
      for(let k=-7;k<=7;k++)a.push(...samples[(ord+k+365)%365][h][v]);
      a.sort((a,b)=>a-b);
      slot.push(a.length>=30?[a.length,...[.1,.5,.9].map(q=>round(quantileSorted(a,q)))]:null)
     }
     rows.push(slot)
    }
   }
   const payload={id,from,to,month:m+1,rows,samples};
   fs.writeFileSync(path.join(dir,'hourly-'+from+'-'+to+'-'+(m+1)+'.gzdata'),z.gzipSync(JSON.stringify(payload),{level:7}));
  }
  console.log(id,from,to,reports,'reports');
 }
 return {name:st.meta.name,tz:st.meta.tz,lat:st.meta.lat,lon:st.meta.lon,loaded,eventYears,flags}
}
const stations={},index=JSON.parse(fs.readFileSync(path.join(base,'index.json')));
for(const [id,st] of Object.entries(index.stations)){
 if(!/^[A-Z0-9]{4}$/.test(id)||process.argv[3]&&id!==process.argv[3])continue;
 try{stations[id]=processStation(id,st)}catch(e){console.error(id,e);process.exitCode=1}
}
fs.writeFileSync(path.join(base,'hourly.json'),JSON.stringify({last,stations,eventVersion:2,eventLast:last+1,
 eventThrough:new Date(Date.now()-86400000).toISOString().slice(0,10)}));
