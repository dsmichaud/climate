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
  const countryNames=new Intl.DisplayNames(['en'],{type:'region'});
  function countryName(code){
    if(!/^[A-Z]{2}$/.test(code||''))return '';
    return ({US:'USA',GB:'UK',AE:'UAE'})[code]||countryNames.of(code);
  }
  // Compare individual readings, never erase an entire report or edit the archive.
  const rules={
    // field: [max deviation, consensus tolerance, search km, bracketing spike]
    slp:[24,9,330,18], temp:[32,14,180,30], dew:[38,16,180,34],
    wind:[62,22,110,65], gust:[80,28,110,85], visibility:[35,10,85,40],
    precip:[4,1,85,5], heat:[36,16,160,36], chill:[42,20,160,42]
  };
  const keys=Object.keys(rules),finite=Number.isFinite;
  function nearest(list,at){
    let a=0,b=list.length;
    while(a<b){const m=(a+b)>>1;if(list[m].at<at)a=m+1;else b=m}
    return !a||list[a]&&list[a].at-at<at-list[a-1].at?list[a]:list[a-1];
  }
  // Stations known to send a false pressure (quality.js). The page loads that file later, so look when asked.
  const falsePressure=id=>!!(root.Quality||(typeof module!=='undefined'&&require('./quality.js')))?.falsePressure(id);
  // With only(s), every station still serves as a neighbor but just those are returned.
  function screen(stations,raw,start=-Infinity,end=Infinity,only=null){
    const rows=new Map(),cells=new Map(),rad=Math.PI/180;
    let flagged=0;
    const ordered=new Map();
    for(const s of stations){
      const list=(raw.get(s.id)||[]).filter(r=>r.at>=start&&r.at<=end).sort((a,b)=>a.at-b.at);
      if(!list.length)continue;
      ordered.set(s.id,list);
      if(!finite(s.lat)||!finite(s.lon))continue;
      const y=Math.floor(s.lat);
      if(!cells.has(y))cells.set(y,[]);
      cells.get(y).push(s);
    }
    for(const s of stations){
      const list=ordered.get(s.id);
      if(!list||only&&!only(s))continue;
      const peers=[];
      if(finite(s.lat)&&finite(s.lon))for(let y=Math.floor(s.lat)-3;y<=Math.floor(s.lat)+3;y++){
        for(const p of cells.get(y)||[]){
          if(p.id===s.id)continue;
          const dl=Math.abs(p.lon-s.lon);
          const km=111.2*Math.hypot(p.lat-s.lat,Math.min(dl,360-dl)*Math.cos((p.lat+s.lat)*rad/2));
          if(km>=1&&km<=330)peers.push({km,p,list:ordered.get(p.id)});
        }
      }
      peers.sort((a,b)=>a.km-b.km);
      rows.set(s.id,list.map((r,i)=>{
        const left=list[i-1],right=list[i+1],near=[];
        for(const q of peers){
          const obs=nearest(q.list,r.at),age=Math.abs(obs.at-r.at);
          if(age>90*60000)continue;
          near.push({obs,id:q.p.id,km:q.km,age,dz:finite(s.elevM)&&finite(q.p.elevM)?Math.abs(s.elevM-q.p.elevM):0});
          if(near.length===16)break;
        }
        let out=r;
        function hide(k){
          if(!finite(out[k]))return;
          if(out===r)out={...r};
          out[k]=NaN;flagged++;
        }
        const storm=/TS|SH|RA|SN|SQ|FC|GR|FG|BR|DU|FU|SA|HZ/.test(getWx(r).join(' '));
        for(const k of keys){
          const v=out[k];if(!finite(v))continue;
          const [gap,spread,radius,spike]=rules[k],pressure=k==='slp';
          const local=['wind','gust','visibility','precip'].includes(k);
          if(local&&storm)continue;
          const jump=left&&right&&right.at-left.at<=3*H&&Math.abs(left[k]-right[k])<=spread&&
            Math.abs(v-left[k])>spike&&Math.abs(v-right[k])>spike;
          if(pressure&&jump){hide(k);continue}
          if(k==='visibility'&&v<=20&&!jump)continue;
          if(k==='precip'&&v<4)continue;
          const vs=[];
          for(const q of near){
            if(q.km>radius)break;
            if(pressure&&falsePressure(q.id))continue;
            if(!pressure&&(q.dz>600||q.age>45*60000))continue;
            let n=q.obs[k];
            if((k==='heat'||k==='chill')&&!finite(n))n=q.obs.temp;
            if(k==='gust'&&!finite(n))n=q.obs.wind;
            if(!finite(n)||valid[k]&&!valid[k](n))continue;
            vs.push(n);
            if(vs.length===8)break;
          }
          if(vs.length<2)continue;
          vs.sort((a,b)=>a-b);
          const med=vs[vs.length>>1],diff=Math.abs(v-med);
          const min=vs.length===2?2:Math.max(3,Math.ceil(vs.length*.7));
          if(vs.filter(n=>Math.abs(n-med)<=spread).length<min)continue;
          if(vs.length===2&&diff<gap*1.5)continue;
          if(local&&v<med&&!jump)continue;
          if(diff>gap||jump&&diff>spread*1.5)hide(k);
        }
        if(falsePressure(s.id))hide('slp');
        if(out.temp!==r.temp&&finite(r.temp)){hide('heat');hide('chill')}
        if(out.dew!==r.dew&&finite(r.dew))hide('heat');
        if(out.wind!==r.wind&&finite(r.wind))hide('chill');
        return out;
      }));
    }
    return {rows,flagged};
  }
  function rank(stations,raw,{now=Date.now(),hours=3,latest=true,limit=3,extras=[],qc=false,only=null}={}){
    const start=now-hours*H;
    const filtered=qc?screen(stations,raw,start,now,only):{rows:raw,flagged:0};
    if(only)stations=stations.filter(only);
    raw=filtered.rows;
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
    return {flagged:filtered.flagged,leaders,wx:[...wx].map(([label,stations])=>({label,stations:[...stations.values()].sort((a,b)=>b.at-a.at)})),reporting,count};
  }
  // Miami, FL · Toronto, ON, Canada · Nairobi, Kenya. Foreign region codes mean little to readers.
  function place(s,home=''){
    const coded=s.country==='US'||s.country==='CA';
    return [s.name,coded&&s.region!==s.country?s.region:'',s.country===home?'':countryName(s.country)].filter(Boolean).join(', ');
  }
  /* One leaderboard: a table on wide screens, a card per row on phones (see .lb in index.html).
     Each row is [label, value, station, time, more...]. The roles keep it a table for screen readers in both. */
  function board(cols,rows,kind=''){
    const cls=['lb-k','lb-v','lb-p','lb-t','lb-n'];
    return '<div class="lb-wrap"><table class="dt lb '+kind+'" role="table"><thead role="rowgroup"><tr role="row">'+cols.map((c,i)=>'<th role="columnheader" scope="col" class="'+cls[i]+'">'+c+'</th>').join('')+'</tr></thead><tbody role="rowgroup">'
      +rows.map(r=>'<tr role="row">'+r.map((x,i)=>i?'<td role="cell" class="'+cls[i]+'">'+x+'</td>':'<th role="rowheader" scope="row" class="lb-k">'+x+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  // Reported conditions, each with its newest stations.
  function conditions(wx,limit,line){
    return board(['Reported condition','Airports, newest first'],wx.map(w=>[w.label,w.stations.slice(0,limit).map(x=>'<span class="lb-line">'+line(x)+'</span>').join('')
      +(w.stations.length>limit?'<small>'+w.stations.length.toLocaleString()+' airports in all</small>':'')]),'lb-wx');
  }
  // Measures that nobody reported take one line rather than an empty row each.
  function missing(leaders){
    const none=leaders.filter(l=>!l.top.length).map(l=>l.label.toLowerCase());
    return none.length?'<p class="pnote">Nothing to rank for '+(none.length>1?none.slice(0,-1).join(', ')+' or '+none.at(-1):none[0])+'.</p>':'';
  }
  const cache=(root.ObservationSnapshots||(typeof module!=='undefined'&&require('./observation-snapshots.js'))).create('regional');
  function snapshot(candidates,selected,rows,failed,{now,win,latest,previous,qc}){
    const r=rank(selected,rows,{now,hours:win,latest,qc});
    if(failed.size&&previous&&r.reporting<previous.reporting)throw new Error('Partial refresh');
    return {...r,asOf:now,selected:selected.length,failed:failed.size,excluded:candidates.length-selected.length};
  }
  function html(){
    return '<div class="ctl lb-ctl"><label class="tsel lb-one">Radius <select data-ext-radius><option value="50">50 mi</option><option value="100" selected>100 mi</option><option value="250">250 mi</option><option value="500">500 mi</option></select></label>'
      +'<div class="ext-switch" role="group" aria-label="Observation window"><button class="tbtn on" type="button" data-ext-window="3" aria-pressed="true">Current</button><button class="tbtn" type="button" data-ext-window="24" aria-pressed="false">Past 24 hours</button></div>'
      +'<button class="tbtn" type="button" data-ext-refresh>Refresh</button><div class="lb-opt"><label><input type="checkbox" checked data-ext-mwn> Mount Washington</label><label><input type="checkbox" checked data-ext-qc> Hide outliers</label></div></div><p class="pnote" data-ext-status role="status"></p><div data-ext-data></div>';
  }
  function mount(el,{center,stationsNear,live,getText,fmt,link,esc}){
    if(!el)return;
    const status=el.querySelector('[data-ext-status]'),out=el.querySelector('[data-ext-data]'), radius=el.querySelector('[data-ext-radius]');
    const buttons=[...el.querySelectorAll('[data-ext-window]')];let hours=3,job=0;
    const clock=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',...(center.tz?{timeZone:center.tz}:{})});
    const a=(s)=>'<a href="'+esc(link(s.id))+'">'+esc(place(s,center.country||'US')||s.id)+'</a> <small>'+esc(s.id)+'</small>';
    const rendered=(x)=>typeof fmt[x.key]==='function'?fmt[x.key]:String;
    function display(r,latest){
      const coverage=esc(r.reporting+' of '+r.selected+' airports reporting · updated '+clock.format(r.asOf)+(r.failed?' · requests failed for '+r.failed+' airports':'')
        +(r.excluded?' · nearest '+MAX+' airports only, '+r.excluded+' farther ones left out':''));
      const method=latest?'Latest METAR per airport, no more than 3 hours old as of the time shown.':'Routine and special METARs in a rolling 24-hour window; one best reading per airport for each measure.';
      out.innerHTML='<p class="pnote">'+coverage+'</p>'
        +board(['Measure','Reading','Airport','Local report time','Airports with a reading'],r.leaders.filter(l=>l.top.length).map(l=>{
          const x=l.top[0];return [l.label,esc(rendered(l)(x.value)),a(x.s)+(l.tied>1?' <small>+'+(l.tied-1)+' tied</small>':''),esc(localTime(x.at,x.s.tz)),'<span'+(l.n>=r.reporting*.9?' class="lb-all"':'')+'>'+l.n+'<span class="lb-u">'+(l.n===1?' airport reports':' airports report')+' this</span></span>'];
        }))+missing(r.leaders)
        +'<h2>Notable weather</h2>'
        +(r.wx.length?conditions(r.wx,5,x=>a(x.s)+' <small>'+esc(localTime(x.at,x.s.tz))+' · '+esc(x.code)+'</small>'):'<p class="pnote">No matching weather codes in the reports received.</p>')
        +'<details class="method"><summary>Coverage and methods</summary><div>'+method+' '+(r.flagged||0)+' suspect readings hidden. Source: <a target="_blank" rel="noopener" href="https://mesonet.agron.iastate.edu/ASOS/">Iowa Environmental Mesonet</a>. Outlier checks compare nearby observations for each measure, including derived temperatures. Local extremes may be genuine. Toggle to inspect all plausible readings. Pressure is reported sea-level pressure, not altimeter setting. Gusts use the reported gust; times are each reporting station’s local time, with UTC fallback. A single blizzard-like observation does not establish a blizzard or a warning. Missing reports do not rule out hazardous conditions.</div></details>';
    }
    async function show(force=false){
      const seq=++job,latest=hours===3,win=hours,miles=+radius.value,now=Date.now();
      const include=el.querySelector('[data-ext-mwn]').checked;
      const qc=el.querySelector("[data-ext-qc]").checked;
      const key=["qc4",qc,include,center.id,Number(center.lat).toFixed(3),Number(center.lon).toFixed(3),miles,win].join('|');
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
          return snapshot(candidates,selected,rows,failed,{now,win,latest,previous,qc});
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
    el.querySelector('[data-ext-qc]').addEventListener('change',()=>show());
    radius.addEventListener('change',()=>show()); el.querySelector('[data-ext-refresh]').addEventListener('click',()=>show(true));
    show();
  }
  const api={screen,place,board,conditions,missing,countryName,localTime,rank,mount,html,phenomena,MAX,snapshot};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RegionalExtremes=api;
})(globalThis);
