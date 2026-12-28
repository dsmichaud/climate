// Run after the daily airport files are assembled. Only compact calendar
// records go to Pages. Raw ACIS responses stay in the Actions cache.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {reference,acisSeries,csvRows,summarize,selectedRows,selectSources,number}=require('./climate-check.js');
const {screen,blankRain}=require('./rain-screen.cjs'),temperatures=require('./temperature-screen.cjs');

// NOAA fills gaps with the highest and lowest hourly reading (flag H) of a UTC day, so a cold evening lands on the next
// date. Rochester's low for December 14, 2025 came as 24.1 with 14 at 10:51 PM. The airport's own summary replaces those.
function replaceSampled(ghcn,csv,iem){
  const lines=csv.trim().split(/\r?\n/).filter(l=>l&&l[0]!=='#'),head=lines[0].split(','),at=[[1,'tmax_origin'],[2,'tmin_origin']].map(([i,name])=>[i,head.indexOf(name)]);
  const own=new Map((iem||[]).map(r=>[r[0],r]));let n=0;
  ghcn.forEach((r,k)=>{const f=lines[k+1].split(',');for(const [i,j] of at)if(j>=0&&f[j]==='H'){r[i]=own.get(r[0])?.[i]??'';n++}});
  return n;
}

async function build(folder,cache,request=fetch){
  const stations=JSON.parse(fs.readFileSync(path.join(folder,'index.json'))).stations;
  fs.mkdirSync(cache,{recursive:true});
  const heads={},books=[],loaded=[];
  async function load(id){
    const dir=path.join(folder,id),ref=reference(id),meta=stations[id].meta;
    const until=new Intl.DateTimeFormat('sv-SE',{timeZone:meta.tz||'UTC'}).format(new Date());
    const rows={};let noaa='';
    const file24=path.join(dir,'extrema24.json');
    const direct=id==='KPSM'&&fs.existsSync(file24)?JSON.parse(fs.readFileSync(file24)):{};
    const book={id,version:1,area:ref.area,ghcn:meta.ghcn,until,sources:{},missing:[],cached:[]};
    for(const [code,name] of [['ghcn','ghcnd.csv'],['iem','daily.csv']]){
      const file=path.join(dir,name);
      try{
        if(code==='ghcn'&&ref.ghcn&&meta.ghcn!==ref.ghcn)throw Error('Station ID mismatch');
        if(!fs.existsSync(file)&&!fs.existsSync(file+'.gz'))continue;
        const csv=fs.existsSync(file)?fs.readFileSync(file,'utf8'):z.gunzipSync(fs.readFileSync(file+'.gz')).toString();
        rows[code]=csvRows(code,csv);
        if(code==='ghcn')noaa=csv;
        if(code==='iem')for(const row of rows.iem){
          const pair=direct[row[0]];
          if(pair){row[1]=pair[0];row[2]=pair[1]}
        }
        const data=rows[code]&&summarize(code,rows[code],until);
        if(data)book.sources[code]=data;
      }catch(e){console.warn(id,name,e.message);book.missing.push(code)}
    }
    if(rows.ghcn&&replaceSampled(rows.ghcn,noaa,rows.iem)){
      const data=summarize('ghcn',rows.ghcn,until);
      if(data)book.sources.ghcn=data;else delete book.sources.ghcn;
    }
    for(const sid of [id,ref.area].filter(Boolean)){
      const file=path.join(cache,sid+'.json.gz');
      const read=()=>JSON.parse(z.gunzipSync(fs.readFileSync(file)));
      try{
        const fresh=fs.existsSync(file)&&Date.now()-fs.statSync(file).mtimeMs<12*3600000;
        let x;
        if(fresh)x=read();
        else{
          const q=new URLSearchParams({sid,sdate:'por',edate:'por',elems:'maxt,mint,pcpn,snow',meta:'name,sids,ll'});
          const r=await request('https://data.rcc-acis.org/StnData?'+q,{signal:AbortSignal.timeout(18000)});
          if(!r.ok)throw Error('ACIS '+r.status);
          x=await r.json();
        }
        const source=acisSeries(id,sid,x,until);
        book.sources[source.code]=source;
        rows[source.code]=selectedRows(x.data,sid);
        if(!fresh)fs.writeFileSync(file,z.gzipSync(JSON.stringify(x)));
      }catch(e){
        try{
          const x=read(),source=acisSeries(id,sid,x,until);
          rows[source.code]=selectedRows(x.data,sid);
          book.sources[source.code]=source;book.cached.push(sid);
        }catch{book.missing.push(sid)}
        console.warn(id,sid,e.message);
      }
    }
    const chosen=selectSources(book.sources,'auto');
    loaded.push({id,meta,book,rows,dir,until,rain:chosen.p?.code,temp:{hi:chosen.hi?.code,lo:chosen.lo?.code}});
  }
  async function finish({id,meta,book,rows,dir}){
    try{
      const ranks=require('./history-ranks.js').pack(book,rows);
      fs.writeFileSync(path.join(dir,'rank-days.json.gz'),z.gzipSync(JSON.stringify(ranks)));
      books.push(ranks);
      const found=require('./unusual.js').news(ranks).slice(0,4);
      if(found.length)heads[id]=found;
    }catch(e){console.warn(id,'Daily rank history unavailable',e.message)}
    const data=z.gzipSync(JSON.stringify(book));
    fs.writeFileSync(path.join(dir,'records-v1.json.gz'),data);
    console.log(id,Object.keys(book.sources).join(' '),data.length);
    // The annual comparison uses unmodified IEM daily summaries.
    if(id==='KPSM'&&rows.iem){
      const file=path.join(dir,'daily.csv');
      rows.iem=csvRows('iem',fs.existsSync(file)?fs.readFileSync(file,'utf8'):z.gunzipSync(fs.readFileSync(file+'.gz')).toString());
    }
    try{await require('./cli-audit.cjs').build({book,rows,dir,cache,meta,request})}
    catch(e){console.warn('Annual audit unavailable for',id,e.message)}
  }
  const each=async(items,work)=>{
    const queue=[...items];
    await Promise.all(Array.from({length:3},async()=>{
      while(queue.length){
        const x=queue.shift();
        try{await work(x)}catch(e){console.warn('Record index unavailable for',x.id||x,e.message)}
      }
    }));
  };
  await each(Object.keys(stations),load);
  // Neighbors can only be compared once every station is loaded. The daily files are corrected too.
  try{
    const blanks=temperatures.screen(loaded,number);
    for(const [id,bad] of screen(loaded,number))blanks.set(id,{...blanks.get(id),precip_in:bad});
    for(const [id,columns] of blanks){
      const s=loaded.find(x=>x.id===id),data=summarize('iem',s.rows.iem,s.until);
      if(data)s.book.sources.iem=data;
      const file=path.join(s.dir,'daily.csv'),gz=!fs.existsSync(file),text=gz?z.gunzipSync(fs.readFileSync(file+'.gz')).toString():fs.readFileSync(file,'utf8');
      const fixed=Object.entries(columns).reduce((t,[column,bad])=>blankRain(t,bad,column),text);
      fs.writeFileSync(gz?file+'.gz':file,gz?z.gzipSync(fixed):fixed);
    }
  }catch(e){console.warn('Neighbor check unavailable:',e.message)}
  await each(loaded,finish);
  // The home page leads with these.
  fs.writeFileSync(path.join(folder,'headlines.json'),JSON.stringify({built:new Date().toISOString(),stations:heads}));
  console.log('Headlines for',Object.keys(heads).length,'stations');
  // The whole archive ranked, the digest of each finished week, and its feed.
  try{
    require('./city-names.js');
    const Digest=require('./digest.js'),name=id=>{const m=stations[id].meta;return {name:(globalThis.CityNames[id]||m.name||id)+(m.state?', '+m.state:'')}};
    const digest=Digest.build(Object.keys(stations).map(id=>books.find(b=>b.id===id)||{id}),name);
    if(digest){
      fs.writeFileSync(path.join(folder,'digest.json'),JSON.stringify(digest));
      fs.writeFileSync(path.join(folder,'digest.xml'),Digest.feed(digest,'https://dsmichaud.github.io/climate/'));
      console.log('Digest of',digest.weeks.length,'weeks');
    }
  }catch(e){console.warn('Digest unavailable:',e.message)}
}
if(require.main===module)build(process.argv[2],process.argv[3]).catch(e=>{console.error(e);process.exitCode=1});
module.exports=Object.assign(build,{replaceSampled});
