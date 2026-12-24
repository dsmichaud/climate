// Annual cross-check. Never feed a bulletin or an hourly estimate back into the graph.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {sources,number,selectSources,summarize}=require('./climate-check.js');
const fields={hi:'high',lo:'low',p:'precip',snow:'snow'},hour=3600000,day=24*hour;
const iso=t=>new Date(t).toISOString().slice(0,10);
function clock(year,tz){
  // Current network is in North America. January gives the standard offset.
  const fmt=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'shortOffset'});
  const offset=t=>Number(fmt.formatToParts(t).find(x=>x.type==='timeZoneName').value.slice(3));
  const start=Date.UTC(year,0,1),standard=offset(start+14*day);
  if(!Number.isInteger(standard))throw Error('Unsupported station offset');
  const dates=[],summer=new Set();
  for(let t=start;t<Date.UTC(year+1,0,1);t+=day){
    dates.push(iso(t));
    if(offset(t-standard*hour)>standard)summer.add(iso(t));
  }
  return {dates,summer,standard};
}
function reports(id,calendar,results){
  const out=new Map(),office=sources[id]?.[0];
  // Use the issuing office on the product itself. IEM's station WFO can differ (MHT).
  const pattern=new RegExp('^([0-9]{12})-K'+office+'-CDUS[0-9]{2}-CLI'+id.slice(1)+'(?:-[A-Z0-9]+)?$');
  for(const r of results){
    const stamp=pattern.exec(r.product)?.[1];
    if(!stamp||r.station!==id||!calendar.dates.includes(r.valid))throw Error('Unexpected CLI identity or date');
    const issued=Date.UTC(+stamp.slice(0,4),+stamp.slice(4,6)-1,+stamp.slice(6,8),+stamp.slice(8,10),+stamp.slice(10));
    const end=Date.parse(r.valid)+day-calendar.standard*hour;
    const prev=out.get(r.valid);
    if(!prev||issued>=prev.issued)out.set(r.valid,{r,issued,early:issued<end});
  }
  return out;
}
function boundaries(csv,{dates,summer}){
  const [header,...lines]=csv.trim().split(/\r?\n/).filter(l=>l&&l[0]!=='#');
  const cols=header?.split(',')||[],t=cols.indexOf('valid'),v=cols.indexOf('tmpf');
  const hours=new Map(),out={};
  if(t<0||v<0)return out;
  for(const line of lines){
    const cells=line.split(','),stamp=cells[t],x=number('hi',cells[v]);
    if(!stamp||!(x>=-90&&x<=140))continue;
    const key=stamp.slice(0,13),a=hours.get(key)||[];
    a.push(x);hours.set(key,a);
  }
  dates.forEach((date,i)=>{
    const next=dates[i+1];
    if(!summer.has(date)||!summer.has(next))return;
    const first=hours.get(date+' 00'),last=hours.get(next+' 00');
    const shared=Array.from({length:23},(_,h)=>hours.get(date+' '+String(h+1).padStart(2,'0'))).filter(Boolean);
    if(!first||!last||shared.length<19)return;
    const inside=shared.flat();
    out[date]=[Math.max,Math.min].map(fn=>[fn(...first,...inside),fn(...inside,...last)]);
  });
  return out;
}
function record(k,prior,current,y,years){
  // Some products already include the observation year in the standing record.
  if(!years.includes(y)||current==null)return prior;
  if(!prior||(k==='lo'?current<prior[0]:current>prior[0]))return [current,[y]];
  return current===prior[0]?[current,[...prior[1],y]]:prior;
}
function audit(book,rows,calendar,byDate,hourly,status){
  const year=+calendar.dates[0].slice(0,4),hasCLI=byDate.size>0;
  const chosen=selectSources(book.sources,'auto'),refs={},prior={},obs={},days=[];
  for(const k in fields)refs[k]=chosen[k]?.code||null;
  const alternate=book.sources.area?'area':book.sources.acis?'acis':null;
  const compare=hasCLI&&alternate&&Object.keys(fields).some(k=>refs[k]!==alternate&&book.sources[alternate].stats[k].days)?alternate:null;
  for(const code of new Set([...Object.values(refs),'ghcn','iem',compare])){
    if(!code||!rows[code])continue;
    if(hasCLI)prior[code]=summarize(code,rows[code],year+'-01-01').records;
    const sample=rows[code].filter(r=>r[0]>=year+'-01-01'&&r[0]<(year+1)+'-01-01');
    obs[code]=summarize(code,sample,(year+1)+'-01-01').records;
    if(code==='iem')for(const row of sample){
      for(const [k,i] of [['p',3],['snow',4]]){
        const v=obs.iem[k][row[0].slice(5)];
        if(v&&+row[i]===0.0001)v[0]='T';
      }
    }
  }
  for(const date of calendar.dates){
    const cli=byDate.get(date),md=date.slice(5);
    const entry={date,product:cli?.r.product,early:cli?.early||undefined,values:{},records:{},hours:hourly[date]};
    days.push(entry);
    if(hasCLI&&(!cli||cli.early))continue;
    if(compare)entry.alternate={};
    for(const [k,field] of Object.entries(fields)){
      const read=code=>obs[code]?.[k][md]?.[0]??null;
      const reported=cli?.r[field];
      const data=reported==='T'?'T':number(k,reported);
      entry.values[k]=hasCLI?[data,read('ghcn'),read('iem')]:[read('ghcn'),read('iem')];
      if(!hasCLI)continue;
      const raw=cli.r[field+'_record'],value=number(k,raw),ys=cli.r[field+'_record_years'];
      const years=Array.isArray(ys)?ys.filter(y=>Number.isInteger(y)&&y>0&&y<=year):[];
      const bestFor=code=>{
        const v=read(code);
        return record(k,prior[code]?.[k][md],v==='T'?0:v,year,years);
      };
      const best=bestFor(refs[k]);
      if(compare)entry.alternate[k]=bestFor(compare)?.slice(0,2)||[null,[]];
      entry.records[k]=[raw==='T'?'T':value,years,best?.[0]??null,best?.[1]||[]];
    }
  }
  return {id:book.id,version:1,year,area:book.area,refs,compare,hasCLI,status,days};
}
// A transient connection failure must not remove a year's worth of checks.
async function retrieve(request,id,year,calendar,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
  for(let attempt=0;;attempt++){
    try{
      const r=await request('https://mesonet.agron.iastate.edu/json/cli.py?station='+id+'&year='+year,{signal:AbortSignal.timeout(25000)});
      if(!r.ok)throw Error('IEM '+r.status);
      const {results}=await r.json();
      if(!Array.isArray(results))throw Error('Missing results');
      const byDate=reports(id,calendar,results);
      if(!byDate.size&&sources[id]?.[1])throw Error('No expected CLI reports');
      return {byDate,results};
    }catch(e){
      if(attempt>=3)throw e;
      await wait(2000*2**attempt);
    }
  }
}
async function build({book,rows,dir,cache,meta,request}){
  const id=book.id,year=Number(book.until.slice(0,4))-1,calendar=clock(year,meta.tz);
  const file=path.join(cache,'cli-'+id+'-'+year+'.json.gz');
  let byDate,status='current';
  const cached=()=>reports(id,calendar,JSON.parse(z.gunzipSync(fs.readFileSync(file))));
  if(fs.existsSync(file)&&Date.now()-fs.statSync(file).mtimeMs<day){
    try{byDate=cached()}catch(e){console.warn(id,'Invalid CLI cache',e.message)}
  }
  if(!byDate)try{
    const fresh=await retrieve(request,id,year,calendar);
    byDate=fresh.byDate;
    fs.writeFileSync(file,z.gzipSync(JSON.stringify(fresh.results)));
  }catch(e){
    console.warn(id,'CLI',e.message);
    try{byDate=cached();status='cached'}catch{byDate=new Map();status='offline'}
  }
  const csv=path.join(dir,year+'.csv');
  let hourly={};
  try{hourly=boundaries(fs.existsSync(csv)?fs.readFileSync(csv,'utf8'):z.gunzipSync(fs.readFileSync(csv+'.gz')).toString(),calendar)}
  catch(e){console.warn(id,'Hourly diagnostic unavailable',e.message)}
  const result=audit(book,rows,calendar,byDate,hourly,status);
  fs.writeFileSync(path.join(dir,'report-audit.json.gz'),z.gzipSync(JSON.stringify(result)));
  console.log(id,'CLI',year,status,byDate.size,'hourly checks',Object.keys(hourly).length);
}
module.exports={retrieve,build,audit,record,clock,boundaries,reports};
