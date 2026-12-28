// Checks every archived station against the airports in neighbors.json. Writes data/checkup/stations.json for the page
// and data/checkup/notes.json, the short cautions other pages show. See README.md in this folder.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {reading}=require('../nightly/records.cjs'),{check}=require('./check.js');
const DAY=864e5,YEARS=20;
const fit=v=>Number.isFinite(v)&&v>=-90&&v<=140;
function put(book,date,hi,lo){
  if(fit(hi)&&fit(lo)&&(hi<lo||hi-lo>70))return;
  if(fit(hi))book.hi.set(date,hi);
  if(fit(lo))book.lo.set(date,lo);
}
/** The store's rows as {hi,lo}, maps of date to °F. */
function fromRows(rows,since){
  const book={hi:new Map(),lo:new Map()};
  for(const r of rows)if(r[0]>=since)put(book,r[0],reading(r[1])??NaN,reading(r[2])??NaN);
  return book;
}
/** The same from a station's own daily.csv, which is what the site shows. */
function fromCsv(text,since){
  const book={hi:new Map(),lo:new Map()},[head,...lines]=text.trim().split(/\r?\n/),h=head.split(','),[d,a,b]=['day','max_temp_f','min_temp_f'].map(n=>h.indexOf(n));
  if(d<0||a<0||b<0)throw Error('Unexpected columns in daily.csv');
  for(const l of lines){const f=l.split(',');if(f[d]>=since)put(book,f[d],parseFloat(f[a]),parseFloat(f[b]))}
  return book;
}
function ownDaily(data,id){
  const file=path.join(data,id,'daily.csv');
  return fs.existsSync(file)?fs.readFileSync(file,'utf8'):z.gunzipSync(fs.readFileSync(file+'.gz')).toString();
}
async function step({records,data,out,stations},now=Date.now()){
  const plan=JSON.parse(fs.readFileSync(path.join(__dirname,'neighbors.json'))),ids=Object.keys(stations);
  // The last day that has ended in the lower 48, where every archived station is.
  const today=new Date((Math.floor((now-8*36e5)/DAY)-1)*DAY).toISOString().slice(0,10),since=`${+today.slice(0,4)-YEARS}-01-01`;
  const {stale,missing}=await records.update([...new Set(ids.flatMap(id=>(plan[id]||[]).map(n=>n.id)))]);
  const books={},book=id=>books[id]??=fromRows(records.read(id)?.rows||[],since);
  const result={},notes={};let judged=0;
  for(const id of ids){
    const near=plan[id]||[],name=stations[id].meta?.name;
    if(!near.length)console.log(`::warning::Station check-up: ${id} has no airports to compare with. Run tools/checkup-neighbors.cjs.`);
    try{
      const x=check(fromCsv(ownDaily(data,id),since),near.map(n=>book(n.id)),today);
      const {hi,lo}=x;
      result[id]={name,last:x.last,through:x.through,from:x.from,near:near.map((n,j)=>({...n,hi:hi.sizes?.[j]??null,lo:lo.sizes?.[j]??null}))};
      for(const k of ['hi','lo']){
        const {judged:ok,line,flag,recent}=x[k];
        result[id][k]={judged:ok,line,...(flag&&{flag}),...(recent&&{recent})};
        if(ok)judged++;
        if(flag)(notes[id]??={})[k]={since:flag.since,size:flag.size};
        if(recent)((notes[id]??={}).recent??={})[k]={from:recent.from,to:recent.to,size:recent.size};
      }
      console.log(id,['hi','lo'].map(k=>`${k} ${x[k].flag?`${x[k].flag.size>0?'+':''}${x[k].flag.size} since ${x[k].flag.since}`:x[k].judged?'steady':'not judged'}${x[k].recent?` (last two weeks ${x[k].recent.size})`:''}`).join(', '));
    }catch(e){console.warn(id,'Station check-up:',e.message);result[id]={name,near:[],hi:{judged:false,line:[]},lo:{judged:false,line:[]}}}
  }
  // A night when most stations cannot be judged is a fault in the source, so the last good files stay.
  if(judged<ids.length)throw Error(`Only ${judged} of ${ids.length*2} checks could be made`);
  const built=new Date(now).toISOString();
  fs.writeFileSync(path.join(out,'stations.json'),JSON.stringify({version:1,built,today,stale,missing,stations:result}));
  fs.writeFileSync(path.join(out,'notes.json'),JSON.stringify({version:1,built,today,notes}));
}
module.exports=Object.assign(step,{fromRows,fromCsv,ownDaily});
