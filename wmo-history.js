/* Station pages for WMO stations that send SYNOP reports but are not in IEM's airport archive.
   Hourly history: NOAA's Integrated Surface Database (ISD), which ends in August 2025, then GHCNh where
   it has the station, then the SYNOP feed: our saved copy since
   December 2026 where GHCNh has nothing, and the past day. Reports are rewritten in the layout of an IEM
   download, so the pages, quality rules and records treat them like any other station's. */
(function(root){
  'use strict';
  const H=3600000, KT=1.150779448;
  const ISD='https://www.ncei.noaa.gov/access/services/data/v1?dataset=global-hourly&format=csv&dataTypes=';
  const GHCNH='https://www.ncei.noaa.gov/oa/global-historical-climatology-network/hourly/access/by-year/';
  const isCode=id=>/^\d{5}$/.test(String(id||''));

  /* ---------- station list ---------- */
  let list=null,pending=null;
  function entry(code,[full,country,lat,lon,elevM,tz,ghcn,y0,isdEnd,hourly]){
    return {sid:code,id:code,name:full,full,region:country,country,lat,lon,elevM:elevM??NaN,tz,ghcn,y0,y1:0,isdEnd,hourly,net:'WMO',wmo:true,
      continent:root.WorldAirports?.continents?.[country]};
  }
  function use(data){list=new Map(Object.entries(data).map(([k,v])=>[k,entry(k,v)]));return list}
  /** The list is large, so it is fetched only when a page needs a WMO station. */
  function ready(){
    if(list)return Promise.resolve(list);
    return pending||(pending=fetch('./wmo/stations.json?v=1').then(r=>{if(!r.ok)throw Error('The list of WMO stations could not be loaded.');return r.json()}).then(use).finally(()=>{pending=null}));
  }
  const get=id=>list?.get(String(id||''))||null, all=()=>list?[...list.values()]:[], loaded=()=>!!list;

  /* ---------- reports from each source, in common units ---------- */
  const WX={4:'FU',5:'HZ',6:'DU',7:'DU',8:'PO',9:'DS',10:'BR',11:'MIFG',12:'MIFG',17:'TS',18:'SQ',19:'FC',
    30:'DS',31:'DS',32:'DS',33:'+DS',34:'+DS',35:'+DS',36:'DRSN',37:'DRSN',38:'BLSN',39:'BLSN',40:'VCFG',48:'FZFG',49:'FZFG',
    50:'-DZ',51:'-DZ',52:'DZ',53:'DZ',54:'+DZ',55:'+DZ',56:'-FZDZ',57:'FZDZ',58:'-RADZ',59:'RADZ',
    60:'-RA',61:'-RA',62:'RA',63:'RA',64:'+RA',65:'+RA',66:'-FZRA',67:'FZRA',68:'-RASN',69:'RASN',
    70:'-SN',71:'-SN',72:'SN',73:'SN',74:'+SN',75:'+SN',76:'IC',77:'SG',79:'PL',80:'-SHRA',81:'SHRA',82:'+SHRA',83:'-SHRASN',84:'SHRASN',
    85:'-SHSN',86:'SHSN',87:'-SHGS',88:'SHGS',89:'-SHGR',90:'SHGR',91:'-RA',92:'RA',93:'-SN',94:'SN',95:'TSRA',96:'TSGR',97:'+TSRA',98:'TS',99:'+TSGR'};
  /** WMO present weather (code table 4677) as METAR letters. Codes 20 to 29 describe the past hour. */
  const weather=ww=>ww>=41&&ww<=47?'FG':WX[ww]||'';
  const okta=n=>n===0?'CLR':n<=2?'FEW':n<=4?'SCT':n<=7?'BKN':n===8?'OVC':n===9?'VV':'';
  const good=q=>q==null||q===''||/^[01459]$/.test(q); // 2, 3, 6 and 7 are suspect or wrong; letters are failed GHCNh checks
  /** Altimeter setting (inHg) from station pressure (hPa) and elevation (m). SYNOP reports leave it out. */
  const altimeter=(p,m)=>p==null||!Number.isFinite(m)?NaN:(p-.3)*(1+8.422881e-5*m/(p-.3)**.190284)**(1/.190284)/33.8639;
  const F=c=>c==null?NaN:c*1.8+32, kt=ms=>ms==null?NaN:ms*1.943844;
  function csvLine(line){
    const out=[];let i=0;
    while(i<=line.length){
      if(line[i]==='"'){let j=i+1,s='';for(;;){const k=line.indexOf('"',j);if(k<0){s+=line.slice(j);j=line.length;break}s+=line.slice(j,k);if(line[k+1]==='"'){s+='"';j=k+2}else{j=k+1;break}}out.push(s);i=j+1}
      else{let j=line.indexOf(',',i);if(j<0)j=line.length;out.push(line.slice(i,j));i=j+1}
    }
    return out;
  }
  function decodeIsd(text,elevM){
    const lines=text.split(/\r?\n/).filter(Boolean);if(lines.length<2)return [];
    const head=csvLine(lines[0]),ix=Object.fromEntries(head.map((k,i)=>[k,i]));
    if(ix.DATE==null)throw Error('NOAA returned an unexpected answer for the hourly reports.');
    const part=(f,k)=>(f[ix[k]]||'').split(',');
    const tenth=(f,k,miss)=>{const [v,q]=part(f,k);return !v||Math.abs(+v)===miss||!good(q)?null:+v/10};
    return lines.slice(1).flatMap(line=>{
      const f=csvLine(line),type=(f[ix.REPORT_TYPE]||'').trim(),at=Date.parse(f[ix.DATE]+'Z');
      if(!Number.isFinite(at)||/^SO[DM]/.test(type))return [];
      const w=part(f,'WND'),vis=part(f,'VIS'),rain=part(f,'AA1'),cloud=part(f,'GF1'),ww=part(f,'MW1'),gust=part(f,'OC1'),level=part(f,'MA1'),deep=part(f,'AJ1');
      const speed=w[3]&&w[3]!=='9999'&&good(w[4])?+w[3]/10:null;
      return [{at,first:type==='FM-12'?0:1,temp:F(tenth(f,'TMP',9999)),dew:F(tenth(f,'DEW',9999)),slp:tenth(f,'SLP',99999)??NaN,alt:altimeter(level[2]&&level[2]!=='99999'&&good(level[3])?+level[2]/10:null,elevM),
        dir:speed&&w[0]&&w[0]!=='999'&&good(w[1])?+w[0]:NaN,kt:kt(speed),gust:gust[0]&&gust[0]!=='9999'&&good(gust[1])?kt(+gust[0]/10):NaN,
        vis:vis[0]&&vis[0]!=='999999'&&good(vis[1])?+vis[0]/1609.344:NaN,
        rain:+rain[0]===1&&rain[1]&&rain[1]!=='9999'&&good(rain[3])?+rain[1]/254:NaN,
        sky:cloud[0]&&cloud[0]!=='99'&&good(cloud[2])?okta(+cloud[0]):'',wx:ww[0]&&good(ww[1])?weather(+ww[0]):'',
        depth:deep[0]&&deep[0]!=='9999'&&good(deep[2])?+deep[0]/2.54:NaN,
        raw:(f[ix.REM]||'').replace(/^SYN\d{3}/,'').trim()}];
    });
  }
  const COLUMNS=['DATE','temperature','temperature_Quality_Code','temperature_Report_Type','dew_point_temperature','dew_point_temperature_Quality_Code',
    'station_level_pressure','station_level_pressure_Quality_Code','sea_level_pressure','sea_level_pressure_Quality_Code','wind_direction','wind_direction_Quality_Code','wind_speed','wind_speed_Quality_Code','wind_gust','wind_gust_Quality_Code',
    'visibility','visibility_Quality_Code','snow_depth','snow_depth_Quality_Code','snow_depth_Source_Code','precipitation','precipitation_Quality_Code','pres_wx_MW1','sky_condition','REM'];
  function decodeGhcnh(rows,elevM){
    return rows.flatMap(r=>{
      const at=r.DATE instanceof Date?+r.DATE:Date.parse(String(r.DATE).slice(0,19)+'Z');
      if(!Number.isFinite(at))return [];
      const v=k=>r[k]==null||r[k]===''||!Number.isFinite(+r[k])||!good(r[k+'_Quality_Code'])?null:+r[k];
      const dir=v('wind_direction'),speed=v('wind_speed'),ww=/:(\d\d)$/.exec(r.pres_wx_MW1||'')?.[1],n=/^0?(\d)(?:;|$)/.exec(r.sky_condition||'')?.[1];
      return [{at,first:/FM-?12/.test(r.temperature_Report_Type||'')?0:1,temp:F(v('temperature')),dew:F(v('dew_point_temperature')),slp:v('sea_level_pressure')??NaN,alt:altimeter(v('station_level_pressure'),elevM),
        dir:speed&&dir!=null&&dir<=360?dir:NaN,kt:kt(speed),gust:kt(v('wind_gust')),vis:v('visibility')==null?NaN:v('visibility')/1.609344,
        rain:v('precipitation')==null?NaN:v('precipitation')/25.4,sky:n==null?'':okta(+n),
        // Source 395 writes 0 on every report of the year, snow or not (Koszalin 2010 against 11 cm in the ISD).
        depth:v('snow_depth')==null||String(r.snow_depth_Source_Code)==='395'?NaN:v('snow_depth')/25.4,wx:ww==null?'':weather(+ww),raw:String(r.REM||'').replace(/^SYN\d{3}/,'').trim()}];
    });
  }
  const decodeFeed=obs=>(obs||[]).map(([sec,t,td,p,w,cm])=>({at:sec*1000,first:0,temp:t??NaN,dew:td??NaN,slp:p??NaN,alt:NaN,dir:NaN,kt:w==null?NaN:w/KT,gust:NaN,vis:NaN,rain:NaN,depth:Number.isFinite(cm)?cm/2.54:NaN,sky:'',wx:'',raw:''}));
  /** Snow on the ground by local day, in inches: {'2023-01-21': 24.4}. The middle one of a day's reports, because single
      reports go wrong (Paganella in the Alps sends 321 in all day, and Sapporo sent 4, 26, 0 and 25 in on 2023-01-21). Days without a depth are left out, never zero. */
  function depths(rows,tz,offsetMs){
    const local=localTime(tz,offsetMs),days={};
    for(const r of rows)if(r.depth>=0&&r.depth<200)(days[local(r.at).slice(0,10)]??=[]).push(r.depth);
    return Object.fromEntries(Object.entries(days).map(([d,a])=>[d,Math.round(a.sort((x,y)=>x-y)[a.length>>1]*10)/10]));
  }

  /* ---------- the IEM layout ---------- */
  const HEAD='station,valid,tmpf,dwpf,drct,sknt,gust,skyc1,skyc2,skyc3,skyc4,skyl1,skyl2,skyl3,skyl4,p01i,wxcodes,mslp,vsby,alti';
  function localTime(tz,offsetMs){
    const seen=new Map();
    return at=>{ // clocks change on a quarter hour, so one lookup serves each
      const k=Math.floor(at/900000);let o=seen.get(k);
      if(o===undefined)seen.set(k,o=offsetMs(tz,k*900000));
      return new Date(at+o).toISOString().slice(0,16).replace('T',' ');
    };
  }
  function toCsv(code,rows,tz,offsetMs,raw=false){
    const local=localTime(tz,offsetMs),n=(v,d)=>Number.isFinite(v)?v.toFixed(d):'M';
    return [HEAD+(raw?',metar':'')].concat(rows.slice().sort((a,b)=>a.at-b.at||a.first-b.first).map(r=>
      [code,local(r.at),n(r.temp,2),n(r.dew,2),n(r.dir,0),n(r.kt,1),n(r.gust,1),r.sky||'M','M','M','M','M','M','M','M',n(r.rain,2),r.wx||'M',n(r.slp,1),n(r.vis,2),n(r.alt,2)]
        .concat(raw?[r.raw.replace(/,/g,' ')||'M']:[]).join(','))).join('\n');
  }

  /* ---------- requests ---------- */
  const day=t=>new Date(t).toISOString().slice(0,10);
  async function isd(st,from,to,{getText,signal,raw}={}){
    const url=ISD+'TMP,DEW,SLP,WND,VIS,AA1,MW1,GF1,OC1,MA1,AJ1'+(raw?',REM':'')+'&stations='+st.id+'099999&startDate='+day(from)+'&endDate='+day(to);
    return decodeIsd(await getText(url,{signal,timeout:150000,retries:2}),st.elevM);
  }
  const files=new Map();
  let reader;
  function ghcnh(st,year){
    if(!st.hourly)return Promise.resolve([]);
    const key=st.hourly+'|'+year,saved=files.get(key);
    if(saved&&Date.now()-saved.at<H)return saved.rows;
    const rows=(async()=>{
      const r=await fetch(GHCNH+year+'/parquet/GHCNh_'+st.hourly+'_'+year+'.parquet',{signal:AbortSignal.timeout(60000)});
      if(r.status===404)return [];
      if(!r.ok)throw Error('NOAA’s hourly file for '+year+' could not be loaded (HTTP '+r.status+').');
      const file=await r.arrayBuffer();
      reader=reader||import('./wmo/parquet.js');
      const {parquetReadObjects}=await reader.catch(e=>{reader=null;throw e});
      return decodeGhcnh(await parquetReadObjects({file,columns:COLUMNS}),st.elevM);
    })();
    if(files.size>=6)files.delete(files.keys().next().value);
    files.set(key,{at:Date.now(),rows});rows.catch(()=>files.delete(key));
    return rows;
  }
  /** The feed's reports kept since December 2026 for stations without a current GHCNh file. One file a month for each WMO block. */
  const SAVED='https://raw.githubusercontent.com/dsmichaud/climate-data/synop-saved-v1/', SAVED_FROM=Date.UTC(2026,11,1);
  const months=new Map();
  function savedMonth(month,block){
    const key=month+'/'+block,kept=months.get(key);
    if(kept&&Date.now()-kept.at<H)return kept.data;
    const data=(async()=>{
      const r=await fetch(SAVED+key+'.json.gz',{signal:AbortSignal.timeout(30000),cache:'no-cache'});
      if(r.status===404)return {};
      if(!r.ok)throw Error('The saved reports for '+month+' could not be loaded (HTTP '+r.status+').');
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    })();
    if(months.size>=48)months.delete(months.keys().next().value);
    months.set(key,{at:Date.now(),data});data.catch(()=>months.delete(key));
    return data;
  }
  function savedMonths(from,to){
    const out=[],end=Math.min(to,Date.now());
    for(let d=new Date(Math.max(from,SAVED_FROM));+d<=end;d=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)))out.push(d.toISOString().slice(0,7));
    return out;
  }
  async function saved(code,from,to){
    const got=await Promise.all(savedMonths(from,to).map(m=>savedMonth(m,code.slice(0,2))));
    return decodeFeed(got.flatMap(d=>d[code]||[]));
  }
  let feed=null;
  async function recent(code){
    if(!feed||Date.now()-feed.at>180000){const data=root.NationalExtremes.snapshot();feed={at:Date.now(),data};data.catch(()=>{feed=null})}
    return decodeFeed((await feed.data).stations[code]?.[1]);
  }
  /** Every report between two moments. Each later source starts where the one before it ends. missed: a source that failed. */
  async function reports(st,from,to,opts={}){
    let rows=[],missed=null;
    const first=new Date(from).getUTCFullYear(),last=Math.min(new Date(to).getUTCFullYear(),new Date().getUTCFullYear());
    if(st.isdEnd&&first<=st.isdEnd)rows=await isd(st,from,to,opts);
    const add=more=>{const end=rows.reduce((a,r)=>Math.max(a,r.at),-Infinity);rows=rows.concat(more.filter(r=>r.at>end&&r.at>=from&&r.at<=to))};
    for(let y=Math.max(first,st.isdEnd||first);st.hourly&&y<=last;y++){
      try{add(await ghcnh(st,y))}catch(e){missed=e}
    }
    if(!st.hourly){try{add(await saved(st.id,from,to))}catch(e){missed=e}}
    opts.signal?.throwIfAborted();
    if(to>=Date.now()-36*H){try{add(await recent(st.id))}catch(e){missed=missed||e}}
    return {rows,missed};
  }
  /** Reports in the form live-stations.js uses. */
  async function live(code,now=Date.now()){
    return (await recent(code)).filter(r=>r.at<=now).map(r=>({sid:code,synop:true,at:r.at,temp:r.temp,dew:r.dew,direction:NaN,wind:r.kt*KT,windKt:r.kt,variable:false,gust:NaN,peak:NaN,peakTime:NaN,
      precip:NaN,trace:false,visibility:NaN,sky:'',skyCode:null,weather:'',slp:r.slp,metar:''}));
  }
  /** Whether a year of days can have a high and low: a daily record, or a report in every quarter of the day. */
  function enough(g){
    let n=0;
    for(const r of g.officialDaily?.values()||[])if(Number.isFinite(r.tmax)&&+r.date.slice(0,4)>=g.y0&&++n>=365)return true;
    n=0;
    for(let d=0;d<g.nDays;d++){
      let parts=0,k=0;
      for(let h=0;h<24;h++)if(Number.isFinite(g.T[d*24+h])){parts|=1<<Math.floor(h/6);k++}
      if(parts===15&&k>=4&&++n>=365)return true;
    }
    return false;
  }
  /** The latest month or more without reports since NOAA's hourly files stopped in August 2025, once reports resume. */
  function gap(g){
    const has=d=>{for(let h=d*24;h<d*24+24;h++)if(g.routinePresent[h])return true;return false};
    const first=Math.max(1,Date.UTC(2025,7,1)/864e5-g.t0);
    let next=-1; // the first day with reports after the days being looked at
    for(let d=g.nDays-1;d>=first-1;d--)if(has(d)){if(next>=0&&next-d>30)return {from:d+1,to:next-1};next=d}
    return null;
  }
  const api={isCode,ready,use,get,all,loaded,weather,decodeIsd,decodeGhcnh,decodeFeed,depths,toCsv,altimeter,reports,live,gap,enough,savedMonths};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WmoHistory=api;
})(globalThis);
