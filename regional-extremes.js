/* Regional extremes from actual IEM airport reports, not daily summaries or warnings. */
(function(root){
  'use strict';
  const H=3600000, MAX=160;
  const metrics=[
    ['Warmest','temp',1],['Coldest','temp',-1],['Highest dew point','dew',1],['Lowest dew point','dew',-1],
    ['Highest sea-level pressure','slp',1],['Lowest sea-level pressure','slp',-1],
    ['Strongest sustained wind','wind',1],['Strongest gust','gust',1],['Lowest visibility','visibility',-1],
  ];
  const valid={
    temp:v=>v>=-130&&v<=140,dew:v=>v>=-135&&v<=100,slp:v=>v>=850&&v<=1100,
    wind:v=>v>=0&&v<=250,gust:v=>v>0&&v<=275,visibility:v=>v>=0&&v<=150,
  };
  function getWx(r){
    const main=String(r.metar||'').split(/\bRMK\b/)[0];
    return (String(r.weather||'')+' '+main).toUpperCase().split(/\s+/).filter(x=>/^(?:(?:[+-]|VC)?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS){1,3}|VCTS|TS)$/.test(x));
  }
  function phenomena(r){
    const w=getWx(r), has=(re)=>w.some(x=>re.test(x)), a=[];
    if(has(/^\+FC$/))a.push(['Tornado or waterspout reported','+FC']);
    else if(has(/^(?:VC)?FC$/))a.push(['Funnel cloud reported',w.find(x=>/FC$/.test(x))]);
    if(has(/^(?:[+-]|VC)?(?:TS|SH)?(?:RA|SN|PL|GR|GS)*GR(?:RA|SN|PL|GR|GS)*$/))a.push(['Hail reported','GR']);
    if(has(/^(?:[+-]|VC)?(?:TS|SH)?(?:RA|SN|PL|GR|GS)*GS(?:RA|SN|PL|GR|GS)*$/))a.push(['Small hail or snow pellets','GS']);
    if(has(/^(?:[+-])?FZ(?:RA|DZ)$/))a.push(['Freezing rain or drizzle',w.find(x=>/FZ(?:RA|DZ)$/.test(x))]);
    if(Number.isFinite(r.visibility)&&r.visibility<=.25&&r.visibility>=0&&Math.max(r.wind||0,r.gust||0)>=35
      &&has(/^(?:[+-])?(?:BL|SH|TS)?(?:RA|SN|PL)*SN(?:RA|SN|PL)*$/))
      a.push(['Blizzard-like observation','Snow, wind ≥35 mph and vis ≤¼ mi']);
    if(has(/^(?:[+-]|VC)?DS$/))a.push(['Duststorm reported',w.find(x=>/DS$/.test(x))]);
    if(has(/^(?:[+-]|VC)?SS$/))a.push(['Sandstorm reported',w.find(x=>/SS$/.test(x))]);
    if(has(/^(?:[+-])?VA$/))a.push(['Volcanic ash reported','VA']);
    return a;
  }
  const clocks=new Map();
  function localTime(at,tz){
    const zone=tz||'UTC';
    try{
      if(!clocks.has(zone))clocks.set(zone,new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:zone}));
      return clocks.get(zone).format(at);
    }catch{return new Date(at).toISOString().slice(0,16).replace('T',' ')+' UTC'}
  }
  function rank(stations,raw,{now=Date.now(),hours=3,latest=true,limit=3,extras=[]}={}){
    const start=now-hours*H;
    const leaders=[...metrics,...extras].map(([label,key,high,check])=>({label,key,high,n:0,top:[],check:check||valid[key]}));
    const wx=new Map(); let reporting=0,count=0;
    for(const s of stations){
      const all=(raw.get(s.id)||[]).filter(r=>Number.isFinite(r.at)&&r.at>=start&&r.at<=now&&(leaders.some(l=>Number.isFinite(r[l.key])&&l.check(r[l.key]))||getWx(r).length)).sort((a,b)=>b.at-a.at);
      const list=latest?all.slice(0,1):all;
      if(!list.length)continue;
      reporting++;count+=list.length;
      for(const l of leaders){
        let chosen=null;
        for(const r of list){const v=r[l.key];if(!Number.isFinite(v)||!l.check(v))continue;
          if(!chosen||l.high*(v-chosen.value)>1e-7)chosen={value:v,at:r.at,s,r};
        }
        if(chosen){l.n++;l.top.push(chosen);}
      }
      for(const r of list)for(const [label,code] of phenomena(r)){
        if(!wx.has(label))wx.set(label,new Map());
        if(!wx.get(label).has(s.id))wx.get(label).set(s.id,{s,at:r.at,code});
      }
    }
    for(const l of leaders){
      l.top.sort((a,b)=>l.high*(b.value-a.value)||b.at-a.at||a.s.id.localeCompare(b.s.id));
      const best=l.top[0];l.tied=best?l.top.filter(x=>Math.abs(x.value-best.value)<=1e-7).length:0;l.top=l.top.slice(0,limit);
    }
    return {leaders,wx:[...wx].map(([label,stations])=>({label,stations:[...stations.values()].sort((a,b)=>b.at-a.at)})),reporting,count};
  }
  const cache=(root.ObservationSnapshots||(typeof module!=='undefined'&&require('./observation-snapshots.js'))).create('regional');
  function snapshot(candidates,selected,rows,failed,{now,win,latest,previous}){
    const r=rank(selected,rows,{now,hours:win,latest});
    if(failed.size&&previous&&r.reporting<previous.reporting)throw new Error('Partial refresh');
    return {...r,asOf:now,selected:selected.length,failed:failed.size,excluded:candidates.length-selected.length};
  }
  function html(){
    return '<div class="ctl"><label class="tsel">Radius <select data-ext-radius><option value="50">50 mi</option><option value="100" selected>100 mi</option><option value="250">250 mi</option><option value="500">500 mi</option></select></label>'
      +'<div class="ext-switch" role="group" aria-label="Observation window"><button class="tbtn on" type="button" data-ext-window="3" aria-pressed="true">Current</button><button class="tbtn" type="button" data-ext-window="24" aria-pressed="false">Past 24 hours</button></div>'
      +'<label><input type="checkbox" checked data-ext-mwn> Include Mount Washington</label><button class="tbtn" type="button" data-ext-refresh>Refresh</button></div><p class="pnote" data-ext-status role="status"></p><div data-ext-data></div>';
  }
  function mount(el,{center,stationsNear,live,getText,fmt,link,esc,table}){
    if(!el)return;
    const status=el.querySelector('[data-ext-status]'),out=el.querySelector('[data-ext-data]'), radius=el.querySelector('[data-ext-radius]');
    const buttons=[...el.querySelectorAll('[data-ext-window]')];let hours=3,job=0;
    const clock=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',...(center.tz?{timeZone:center.tz}:{})});
    const a=(s)=>'<a href="'+esc(link(s.id))+'">'+esc(s.id)+'</a> <small>'+esc(s.name||'')+'</small>';
    const rendered=(x)=>typeof fmt[x.key]==='function'?fmt[x.key]:String;
    function display(r,latest){
      const coverage=esc(r.reporting+' of '+r.selected+' airports returned reports'+(r.failed?' · '+r.failed+' airports in failed requests':'')
        +(r.excluded?' · '+r.excluded+' farther airports not queried (nearest '+MAX+' shown)':'')+' · as of '+clock.format(r.asOf));
      const method=latest?'Latest METAR per airport, no more than 3 hours old as of the time shown.':'Routine and special METARs in a rolling 24-hour window; one best reading per airport for each measure.';
      out.innerHTML='<p class="pnote"><strong>'+coverage+'</strong><br>'+method+'</p>'
        +table(['Measure','Value','Airport','Local report time','Airports with value'],r.leaders.map(l=>{
          const x=l.top[0];return [l.label,x?esc(rendered(l)(x.value)):'–',x?a(x.s)+(l.tied>1?' <small>('+l.tied+' tied)</small>':''):'–',x?esc(localTime(x.at,x.s.tz)):'–',String(l.n)];
        }))
        +'<h2>Notable weather reported</h2>'
        +(r.wx.length?table(['Reported condition','Airports and newest report'],r.wx.map(w=>[esc(w.label),w.stations.slice(0,5).map(x=>a(x.s)+' <small>'+esc(localTime(x.at,x.s.tz))+' · '+esc(x.code)+'</small>').join('<br>')+(w.stations.length>5?'<br><small>+'+(w.stations.length-5)+' more reporting airports</small>':'')])):'<p class="pnote">No matching weather codes in the reports received.</p>')
        +'<p class="pnote">Source: <a target="_blank" rel="noopener" href="https://mesonet.agron.iastate.edu/ASOS/">Iowa Environmental Mesonet</a>. Pressure is measured sea-level pressure, not altimeter setting. Gusts use the reported gust; times are each reporting station’s local time, with UTC fallback. A single blizzard-like observation does not establish a blizzard or a warning. Missing reports do not rule out hazardous conditions.</p>';
    }
    async function show(force=false){
      const seq=++job,latest=hours===3,win=hours,miles=+radius.value,now=Date.now();
      const include=el.querySelector('[data-ext-mwn]').checked;
      const key=[include,center.id,Number(center.lat).toFixed(3),Number(center.lon).toFixed(3),miles,win].join('|');
      const active=()=>el.isConnected&&seq===job;
      const previous=cache.get(key);
      if(previous)display(previous,latest);else out.innerHTML='';
      status.setAttribute('aria-busy','true');
      status.textContent=previous?'Checking for new reports. Showing saved results.':latest?'Loading latest airport reports…':'Loading the last 24 hours of airport reports…';
      try{
        const seen=new Set(), cutoff=new Date(now).getUTCFullYear();
        const candidates=stationsNear(miles).filter(s=>{
          if(!include&&s?.id==="KMWN")return false;
          if(!s?.id||!s.sid||!s.net||seen.has(s.id)||(s.y1&&s.y1<cutoff)||(s.y0&&s.y0>cutoff))return false;
          seen.add(s.id);return true;
        });
        const selected=latest?candidates:candidates.slice(0,MAX);
        if(!selected.length){if(active())status.textContent=previous?'Airport catalog unavailable. Showing saved results.':'No cataloged airports available for this radius. Try Refresh or a larger radius.';return;}
        const value=await cache.load(key,async()=>{
          const {rows,failed}=await (latest?live.currents(selected,getText,now):live.history(selected,getText,{start:now-win*H,end:now,now,onProgress:({rows})=>{
            if(active()&&!previous&&rows.size)status.textContent='Loading the last 24 hours… '+rows.size+' airports received so far.';
          }}));
          return snapshot(candidates,selected,rows,failed,{now,win,latest,previous});
        },{force});
        if(active()){status.textContent='';display(value,latest);}
      }catch{
        if(active()){
          const retained=cache.get(key);
          if(retained)display(retained,latest);
          status.textContent=retained?'Refresh incomplete or unavailable. Showing saved results.':'Airport reports are temporarily unavailable. Try Refresh or a smaller radius.';
        }
      }finally{if(active())status.removeAttribute('aria-busy');}
    }
    buttons.forEach(b=>b.addEventListener('click',()=>{
      hours=+b.dataset.extWindow;
      buttons.forEach(x=>{const on=x===b;x.setAttribute('aria-pressed',String(on));x.classList.toggle('on',on);});
      show();
    }));
    el.querySelector('[data-ext-mwn]').addEventListener('change',()=>show());
    radius.addEventListener('change',()=>show()); el.querySelector('[data-ext-refresh]').addEventListener('click',()=>show(true));
    show();
  }
  const api={localTime,rank,mount,html,phenomena,MAX,snapshot};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RegionalExtremes=api;
})(globalThis);
