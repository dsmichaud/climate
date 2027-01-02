// Chooses observers for every airport in a list and writes the files the pages read.
//     node snow/build.cjs STORE AIRPORTS.json OUT [LAST]
// LAST is the report.json of the last run: observers already in use are kept unless another is clearly better.
// STORE comes from fetch.py. AIRPORTS.json is a list of {id,name,state,lat,lon,elev,y0,own} (airports.cjs makes it).
// OUT gets ID.json.gz for every airport with a record, winters/YEAR.json.gz and winters/all.json.gz with all airports at once (snow.js, byWinter and totals), index.json for the pages and report.json for people.
'use strict';
const {byWinter,totals}=require('./snow.js');
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),{fork}=require('node:child_process');
const WORKERS=3,FIRST=1931;      // the first winter of the store, by the year it ends
/** What an airport's record looks like: own (nothing to fill), fill, old (nobody in the last ten winters), rare (hardly ever snows) or none. */
function status(a,file,usual,current){
  const W=file?.winters||[],recent=W.filter(w=>w.end>=current-10).length,since=Math.min(Math.max(a.y0||1950,1950),current-10);
  const own=new Set((file?.sources||[]).filter(s=>s.airport).map(s=>s.id)),filled=W.filter(w=>w.end>=since&&!own.has(w.source)).length;
  if(!(usual>=1))return 'rare';
  if(recent<5)return W.length>=10?'old':'none';
  return filled||file.now&&!own.has(file.now.source)?'fill':'own';
}
function work(store,airports,out,part,last){
  const {Store}=require('./pick.cjs'),S=new Store(store),rows=[],winters={},sums={},before=new Map((last?JSON.parse(fs.readFileSync(last)).rows:[]).map(r=>[r.id,r.sources.map(s=>s[0])]));
  const list=JSON.parse(fs.readFileSync(airports)).sort((a,b)=>a.lon-b.lon||(a.id<b.id?-1:1)),n=Math.ceil(list.length/WORKERS);
  for(const a of list.slice(part*n,(part+1)*n)){
    a.before=before.get(a.id)||[];
    const usual=S.usual(a);let file=S.file(a);const st=status(a,file,usual,S.current);
    if(st==='rare'&&!file?.winters.some(w=>w.total>=1))file=null;              // nothing worth showing
    if(file){
      fs.writeFileSync(path.join(out,a.id+'.json.gz'),z.gzipSync(JSON.stringify({...file,status:st})));
      for(const [y,w] of Object.entries(byWinter(file)))(winters[y]||={})[a.id]=w;
      sums[a.id]=totals(file,FIRST,S.current-1);
    }
    const count=W=>W.filter(w=>w.whole).length;
    rows.push({id:a.id,name:a.name,state:a.state,status:st,usual:usual===null?null:+usual.toFixed(1),file:!!file,winters:file?count(file.winters):0,recent:file?file.winters.filter(w=>w.end>=S.current-10).length:0,lead:file?.sources.find(s=>s.id===file.normal?.source)||null,average:file?.normal?.total??null,now:file?.now?.source||null,left:file?.left||[],sources:(file?.sources||[]).map(s=>[s.sid,s.name,s.miles,s.used])});
  }
  fs.writeFileSync(path.join(out,`part-${part}.json`),JSON.stringify({last:S.last,rows,winters,sums}));
}
async function main(store,airports,out,last){
  fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
  const codes=await Promise.all(Array.from({length:WORKERS},(_,i)=>new Promise(r=>fork(__filename,[store,airports,out,String(i),last||''],{execArgv:['--max-old-space-size=3500']}).on('exit',r))));
  if(codes.some(c=>c!==0))throw Error('A worker failed');
  const parts=Array.from({length:WORKERS},(_,i)=>{const f=path.join(out,`part-${i}.json`),x=JSON.parse(fs.readFileSync(f));fs.unlinkSync(f);return x});
  const rows=parts.flatMap(p=>p.rows).sort((a,b)=>a.id<b.id?-1:1),count={};
  for(const r of rows)count[r.status]=(count[r.status]||0)+1;
  fs.mkdirSync(path.join(out,'winters'));
  const put=(name,x)=>fs.writeFileSync(path.join(out,'winters',name+'.json.gz'),z.gzipSync(JSON.stringify(x)));
  for(const y of new Set(parts.flatMap(p=>Object.keys(p.winters))))put(y,{end:+y,airports:Object.assign({},...parts.map(p=>p.winters[y]))});
  put('all',{first:FIRST,airports:Object.assign({},...parts.map(p=>p.sums))});
  const built=new Date().toISOString();
  fs.writeFileSync(path.join(out,'index.json'),JSON.stringify({built,through:parts[0].last,v:built.replace(/\D/g,'').slice(0,12),airports:Object.fromEntries(rows.filter(r=>r.file).map(r=>[r.id,[r.name,r.state,r.status]]))}));
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({built,count,rows}));
  console.log('Snowfall for',rows.length,'airports, through',parts[0].last,JSON.stringify(count));
}
if(require.main===module){
  const [store,airports,out,x,last]=process.argv.slice(2);
  if(process.send)work(store,airports,out,+x,last);else main(store,airports,out,x).catch(e=>{console.error(e);process.exit(1)});
}
module.exports={status};
