// Run after the daily airport files are assembled. Only compact calendar
// records go to Pages. Raw ACIS responses stay in the Actions cache.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {reference,acisSeries,csvSeries}=require('./climate-check.js');

async function build(folder,cache,request=fetch){
  const stations=JSON.parse(fs.readFileSync(path.join(folder,'index.json'))).stations;
  fs.mkdirSync(cache,{recursive:true});
  async function station(id){
    const dir=path.join(folder,id),ref=reference(id),meta=stations[id].meta;
    const until=new Intl.DateTimeFormat('sv-SE',{timeZone:meta.tz||'UTC'}).format(new Date());
    const book={id,version:1,area:ref.area,ghcn:meta.ghcn,until,sources:{},missing:[],cached:[]};
    for(const [code,name] of [['ghcn','ghcnd.csv'],['iem','daily.csv']]){
      const file=path.join(dir,name);
      try{
        if(code==='ghcn'&&ref.ghcn&&meta.ghcn!==ref.ghcn)throw Error('Station ID mismatch');
        if(!fs.existsSync(file)&&!fs.existsSync(file+'.gz'))continue;
        const csv=fs.existsSync(file)?fs.readFileSync(file,'utf8'):z.gunzipSync(fs.readFileSync(file+'.gz')).toString();
        const data=csvSeries(code,csv,until);
        if(data)book.sources[code]=data;
      }catch(e){console.warn(id,name,e.message);book.missing.push(code)}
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
        if(!fresh)fs.writeFileSync(file,z.gzipSync(JSON.stringify(x)));
      }catch(e){
        try{
          const source=acisSeries(id,sid,read(),until);
          book.sources[source.code]=source;book.cached.push(sid);
        }catch{book.missing.push(sid)}
        console.warn(id,sid,e.message);
      }
    }
    const data=z.gzipSync(JSON.stringify(book));
    fs.writeFileSync(path.join(dir,'records-v1.json.gz'),data);
    console.log(id,Object.keys(book.sources).join(' '),data.length);
  }
  const queue=Object.keys(stations);
  await Promise.all(Array.from({length:3},async()=>{
    while(queue.length){
      const id=queue.shift();
      try{await station(id)}catch(e){console.warn('Record index unavailable for',id,e.message)}
    }
  }));
}
if(require.main===module)build(process.argv[2],process.argv[3]).catch(e=>{console.error(e);process.exitCode=1});
module.exports=build;
