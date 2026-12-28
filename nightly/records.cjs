// Official daily records from NOAA's regional climate centers (ACIS), kept in the build cache and never published.
// A station's whole history is downloaded once. After that each night asks only for the last RECENT days, many
// stations to a request, and the whole history is read again about once a month to pick up older corrections.
// See README.md in this folder.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const HOST='https://data.rcc-acis.org/',ELEMENTS=['maxt','mint','pcpn','snow','snwd'],META=['name','state','ll','elev','sids','uid'];
const FORMAT=1;          // raise when the stored shape or ELEMENTS changes, so every history is downloaded again
const RECENT=60;         // days asked for each night
const BATCH=100;         // stations in one request
const HOUR=3600000,DAY=24*HOUR;
const iso=t=>new Date(t).toISOString().slice(0,10),shift=(date,n)=>iso(Date.parse(date)+n*DAY),between=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
const has=(meta,sid)=>(meta?.sids||[]).some(s=>s.split(' ')[0]===sid);
const known=columns=>columns.reduce((n,c)=>n+c.reduce((m,v)=>m+(v!=='M'),0),0);
const text=v=>{v=String(v??'M').trim()||'M';if(v.includes(','))throw Error('Unexpected value '+v);return v};
// Histories downloaded on the same night come due over two weeks.
const due=sid=>28+[...sid].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,0)%14;

// A reading as a number. Trace is 0. Null when missing, or when part of a total over several days (A and S).
const reading=v=>v==='T'?0:/^-?\d+(\.\d+)?$/.test(v)?+v:null;

