// Ranks U.S. cities against their own official records each night. country/map.json lists the cities, the store in
// nightly/ holds their records, and the ranks are worked out by digest.js, as for the archived stations.
// weeks.json is the same cities week by week, for the digest page and its feed, which show them in one list with the
// archived stations. `pages` names the archived station that is the same place as a city, so no place is listed twice.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {reading}=require('../nightly/records.cjs'),D=require('../digest.js'),H=require('../history-ranks.js'),U=require('../unusual.js');
const {reference}=require('../climate-check.js');
const DAY=864e5,YEARS=50,WEEKS=8,finite=Number.isFinite;
// Hours behind UTC at midnight standard time. A day that has not ended there can hold only its afternoon report.
const behind=state=>({HI:10,AK:9}[state]||8);
const finished=(state,now)=>Math.floor((now-behind(state)*36e5)/DAY)-1;

/** The store's rows as the fields history-ranks.js reads. Impossible values are left out, as pack() does. */
function fields(rows,last){
  if(!rows.length)return {};
  const base=Date.parse(rows[0][0])/DAY,columns={hi:[],lo:[],p:[],snow:[]},out={};
  for(const r of rows){
    if(base+columns.hi.length>last)break;
    let hi=reading(r[1]),lo=reading(r[2]);
    if(finite(hi)&&finite(lo)&&(hi<lo||hi-lo>70))hi=lo=null;
    const fit=(v,min,max)=>finite(v)&&v>=min&&v<=max?v:null;
    columns.hi.push(fit(hi,-90,140));columns.lo.push(fit(lo,-90,140));
    columns.p.push(fit(reading(r[3]),0,29.99));columns.snow.push(fit(reading(r[4]),0,59.9));
  }
  for(const [k,data] of Object.entries(columns)){
    const from=data.findIndex(finite);
    if(from>=0)out[k]={base:base+from,data:data.slice(from)};
  }
  return out;
}
/** The other year nearest the end of the record that this stretch is near: [value, year]. Ties go to the latest year. */
function record(f,read,[start,end,mode],k,dir){
  const [y]=H.parts(end),first=H.parts(Math.min(...Object.values(f).map(x=>x.base)))[0];let best=null;
  for(let q=first;q<y;q++){
    const b=H.span(start,end,mode,q-y);if(!b)continue;
    const v=H.aggregate(read,...b)[k==='t'?'mean':k];
    if(finite(v)&&(!best||dir*(v-best[0])>=-1e-7))best=[v,q];
  }
  return best;
}
const round=(v,n)=>+v.toFixed(n);

function city(f,windows,last){
  const read=(k,t)=>{const v=f[k]?.data[t-f[k].base];return finite(v)?v:NaN},end=D.lastDay(read,last);
  const {normal}=windows?U.normals(f,end):{};
  return {read,end,week:last=>D.week(f,read,normal,last-6,last),rank(){
    const out={};
    for(const [key,w] of Object.entries(windows)){
      const own=D.own(w,end),x=D.stretch(f,read,normal,...own),row={};
      for(const k of ['t','p','snow']){
        if(!x[k]?.rank||x[k].rank[2]<YEARS)continue;
        const n=k==='t'?2:k==='p'?2:1,r=x[k];
        row[k]={v:round(r.v,n),...(k==='t'?{dep:round(r.dep,2)}:{usual:round(r.usual,2)}),rank:r.rank,first:r.first};
        const best=record(f,read,own,k,r.rank[1]);
        if(best)row[k].best=[round(best[0],n),best[1]];
      }
      if(Object.keys(row).length)out[key]={...(own[1]<w.end&&{end:own[1]}),...row};
    }
    return out;
  }};
}

async function build({records,out,stations={},now=Date.now(),map=JSON.parse(fs.readFileSync(path.join(__dirname,'map.json')))}){
  const {stale,missing}=await records.update(map.cities.map(c=>c[0]));
  // Read twice, so that 400 histories are never in memory together.
  const load=([sid,,state])=>{const s=records.read(sid);return s&&fields(s.rows,finished(state,now))};
  const ends=new Map();
  for(const c of map.cities){
    const f=load(c);
    if(f?.hi&&f.lo)ends.set(c[0],city(f,null,finished(c[2],now)).end);
  }
  if(!ends.size)throw Error('No records to rank');
  const through=D.typical([...ends.values()]),windows=D.plan(through),rows={};
  const last=D.lastWeek(Math.floor(now/DAY),through),weeks=Array.from({length:WEEKS},(_,i)=>({end:last-7*i,rows:{}}));
  for(const c of map.cities){
    if(!(ends.get(c[0])>=through-D.STALE))continue;
    const one=city(load(c),windows,finished(c[2],now)),x=one.rank();
    if(Object.keys(x).length)rows[c[0]]=x;
    for(const w of weeks)w.rows[c[0]]=one.week(w.end);
  }
  // A bad night at the source must not replace a good map.
  if(Object.keys(rows).length<map.cities.length/2)throw Error('Only '+Object.keys(rows).length+' cities could be ranked');
  const pages={};
  for(const id of Object.keys(stations)){const area=reference(id).area;if(rows[area])pages[area]=id}
  fs.writeFileSync(path.join(out,'ranks.json'),JSON.stringify({version:1,built:new Date(now).toISOString(),through,windows,pages,rows}));
  const list=weeks.map(w=>D.gather(w.rows,w.end-6,w.end,YEARS)),names={},regions={};
  for(const [sid,name,state,region] of map.cities){names[sid]=name+', '+state;regions[state]=region}
  const short=(k,v)=>typeof v==='number'?round(v,2):v;
  fs.writeFileSync(path.join(out,'weeks.json'),JSON.stringify({version:2,built:new Date(now).toISOString(),names,regions,pages,weeks:list},short));
  console.log(`Ranked ${Object.keys(rows).length} of ${map.cities.length} cities through ${D.iso(through)}, ${stale.length} on an older copy, ${missing.length} missing`);
}
module.exports=build;
Object.assign(module.exports,{fields,city,finished,YEARS});
