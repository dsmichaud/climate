// Picks the airports each archived station is checked against, and writes checkup/neighbors.json.
//     node tools/checkup-neighbors.cjs path/to/data path/to/cache [ID ...]
// `data` holds index.json and ID/daily.csv.gz as published. With IDs, only those stations are picked again.
// Run it when a station joins the archive, then read the diff before committing.
'use strict';
const fs=require('node:fs'),path=require('node:path');
require('../city-names.js');
const {Records}=require('../nightly/records.cjs'),{fromRows,fromCsv,ownDaily}=require('../checkup/nightly.cjs'),{monthly,month,median}=require('../checkup/check.js');
const FILE=path.join(__dirname,'..','checkup','neighbors.json');
const MILES=130,MOST=8,YEARS=12;
const FEET=3500;         // summits and high valleys follow other weather
const SCATTER=2;         // °F, highs and lows together. An airport that wanders more than this says little.
const rad=Math.PI/180,miles=([a,b],[c,d])=>{const h=Math.sin((d-b)*rad/2)**2+Math.cos(b*rad)*Math.cos(d*rad)*Math.sin((c-a)*rad/2)**2;return 7917.6*Math.asin(Math.sqrt(h))};
// How much the monthly difference moves from one year to the next. A single shift hardly changes the middle value.
function scatter(own,other,to){
  const m=monthly(own,other,to-YEARS*12+1,to),d=[];
  for(let i=12;i<m.length;i++)if(m[i]!==null&&m[i-12]!==null)d.push(m[i]-m[i-12]);
  if(d.length<60)return NaN;
  const mid=median(d);return median(d.map(v=>Math.abs(v-mid)))*1.4826/Math.SQRT2;
}
/** Airports around a station. With `since`, those that closed after that date count too, for a check of the whole history. */
async function near(meta,since,feet=FEET){
  const dy=MILES/69,dx=dy/Math.cos(meta.lat*rad),body=JSON.stringify({bbox:[meta.lon-dx,meta.lat-dy,meta.lon+dx,meta.lat+dy].join(','),elems:['maxt'],meta:['name','state','ll','elev','sids','valid_daterange']});
  let list;
  for(let attempt=0;!list;attempt++)try{ // a reply now and then comes cut or garbled
    const r=await fetch('https://data.rcc-acis.org/StnMeta',{method:'POST',headers:{'Content-Type':'application/json'},body});
    if(!r.ok)throw Error('ACIS '+r.status);
    list=(await r.json()).meta;
  }catch(e){if(attempt>=2)throw e;await new Promise(done=>setTimeout(done,3000*2**attempt))}
  const recent=since||new Date(Date.now()-180*864e5).toISOString().slice(0,10),home=meta.elevM*3.281;
  // Type 5 is the airport ID. Airports report around the clock, so their days end at midnight, as ours do.
  return list.filter(s=>s.ll&&s.valid_daterange[0]?.[1]>recent&&Math.abs(s.elev-home)<=feet).flatMap(s=>{
    const id=s.sids.map(x=>x.split(' ')).find(x=>x[1]==='5')?.[0],mi=miles([meta.lon,meta.lat],s.ll);
    return id&&mi<=MILES?[{id,name:s.name,state:s.state,miles:Math.round(mi)}]:[]});
}
async function main(){
  const [data,cache,...only]=process.argv.slice(2),stations=JSON.parse(fs.readFileSync(path.join(data,'index.json'))).stations;
  const records=new Records(path.join(cache,'daily-records')),picked=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE)):{};
  const ids=only.length?only:Object.keys(stations),found={};
  for(const id of ids)found[id]=(await near(stations[id].meta)).filter(x=>x.id!==id);
  await records.update([...new Set(ids.flatMap(id=>found[id].map(x=>x.id)))]);
  const to=month(new Date().toISOString().slice(0,10))-1,since=`${Math.floor(to/12)-YEARS-1}-01-01`,books={},book=id=>books[id]??=fromRows(records.read(id)?.rows||[],since);
  for(const id of ids){
    const own=fromCsv(ownDaily(data,id),since),names=globalThis.CityNames;
    const best=found[id].map(x=>({...x,s:Math.hypot(...['hi','lo'].map(k=>scatter(own[k],book(x.id)[k],to)))})).filter(x=>x.s<=SCATTER).sort((a,b)=>a.s-b.s).slice(0,MOST);
    picked[id]=best.map(({id,name,state,miles})=>({id,name:picked[id]?.find(x=>x.id===id)?.name||(names?.[id]?`${names[id]}, ${state}`:`${name}, ${state}`),miles}));
    console.log(id,best.map(x=>`${x.id} ${x.miles} mi ${x.s.toFixed(2)}`).join(', '));
  }
  const text=Object.keys(picked).sort().map(id=>`${JSON.stringify(id)}:[\n  ${picked[id].map(x=>JSON.stringify(x)).join(',\n  ')}\n]`).join(',\n');
  fs.writeFileSync(FILE,`{\n${text}\n}\n`);
}
module.exports={near,MILES,FEET};
if(require.main===module)main();