class Records{
  constructor(dir,{request=fetch,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms)),log=console.warn}={}){
    Object.assign(this,{dir,request,now,wait,log});
    fs.mkdirSync(dir,{recursive:true});
  }
  file(sid){
    if(!/^[A-Za-z0-9]{3,11}$/.test(sid))throw Error('Not a station ID: '+sid);
    return path.join(this.dir,sid+'.json.gz');
  }
  stored(sid){
    const file=this.file(sid);
    if(!fs.existsSync(file))return null;
    try{
      const s=JSON.parse(z.gunzipSync(fs.readFileSync(file)));
      return s.format===FORMAT?{...s,columns:s.columns.map(c=>c.split(','))}:null;
    }catch(e){this.log(sid,'Stored daily records unreadable:',e.message);return null}
  }
  save(s){
    const file=this.file(s.sid),tmp=file+'.tmp';
    fs.writeFileSync(tmp,z.gzipSync(JSON.stringify({...s,columns:s.columns.map(c=>c.join(','))})));
    fs.renameSync(tmp,file);
  }
  // {sid,name,state,ll,elev,sids,start,through,updated,rows} or null. Rows are [date,high,low,precipitation,snowfall,
  // snow depth], one for every day, as the text NOAA gives: M missing, T trace.
  read(sid){
    const s=this.stored(sid);
    if(!s)return null;
    const {columns,meta,start,updated}=s,t=Date.parse(start);
    return {sid,...meta,start,through:shift(start,columns[0].length-1),updated,rows:columns[0].map((_,i)=>[iso(t+i*DAY),...columns.map(c=>c[i])])};
  }
  async ask(call,body){
    for(let attempt=0;;attempt++){
      try{
        const r=await this.request(HOST+call,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({elems:ELEMENTS,meta:META,...body}),signal:AbortSignal.timeout(60000)});
        if(!r.ok)throw Error('ACIS '+r.status);
        const x=await r.json();
        if(x.error)throw Object.assign(Error(x.error),{final:true});
        return x;
      }catch(e){
        if(e.final||attempt>=2)throw e;
        await this.wait(3000*2**attempt);
      }
    }
  }
  async whole(sid,old,end){
    const x=await this.ask('StnData',{sid,sdate:'por',edate:end});
    if(!x.data?.length||!has(x.meta,sid))throw Error('No matching history');
    x.data.forEach((r,i)=>{if(r[0]!==shift(x.data[0][0],i))throw Error('Days out of order at '+r[0])});
    const columns=ELEMENTS.map((_,i)=>x.data.map(r=>text(r[i+1]))),stamp=new Date(this.now()).toISOString();
    // A reply cut short must not replace a good copy. One that stays short for three months is taken as a correction.
    if(old&&known(columns)<.9*known(old.columns)&&this.now()-Date.parse(old.full)<90*DAY)throw Error('Much shorter than the stored history');
    this.save({format:FORMAT,sid,meta:x.meta,start:x.data[0][0],updated:stamp,full:stamp,columns});
  }
  async recent(group,end){
    const from=group.map(s=>s.from).sort()[0],sids=group.map(s=>s.sid),done=[],n=between(from,end)+1;
    const x=await this.ask('MultiStnData',{sids,sdate:from,edate:end});
    for(const {sid} of group)try{
      const got=(x.data||[]).find(s=>has(s.meta,sid));       // stations with nothing to give are left out of the reply
      if(!got)throw Error('Not in the reply');
      if(got.data.length!==n)throw Error('Expected '+n+' days, got '+got.data.length);
      const s=this.stored(sid),at=between(s.start,from);
      if(got.meta.uid!==s.meta.uid){this.moved.add(sid);throw Error('Station identity changed')}
      if(at<0)throw Error('History starts inside the recent days');
      const fresh=ELEMENTS.map((_,i)=>got.data.map(r=>text(r[i])));
      if(!known(fresh)&&known(s.columns.map(c=>c.slice(at))))throw Error('Reply has no readings');
      s.columns=s.columns.map((c,i)=>{const kept=c.slice(0,at);while(kept.length<at)kept.push('M');return kept.concat(fresh[i])});
      this.save({...s,meta:got.meta,updated:new Date(this.now()).toISOString()});
      done.push(sid);
    }catch(e){this.log(sid,'Recent daily records:',e.message)}
    return done;
  }
  // Bring stations up to date. Never throws for a source that is down: the last good copy stays. Returns the station
  // IDs in three lists: fresh, stale (an older copy is still there) and missing (nothing stored).
  async update(wanted){
    const sids=[...new Set(wanted)],end=iso(this.now()-DAY),fresh=new Set(),full=[],quick=[];
    this.moved=new Set();
    for(const sid of sids){
      const s=this.stored(sid);
      if(s&&this.now()-Date.parse(s.updated)<12*HOUR){fresh.add(sid);continue}
      const from=s&&[shift(s.start,s.columns[0].length-RECENT),shift(end,1-RECENT)].sort()[0];
      const can=s&&from>=s.start&&between(from,end)<=300;
      if(!can||this.now()-Date.parse(s.full)>=due(sid)*DAY)full.push(sid);
      if(can)quick.push({sid,from});
    }
    const each=async(items,work)=>{const queue=[...items];await Promise.all([1,2,3].map(async()=>{while(queue.length)await work(queue.shift())}))};
    const wholes=async list=>{
      let failures=0;
      await each(list,async sid=>{
        if(failures>=10)return;                               // the source is down, so do not wait on every station
        try{await this.whole(sid,this.stored(sid),end);fresh.add(sid)}
        catch(e){if(!e.final)failures++;this.log(sid,'Daily records:',e.message)}
      });
      if(failures>=10)this.log('Daily records: stopped after 10 failed downloads');
    };
    const catchUp=async list=>{
      const groups=[];
      list.sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0);
      for(let i=0;i<list.length;i+=BATCH)groups.push(list.slice(i,i+BATCH));
      await each(groups,async g=>{
        try{for(const sid of await this.recent(g,end))fresh.add(sid)}
        catch(e){this.log('Recent daily records for',g.length,'stations:',e.message)}
      });
    };
    await wholes(full);
    // Includes stations whose monthly download just failed. One that ACIS now ties to another site is read again whole.
    await catchUp(quick.filter(s=>!fresh.has(s.sid)));
    await wholes([...this.moved]);
    const stale=[],missing=[];
    for(const sid of sids)if(!fresh.has(sid))(this.stored(sid)?stale:missing).push(sid);
    console.log(`Daily records: ${fresh.size} up to date (${full.length} whole histories asked for), ${stale.length} on an older copy, ${missing.length} missing`);
    return {fresh:[...fresh],stale,missing};
  }
}
module.exports={Records,reading,ELEMENTS};
