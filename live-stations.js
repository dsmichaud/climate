/* IEM airport reports. Bulk reads avoid one request per station on the map. */
(function(root){
  'use strict';
  const H=3600000, KT=1.150779448;
  const fields=['tmpf','dwpf','drct','sknt','gust','peak_wind_gust','peak_wind_time','p01i','vsby','skyc1','wxcodes'];
  const reportArchiveFields=[...fields,'mslp','metar','skyc2','skyc3','skyc4'];
  const cover={FEW:2,SCT:4,BKN:6,OVC:8,VV:9,CLR:0,SKC:0,NSC:0,NCD:0};
  const number=v=>/^[-+]?\d+(?:\.\d+)?$/.test(v||'')?Number(v):NaN;
  // Only fill missing values from a single unambiguous METAR temperature pair.
  function rawF(metar,field=0){
    const [main,remarks='']=String(metar||'').split(/\bRMK\b/);
    const precise=[...remarks.matchAll(/\bT([01]\d{3})([01]\d{3})?\b/g)];
    if(precise.length>1)return NaN;
    const part=precise[0]?.[field+1];
    if(part)return 32+(part[0]==='1'?-1:1)*Number(part.slice(1))*.18;
    const pairs=[...main.matchAll(/(?:^|\s)(M?\d{2}|\/\/)\/(M?\d{2}|\/\/)?(?=\s|$)/g)];
    if(pairs.length!==1)return NaN;
    const token=pairs[0][field+1];
    return !token||token==='//'?NaN:32+Number(token.replace('M','-'))*1.8;
  }
  function decode(text){
    const lines=text.trim().split(/\r?\n/).filter(x=>x&&x[0]!=='#');
    const names=lines.shift()?.split(',')||[];
    if(!names.includes('station')||!names.includes('valid')) throw new Error('Unexpected station response');
    return lines.flatMap(line=>{
      const r=Object.fromEntries(line.split(',').map((v,i)=>[names[i],v.trim()]));
      const at=Date.parse((r.valid||'').replace(' ','T')+'Z');
      if(!r.station||!Number.isFinite(at))return [];
      const peakTime=Date.parse((r.peak_wind_time||'').replace(' ','T')+'Z');
      const metar=r.metar&&r.metar!=='M'?r.metar:'';
      const windKt=number(r.sknt), direction=number(r.drct), variable=/\bVRB\d{2,3}(?:G\d{2,3})?(?:KT|MPS)\b/.test(metar);
      const skies=[r.skyc1,r.skyc2,r.skyc3,r.skyc4].filter(v=>Object.hasOwn(cover,v));
      const skyCode=skies.length?Math.max(...skies.map(x=>cover[x])):null;
      const slp=number(r.mslp);
      return [{sid:r.station,at,temp:Number.isFinite(number(r.tmpf))?number(r.tmpf):rawF(metar),dew:Number.isFinite(number(r.dwpf))?number(r.dwpf):rawF(metar,1),direction:variable?NaN:direction,wind:windKt*KT,windKt,variable,
        gust:number(r.gust)*KT,peak:number(r.peak_wind_gust)*KT,peakTime,precip:r.p01i==='T'?0:number(r.p01i),
        trace:r.p01i==='T',visibility:number(r.vsby),sky:skies.join(' '),skyCode,weather:r.wxcodes==='M'?'':r.wxcodes||'',
        slp:slp>=850&&slp<=1100?slp:NaN,metar,tendency:metar?root.StationWeather?.pressureTendency?.(metar):undefined}];
    });
  }
  const cache=new Map();
  async function reports(stations,getText,now=Date.now()){
    const ids=[...new Set(stations.map(x=>x.sid).filter(x=>/^[A-Z0-9]{2,6}$/.test(x||'')))].sort();
    const rows=new Map(),failed=new Set();
    for(let k=0;k<ids.length;k+=48){
      const chunk=ids.slice(k,k+48);
      const a=new Date(now-30*H),b=new Date(now+24*H);
      const q=new URLSearchParams({year1:a.getUTCFullYear(),month1:a.getUTCMonth()+1,day1:a.getUTCDate(),year2:b.getUTCFullYear(),
        month2:b.getUTCMonth()+1,day2:b.getUTCDate(),tz:'Etc/UTC',format:'onlycomma',missing:'M',trace:'T',direct:'no'});
      for(const id of chunk)q.append('station',id);
      for(const x of fields)q.append('data',x);
      q.append('report_type','3');q.append('report_type','4');
      const url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+q;
      const existing=cache.get(url);
      const promise=existing&&now-existing.at<120000?existing.promise:Promise.resolve().then(()=>getText(url,{timeout:13000,retries:0})).then(decode);
      if(!existing||existing.promise!==promise){if(cache.size>=50)cache.delete(cache.keys().next().value);cache.set(url,{promise,at:now});}
      try{
        const block=await promise;
        if(!block.length&&cache.get(url)?.promise===promise)cache.delete(url);
        for(const r of block)if(r.at<=now&&r.at>=now-30*H&&chunk.includes(r.sid)){
          if(!rows.has(r.sid))rows.set(r.sid,[]);
          rows.get(r.sid).push(r);
        }
      }catch{if(cache.get(url)?.promise===promise)cache.delete(url);chunk.forEach(x=>failed.add(x));}
    }
    for(const list of rows.values())list.sort((a,b)=>a.at-b.at);
    return {rows,failed};
  }
  const historyCache=new Map();
  async function history(stations,getText,{start,end,now=Date.now(),onProgress}={}){
    if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end||end-start>8*24*H)throw new Error('Choose a station playback window of eight days or less.');
    const groups=new Map(),rows=new Map(),failed=new Set();
    for(const s of stations){
      if(!s.id||!/^[A-Z0-9]{2,6}$/.test(s.sid||'')||!/^[A-Z0-9_]{2,14}$/.test(s.net||'')){if(s.id)failed.add(s.id);continue;}
      if(!groups.has(s.net))groups.set(s.net,[]);
      groups.get(s.net).push(s);
    }
    const chunks=[];
    for(const [net,stations] of groups){
      stations.sort((a,b)=>a.sid.localeCompare(b.sid));
      const batch=end-start>24*H?12:24;
      for(let i=0;i<stations.length;i+=batch)chunks.push([net,stations.slice(i,i+batch)]);
    }
    chunks.sort((a,b)=>Math.min(...a[1].map(s=>s.km??Infinity))-Math.min(...b[1].map(s=>s.km??Infinity)));
    const sts=new Date(Math.floor(start/60000)*60000).toISOString().replace(".000","");
    const ets=new Date(Math.floor(end/60000)*60000+60000).toISOString().replace(".000","");
    let i=0;
    await Promise.all(Array.from({length:Math.min(4,chunks.length)},async()=>{
      while(i<chunks.length){
        const [network,list]=chunks[i++];
        await loadChunk(network,list);
        onProgress?.({rows,failed});
      }
    }));
    async function loadChunk(network,list){
        const bySid=new Map(list.map(s=>[s.sid,s.id]));
        const q=new URLSearchParams({network,sts,ets,tz:'Etc/UTC',format:'onlycomma',missing:'M',trace:'T',direct:'no'});
        for(const sid of bySid.keys())q.append('station',sid);
        for(const x of reportArchiveFields)q.append('data',x);
        q.append('report_type','3');q.append('report_type','4');
        const url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+q;
        let c=historyCache.get(url);
        if(!c||now-c.at>120000){
          if(historyCache.size>=60)historyCache.delete(historyCache.keys().next().value);
          c={at:now,promise:Promise.resolve().then(()=>getText(url,{timeout:14000,retries:0})).then(decode)};
          historyCache.set(url,c);
        }
        try{
          const block=await c.promise;
          if(!block.length&&historyCache.get(url)===c)historyCache.delete(url);
          for(const r of block){
            const id=bySid.get(r.sid);
            if(!id||r.at<start||r.at>end)continue;
            if(!rows.has(id))rows.set(id,[]);
            rows.get(id).push(r);
          }
        }catch(error){
          if(historyCache.get(url)===c)historyCache.delete(url);
          if(list.length>6&&!error?.network&&!/HTTP 429/.test(error?.message||'')){const m=Math.ceil(list.length/2);await loadChunk(network,list.slice(0,m));await loadChunk(network,list.slice(m));}
          else for(const s of list)failed.add(s.id);
        }
        for(const s of list)rows.get(s.id)?.sort((a,b)=>a.at-b.at);
    }
    for(const list of rows.values())list.sort((a,b)=>a.at-b.at);
    return {rows,failed};
  }
  function atFrame(rows,at,age=90*60000){
    for(let i=(rows?.length||0)-1;i>=0;i--){
      const row=rows[i];
      if(row.at>at)continue;
      if(row.at<at-age)break;
      if([row.temp,row.dew,row.wind,row.visibility,row.slp,row.skyCode].some(Number.isFinite)||row.weather)return row;
    }
    return null;
  }
  const frameInterval=5*60000, radarFloor=(t)=>Math.floor(t/frameInterval)*frameInterval;
  function radarUrl(t){
    if(!Number.isFinite(t))return null;
    const frame=new Date(radarFloor(t)), time=frame.toISOString();
    if(time<'1995-01-01')return null;
    const product=time<'2010-11-13T16:25'?'N0R':'N0Q';
    return 'https://iem.weather.im/cache/tile.py/1.0.0/ridge::USCOMP-'+product+'-'+time.replace(/[-:T]/g,'').slice(0,12)+'/{z}/{x}/{y}.png';
  }
  function decodeCurrent(text){
    const lines=text.trim().split(/\r?\n/);
    const names=lines.shift()?.split(',')||[];
    if(!names.includes('station')||!names.includes('valid_gmt'))throw new Error('Unexpected current station response');
    return lines.flatMap(line=>{
      const r=Object.fromEntries(line.split(',').map((v,i)=>[names[i],v.trim()]));
      const at=Date.parse((r.valid_gmt||'').replace(' ','T')+'Z');
      if(!r.station||!Number.isFinite(at))return [];
      const metar=r.metar||'', [main,remarks='']=metar.split(/\bRMK\b/);
      const wind=main.match(/\b(VRB|\d{3})(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)\b/);
      const factor=wind?.[4]==='MPS'?1.94384449:1;
      const windKt=wind?Number(wind[2])*factor:NaN;
      const gust=wind?.[3]?Number(wind[3])*factor*KT:NaN;
      const variable=wind?.[1]==='VRB', dir=wind&&!variable?Number(wind[1]):NaN;
      // Some IEM current CSV missing readings are rendered as zero; confirm temperature
      // and dew point exist in the raw METAR when one is available.
      const pair=main.match(/(?:^|\s)(M?\d{2}|\/\/)\/(M?\d{2}|\/\/)?(?=\s|$)/);
      const precise=remarks.match(/\bT([01])(\d{3})(?:([01])(\d{3}))?\b/);
      const convert=(sign,x)=>Number(x)/10*(sign==='1'?-1:1)*1.8+32;
      const temp=precise?convert(precise[1],precise[2]):!metar||pair?.[1]&&pair[1]!=='//'?(Number.isFinite(number(r.tmpf))?number(r.tmpf):rawF(metar)):NaN;
      const dew=precise?.[3]?convert(precise[3],precise[4]):!metar||pair?.[2]&&pair[2]!=='//'?(Number.isFinite(number(r.dwpf))?number(r.dwpf):rawF(metar,1)):NaN;
      const slpGroup=remarks.match(/\bSLP(\d{3})\b/), slpN=slpGroup?Number(slpGroup[1]):NaN;
      const slp=(slpN<500?1000:900)+slpN/10;
      const ceiling=[...main.matchAll(/(?:^|\s)(FEW|SCT|BKN|OVC|VV)(?:\d{3}|\/\/\/)(?:TCU|CB)?(?=\s|$)/g)];
      const skyCode=ceiling.length?Math.max(...ceiling.map(x=>cover[x[1]])):/\b(?:CLR|SKC|NSC|NCD)\b/.test(main)?0:null;
      const sky=ceiling.map(x=>x[0].trim()).join(' ')||main.match(/\b(?:CLR|SKC|NSC|NCD)\b/)?.[0]||'';
      const weather=main.trim().split(/\s+/).filter(x=>/^(?:[-+]|VC)?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS){1,3}$|^(?:VC)?(?:TS|SH)$/.test(x)).join(' ');
      const visibility=metar&&!/(?:^|\s)(?:[MP]?\d+(?:\/\d+)?SM|\d{4})(?=\s|$)/.test(main)?NaN:number(r.vsby);
      return [{sid:r.station,at,temp,dew,direction:dir,wind:windKt*KT,windKt,variable,gust,visibility,
        sky,skyCode,weather,slp,metar,tendency:metar?root.StationWeather?.pressureTendency?.(metar):undefined}];
    });
  }
  const latestCache=new Map();
  async function currents(stations,getText,now=Date.now()){
    const networks=new Map(), rows=new Map(), failed=new Set();
    for(const s of stations){
      if(s.wmo){
        try{const r=await root.WmoHistory.live(s.id,now);if(r.length)rows.set(s.id,r.slice(-1));else failed.add(s.id)}catch{failed.add(s.id)}
        continue;
      }
      if(!s.net||!/^[A-Z0-9_]{2,14}$/.test(s.net)){failed.add(s.id);continue;}
      if(!networks.has(s.net))networks.set(s.net,[]);
      networks.get(s.net).push(s);
    }
    const tasks=[...networks];
    for(let i=0;i<tasks.length;i+=4)await Promise.all(tasks.slice(i,i+4).map(async ([net,list])=>{
      let c=latestCache.get(net);
      if(!c||now-c.at>120000){
        if(latestCache.size>=60)latestCache.delete(latestCache.keys().next().value);
        const q=new URLSearchParams({network:net,format:'csv'});
        c={at:now,promise:Promise.resolve().then(()=>getText('https://mesonet.agron.iastate.edu/ASOS/current.phtml?'+q,{timeout:10000,retries:0})).then(decodeCurrent)};
        latestCache.set(net,c);
      }
      try{
        const reports=await c.promise;
        if(!reports.length)throw new Error('No current airport reports returned');
        const network=new Map(reports.map(r=>[r.sid,r]));
        for(const s of list)if(network.has(s.sid))rows.set(s.id,[network.get(s.sid)]);
      }catch{if(latestCache.get(net)===c)latestCache.delete(net);list.forEach(s=>failed.add(s.id));}
    }));
    return {rows,failed};
  }
  function latest(rows,now=Date.now(),age=rows?.[0]?.synop?7*H:3*H){ // SYNOP stations report every 3 or 6 hours
    return (rows||[]).filter(r=>r.at<=now&&r.at>=now-age&&([r.temp,r.dew,r.wind,r.visibility,r.slp,r.skyCode].some(Number.isFinite)||r.weather)).at(-1)||null;
  }
  /** One list from several sources, oldest first. A later list wins where both have a value, and gaps are filled from the report text. */
  function merge(...lists){
    const by=new Map(),has=v=>v!=null&&v!==''&&!(typeof v==='number'&&!Number.isFinite(v));
    for(const list of lists)for(const r of list){
      const row={...r,temp:r.temp??r.value,dew:r.dew??r.td,direction:r.direction??r.dir,raw:r.raw||r.metar};
      by.set(r.at,{...by.get(r.at),...Object.fromEntries(Object.entries(row).filter(([,v])=>has(v)))});
    }
    return [...by.values()].sort((a,b)=>a.at-b.at).map(r=>{
      const said=root.StationWeather?.rawWind(r.raw,r.at)||{},pick=(k,j=k)=>Number.isFinite(r[k])?r[k]:said[j]??NaN;
      const dated=Number.isFinite(r.peak)&&Number.isFinite(r.peakTime);
      return {...r,wind:pick('wind'),gust:pick('gust'),direction:said.variable?NaN:pick('direction','dir'),
        peak:dated?r.peak:said.peak??NaN,peakTime:dated?r.peakTime:said.peakTime??NaN};
    });
  }
  /** A report's rain and melted snow since the gauge last started over, in inches. NaN when the report cannot say. */
  function gauge(r){
    if(r.noGauge)return {amount:NaN,trace:false}; // canada.js: a gauge row carries the hour
    const raw=String(r.raw||r.metar||''),none={amount:NaN,trace:false},given=Number.isFinite(r.precip)&&r.precip>=0?{amount:r.precip,trace:!!r.trace}:none;
    if(!/\b\d{6}Z\b/.test(raw))return given;
    const [main,remarks='']=raw.split(/\bRMK\b/),group=remarks.match(/(?:^|\s)P(\d{4})(?=\s|$)/);
    if(group)return {amount:+group[1]/100,trace:+group[1]===0};
    if(/\bPNO\b|(?:^|\s)P\/{4}/.test(remarks))return none;
    // IEM writes 0.00 where a report has no amount. With no gauge behind the report (AO2) and rain or snow falling, that is not a zero.
    if(!/\bAO2A?\b/.test(remarks)&&given.amount===0&&/(?:^|\s)[-+]?(?:SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP)+(?=\s|$)/.test(main))return none;
    return given;
  }
  /** Precipitation by hour of the day. The amount grows through the hour and starts over after the routine report near its end,
      so an hour counts its largest amount once, and a special report just after the routine one belongs to the next hour. */
  function hourlyPrecip(rows,midnight){
    const list=rows.map(r=>({r,...gauge(r),raw:String(r.raw||r.metar||''),minute:new Date(r.at).getUTCMinutes(),clock:Math.floor((r.at-midnight)/H)}));
    const late=list.filter(x=>x.minute>=45&&(x.raw||Number.isFinite(x.amount))),own=late.filter(x=>/\bAO2A?\b/.test(x.raw)),count=new Map();
    for(const x of own.length?own:late)count.set(x.minute,(count.get(x.minute)||0)+1);
    const usual=[...count].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0];
    if(usual==null)return [];
    const closing=new Map(); // the full report of the hour carries sea-level pressure
    for(const x of late)if(/\bSLP(?:\d{3}|NO)\b/.test(x.raw))closing.set(x.clock,x.minute);
    const hours=new Map(),ended=new Map();
    for(const x of list){
      const after=x.minute>(closing.get(x.clock)??usual);
      if(!after&&x.minute>=45)ended.set(x.clock,x.amount);
      const again=after&&x.amount>0&&x.amount===ended.get(x.clock); // the routine report sent a second time
      const hour=x.clock+(after&&!again?1:0);
      let h=hours.get(hour);if(!h)hours.set(hour,h={hour,amount:NaN,trace:false,whole:false,lost:false,at:NaN});
      if(!Number.isFinite(x.amount)){if(x.raw)h.lost=true;continue;}
      if(hour===x.clock&&x.minute>=45){h.whole=true;h.lost=false;}
      h.trace||=x.trace;
      if(!(h.amount>x.amount)){h.amount=x.amount;h.at=x.r.at;}
    }
    return [...hours.values()].sort((a,b)=>a.hour-b.hour);
  }
  function daily(rows,midnight,now=Date.now()){
    const inDay=(rows||[]).filter(r=>r.at>=midnight&&r.at<=now),temps=inDay.map(r=>r.temp).filter(Number.isFinite);
    const gusts=inDay.flatMap(r=>[r.gust,...(r.peakTime>=midnight&&r.peakTime<=r.at?[r.peak]:[])]).filter(Number.isFinite);
    const elapsed=Math.floor((now-midnight)/H),hours=hourlyPrecip(inDay,midnight),known=hours.filter(h=>Number.isFinite(h.amount));
    const covered=hours.filter(h=>h.whole&&h.hour<elapsed).length;
    return {hi:temps.length?Math.max(...temps):NaN,lo:temps.length?Math.min(...temps):NaN,
      gust:gusts.length?Math.max(...gusts):NaN,precip:known.length?known.reduce((n,h)=>n+h.amount,0):NaN,trace:known.some(h=>h.trace),hours:known,
      precipComplete:midnight%H===0&&elapsed>0&&covered===elapsed&&!hours.some(h=>h.lost&&h.hour<elapsed),covered,elapsed,at:inDay.filter(r=>!r.gauge).at(-1)?.at};
  }
  root.StationLive={rawF,decode,decodeCurrent,reports,history,currents,latest,merge,daily,atFrame,radarFloor,radarUrl,frameInterval};
})(globalThis);
