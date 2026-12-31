/* Station Climate: on-demand historical replay of NWS products and station observations. */
const EventReplay = (() => {
  'use strict';
  const DAY=864e5, M='https://mesonet.agron.iastate.edu', J='https://iem.weather.im', cache=new Map();
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const iso=t=>new Date(t).toISOString(), ymd=t=>iso(t).slice(0,10), mins=t=>iso(t).slice(0,16)+'Z';
  const day=n=>ymd(n*DAY);
  const stamp=t=>Date.parse(t);
  const url=(base,params)=>base+'?'+new URLSearchParams(params);
  const link=(href,label)=>'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
  const orig=id=>{const legacy=/-(SFD[A-Z0-9]{3})(?:-[A-Z]{3})?$/.exec(id);return legacy?url(M+'/wx/afos/p.php',{pil:legacy[1],e:id.slice(0,12)}):url(M+'/p.php',{pid:id});};
  const idOk=x=>/^[0-9]{12}-[A-Z0-9]{4}-[A-Z0-9]{6}-[A-Z0-9]{3,6}(?:-[A-Z0-9]{3})?$/.test(x||'');
  const local=(t,tz,short=false)=>Number.isFinite(t)?new Intl.DateTimeFormat('en-US',{timeZone:tz,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',...(short?{}:{timeZoneName:'short'})}).format(t):'Not available';
  const nval=x=>x!=null&&x!==''&&x!=='M'&&Number.isFinite(+x)?+x:null;
  const endpoint=(path,params)=>url((/^\/json\//.test(path)?J:M)+path,params);

  function read(u,json=false) {
    const key=(json?'J':'T')+u, old=cache.get(key);
    if(old&&Date.now()-old.at<15*60e3) return old.p;
    const p=Data.getText(u,{timeout:18000,retries:1}).then(s=>json?JSON.parse(s):s).catch(e=>{if(cache.get(key)?.p===p)cache.delete(key);throw e;});
    if(cache.size>=220)cache.delete(cache.keys().next().value);
    cache.set(key,{at:Date.now(),p});return p;
  }
  function nearHeaderDate(dd,hh,mm,lo,hi) {
    const d=new Date(lo), picks=[];
    for(let k=-1;k<=2;k++){
      const t=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+k,dd,hh,mm);
      if(new Date(t).getUTCDate()===dd&&t>=lo&&t<hi)picks.push(t);
    }
    return picks[0];
  }
  function parseText(raw,pil,lo,hi) {
    const s=raw.replace(/\r/g,'');
    if(s.trim()==='ERROR: Could not Find: '+pil)return [];
    if(/^\s*<(?:!DOCTYPE|html)/i.test(s))throw Error('Unexpected archive response');
    const rx=new RegExp('^([A-Z]{4}\\d{2})[ \\t]+([A-Z0-9]{4})[ \\t]+(\\d{2})(\\d{2})(\\d{2})(?:[ \\t]+([A-Z]{3}))?[ \\t]*'+(pil.startsWith('SFD')?'$':'\\n'+pil+'[ \\t]*$'),'gm');
    const headers=[...s.matchAll(rx)];
    if(!headers.length&&s.replace(/[\x00-\x1f]/g,'').trim())throw Error('Archive text could not be read');
    return headers.flatMap((h,i)=>{
      const at=nearHeaderDate(+h[3],+h[4],+h[5],lo,hi);
      if(!Number.isFinite(at))return [];
      const id=iso(at).replace(/[-:T]/g,'').slice(0,12)+'-'+h[2]+'-'+h[1]+'-'+pil+(h[6]?'-'+h[6]:'');
      const rawText=s.slice(h.index,headers[i+1]?.index??s.length).split(/[\x01\x03]/)[0].trim();
      return [{at,id,text:rawText,pil}];
    }).sort((a,b)=>a.at-b.at);
  }
  function ugcs(s) {
    const found=new Set(), rx=/^([A-Z]{2}[CZ]\d{3}[-\d>A-Z]*-(?:\n[\dA-Z>\-]+-)*)(?:\s|$)/gm;
    for(const m of s.matchAll(rx)){
      let prefix='';
      for(let part of m[1].replace(/\n/g,'').split('-')){
        const p=/^([A-Z]{2}[CZ])(.+)$/.exec(part);if(p){prefix=p[1];part=p[2];}
        const r=/^(\d{3})(?:>(\d{3}))?$/.exec(part);
        if(!r||!prefix)continue;
        const a=+r[1], b=r[2]?+r[2]:a;
        for(let n=a;n<=Math.min(b,a+150);n++)found.add(prefix+String(n).padStart(3,'0'));
      }
    }
    return found;
  }
  const prodTime=c=>/^\d{6}T\d{4}Z$/.test(c)&&c!=='000000T0000Z'?Date.UTC(2000+ +c.slice(0,2),+c.slice(2,4)-1,+c.slice(4,6),+c.slice(7,9),+c.slice(9,11)):NaN;
  const actions={NEW:'Issued',CON:'Continued',EXT:'Extended',EXA:'Area extended',EXB:'Area and time extended',UPG:'Upgraded',CAN:'Canceled',EXP:'Expired',COR:'Corrected',ROU:'Updated'};
  function alertUpdates(e,j) {
    const wfo=String(e.wfo||'').slice(-3), key=wfo+'.'+e.phenomena+'.'+e.significance+'.'+String(e.eventid).padStart(4,'0');
    const u=(j.ugcs||[]).find(x=>x.ugc===e.ugc), result=[];
    for(const p of [j.report,...(j.svs||[])].filter(Boolean)){
      const matches=[];
      for(const seg of String(p.text||'').split(/\n\$\$\s*(?:\n|$)/)){
        const codes=ugcs(seg.replace(/\r/g,''));
        if(e.ugc&&codes.size&&!codes.has(e.ugc))continue;
        if(e.ugc&&!codes.has(e.ugc))continue;
        for(const m of seg.matchAll(/\/[OTEX]\.([A-Z]{3})\.([A-Z0-9]{4})\.([A-Z]{2})\.([A-Z])\.(\d{4})\.(\d{6}T\d{4}Z)-(\d{6}T\d{4}Z)\//g)){
          if([m[2].slice(-3),m[3],m[4],m[5]].join('.')!==key)continue;
          matches.push({action:actions[m[1]]||m[1],from:prodTime(m[6]),to:prodTime(m[7])});
        }
      }
      if(matches.length&&Number.isFinite(stamp(p.valid)))result.push({...matches[0],at:stamp(p.valid),id:p.product_id,text:p.text});
    }
    const unique=[...new Map(result.map(x=>[x.id,x])).values()].sort((a,b)=>a.at-b.at);
    const first=unique[0], issued=stamp(u?.utc_product_issue);
    const initial=j.report&&(!e.ugc||Number.isFinite(issued)&&Math.abs(issued-stamp(j.report.valid))<60000)?j.report:null;
    return {changes:unique,at:Number.isFinite(issued)?issued:(first?.at??stamp(initial?.valid)),id:first?.id??initial?.product_id,text:first?.text??initial?.text,area:u?.name||e.ugc||'',from:stamp(e.issue),to:stamp(e.expire)};
  }
  const inRange=(t,a,b)=>t>=a&&t<b;
  async function warningRows(meta,lo,hi) {
    const j=await read(endpoint('/json/vtec_events_bypoint.py',{lat:meta.lat.toFixed(4),lon:meta.lon.toFixed(4),sdate:ymd(lo-7*DAY),edate:ymd(hi+DAY)}),true);
    if(!Array.isArray(j.events))throw Error('Warning index did not return data');
    const raw=new Map();
    for(const e of j.events) {
      const f=stamp(e.issue),t=stamp(e.expire);
      if(!((f<hi&&t>lo)||inRange(f,lo,hi)||inRange(t,lo,hi)))continue;
      const yr=/[?&]year=(\d{4})(?:&|$)/.exec(e.url||'')?.[1]||String(new Date(f).getUTCFullYear()), wfo=String(e.wfo||'').slice(-3);
      if(!/^\d{4}$/.test(yr)||!/^[A-Z0-9]{3}$/.test(wfo)||!/^[A-Z]{2}$/.test(e.phenomena)||!/^[A-Z]$/.test(e.significance)||!/^[0-9]{1,4}$/.test(e.eventid))continue;
      const k=[yr,wfo,e.phenomena,e.significance,e.eventid].join('/');
      if(!raw.has(k))raw.set(k,{...e,yr,wfo});
    }
    const entries=[...raw.values()].slice(0,40), rows=[];
    // Bound concurrency and keep the point match when the detail service is unavailable.
    for(let i=0;i<entries.length;i+=5) await Promise.all(entries.slice(i,i+5).map(async e=>{
      const q={wfo:e.wfo,phenomena:e.phenomena,significance:e.significance,etn:e.eventid,year:e.yr};
      const fallback={from:stamp(e.issue),to:stamp(e.expire),at:NaN,changes:[],area:e.ugc||''};
      let x=fallback, failed=false;
      try{const d=await read(endpoint('/json/vtec_event.py',q),true);if(!d.event_exists)throw Error('No detail');x=alertUpdates(e,d);}
      catch {failed=true;}
      if(x.at>=hi)return;
      const slot=x.from<hi&&x.to>lo&&x.to>x.from;
      if(!slot&&!inRange(x.at,lo,hi)&&!inRange(x.to,lo,hi)&&!inRange(x.from,lo,hi))return;
      const related=endpoint('/vtec/',{year:e.yr,wfo:'K'+e.wfo,phenomena:e.phenomena,significance:e.significance,eventid:String(e.eventid).padStart(4,'0')});
      const marker=x.at>=lo&&x.at<hi?x.at:NaN;
      rows.push({...x,marker,when:Number.isFinite(x.at)?x.at:(slot?Math.max(lo,x.from):Math.min(x.from,x.to)),kind:'alert',name:e.name||e.phenomena,scope:'Station point / area match'+(x.area?' · '+x.area:''),office:e.wfo,related,failed,
        carried:slot&&x.from<lo,slot});
    }));
    return {rows,truncated:raw.size>entries.length};
  }
  async function weatherText(meta,lo,hi) {
    const p=(await read('https://api.weather.gov/points/'+meta.lat.toFixed(4)+','+meta.lon.toFixed(4),true)).properties;
    const office=p?.gridId?.toUpperCase();if(!/^[A-Z0-9]{3}$/.test(office||''))throw Error('Office not located for this station');
    const zones=[p.forecastZone,p.county].map(x=>String(x||'').split('/').pop()).filter(Boolean);
    const get=async (pil,start)=>{
      const u=endpoint('/cgi-bin/afos/retrieve.py',{pil,fmt:'text',sdate:mins(start),edate:mins(hi),limit:250,order:'asc'});
      return parseText(await read(u),pil,start,hi);
    };
    const legacy=lo<Date.UTC(2001,0,1)?({GYX:'PWM',BOX:'BOS'})[office]:null;
    const discussionPils=[...['AFD','SFD'].map(x=>x+office),...(legacy?['SFD'+legacy]:[])];
    const [sps,...archive]=await Promise.allSettled([get('SPS'+office,lo),...discussionPils.map(pil=>get(pil,lo-2*DAY))]);
    const seen=new Set(),a=archive.flatMap(x=>x.status==='fulfilled'?x.value:[]).sort((x,y)=>x.at-y.at).filter(x=>{
      const key=x.at+'|'+x.text.split('\n').slice(1).filter(l=>l.trim()!==x.pil).join(' ').replace(/\s+/g,' ').trim().toUpperCase();
      if(seen.has(key))return false;seen.add(key);return true;
    });
    const rows=[], discussions=[...a.filter(x=>x.at<lo).slice(-1),...a.filter(x=>x.at>=lo)];
    rows.push(...discussions.map(x=>({...x,office:x.pil.slice(-3),when:x.at,kind:'afd',name:x.pil.startsWith('SFD')?'Forecast Discussion (SFD)':'Area Forecast Discussion',scope:'Office-wide · '+x.pil,prior:x.at<lo})));
    if(sps.status==='fulfilled')rows.push(...sps.value.map(x=>{
      const cs=ugcs(x.text), hit=zones.some(z=>cs.has(z));
      return {...x,office,when:x.at,kind:'sps',name:'Special Weather Statement',scope:hit?'Station zone listed':cs.size?'Regional · station zone not listed':'Regional · station coverage unverified'};
    }));
    return {office,rows,missing:[...archive.flatMap((x,i)=>x.status==='rejected'?[discussionPils[i]]:[]),...(sps.status==='rejected'?['statements']:[])]};
  }
  async function reports(meta,lo,hi) {
    const lat=meta.lat,lon=meta.lon, dlat=.47, dlon=.48/Math.max(.3,Math.cos(lat*Math.PI/180));
    return (await Data.fetchLsr({w:lon-dlon,e:lon+dlon,s:lat-dlat,n:lat+dlat},lo,hi))
      .map(p=>({...p,dist:Data.Stations.distKm(lat,lon,+p.lat,+p.lon),at:stamp(p.valid)}))
      .filter(p=>p.dist<=50&&inRange(p.at,lo,hi))
      .map(p=>({...p,when:p.at,kind:'report',name:p.typetext||'Local Storm Report',scope:[p.city,p.state||p.st].filter(Boolean).join(', '),office:p.wfo,id:p.product_id,
        text:[p.magnitude?[p.magnitude,p.unit].filter(Boolean).join(' '):'',p.source?'Source: '+p.source:'',p.remark].filter(Boolean).join('\n')}));
  }
  async function observations(meta,lo,hi) {
    if(!meta.iemId)return [];
    const a=new Date(Math.floor(lo/DAY)*DAY), b=new Date(Math.ceil(hi/DAY)*DAY);
    const q=new URLSearchParams({station:meta.iemId,year1:a.getUTCFullYear(),month1:a.getUTCMonth()+1,day1:a.getUTCDate(),
      year2:b.getUTCFullYear(),month2:b.getUTCMonth()+1,day2:b.getUTCDate(),tz:'Etc/UTC',format:'onlycomma',missing:'M',trace:'T',direct:'no',latlon:'no',elev:'no'});
    for(const x of ['tmpf','sknt','gust','p01i'])q.append('data',x);
    q.append('report_type','3');q.append('report_type','4');
    const txt=await read(M+'/cgi-bin/request/asos.py?'+q);
    if(!/^station,valid,/m.test(txt))throw Error('Unexpected station response');
    return Data.parseTable(txt).map(r=>({t:stamp(r.valid.replace(' ','T')+'Z'),temp:nval(r.tmpf),
      wind:nval(r.sknt),gust:nval(r.gust),pcpn:nval(r.p01i)})).filter(r=>inRange(r.t,lo,hi)).sort((a,b)=>a.t-b.t);
  }

  function chart(host,rows,alerts,lo,hi,tz,nDays){
    const target=host.querySelector('.rp-chart'), note=host.querySelector('.rp-chartnote');
    const ctrl=host.querySelector('.rp-measure');
    if(!rows.length||!window.echarts){note.textContent=rows.length?'The chart library could not load. The timeline below is still available.':'No station observations were available for this window. The timeline below is still available.';return;}
    target.hidden=false;ctrl.hidden=false;
    const c=echarts.init(target,undefined,{renderer:'svg'}), root=getComputedStyle(document.documentElement);
    const col=k=>root.getPropertyValue(k).trim();
    let ro; if(window.ResizeObserver){ro=new ResizeObserver(()=>{if(!target.isConnected){ro.disconnect();c.dispose();}else if(target.clientWidth){c.resize();draw();}});ro.observe(target);}
    const draw=()=>{
      if(!host.isConnected)return;
      const field=ctrl.querySelector('select').value, wind=field==='wind', wet=field==='rain',
        unit=wind?Core.sU():wet?Core.pU():Core.tU(), show=v=>v==null?null:+(wind?Core.cS(v*1.150779):wet?Core.cP(v):Core.cT(v)).toFixed(wind||wet?2:0);
      const gapSeries=(f)=>rows.flatMap((r,i)=>{const prev=rows[i-1];return [...(prev&&r.t-prev.t>100*60e3?[[prev.t+(r.t-prev.t)/2,null]]:[]),[r.t,show(r[f])]];});
      const legend=wind?['Sustained wind','Reported gust']:wet?['Hourly precipitation']:['Air temperature'];
      const bands=alerts.filter(x=>x.slot).map(x=>[{xAxis:Math.max(x.from,lo),name:x.name},{xAxis:Math.min(x.to,hi)}]);
      const tip=pp=>{
        pp=Array.isArray(pp)?pp:[pp];const p=pp.find(y=>Array.isArray(y.value));
        if(!p)return '';
        return esc(local(p.value[0],tz))+'<br>'+pp.filter(y=>Array.isArray(y.value)&&y.value[1]!=null).map(y=>esc(y.seriesName)+': '+esc(y.value[1])+' '+esc(unit)).join('<br>');
      };
      c.setOption({animation:false,aria:{enabled:true,description:'Station observations and matched alert times in station-local time.'},
        color:[col('--blue'),col('--accent')],grid:{left:target.clientWidth<460?69:112,right:18,top:46,bottom:42},
        legend:{data:legend,textStyle:{color:col('--ink')},top:5},
        tooltip:{trigger:'axis',confine:true,formatter:tip},
        xAxis:{type:'time',min:lo,max:hi,splitNumber:nDays>3?4:5,axisLabel:{hideOverlap:true,color:col('--muted'),formatter:t=>local(t,tz,true)}},
        yAxis:{type:'value',name:unit,scale:!wind&&!wet,min:wind||wet?0:undefined,axisLabel:{color:col('--muted')},splitLine:{lineStyle:{color:col('--soft')}}},
        series:[{name:legend[0],type:wet?'bar':'line',showSymbol:!wet, symbolSize:3,data:gapSeries(wind?'wind':wet?'pcpn':'temp'),
          markArea:{silent:true,data:bands,itemStyle:{color:'rgba(156,42,110,0.10)'},label:{show:false}}},
          ...(wind?[{name:legend[1],type:'scatter',symbolSize:5,data:gapSeries('gust')}]:[])]},true);
      note.textContent=bands.length?'Shading on the observation chart shows when matched alerts were in effect.':'No matching alert intervals were available to shade. Missing observations are left blank.';
    };
    ctrl.addEventListener('change',draw);draw();
  }

  function panel(meta,n0,nDays,t0,t1) {
    return '<details class="replay-panel" data-replay="'+[n0,nDays,t0||0,t1||0].join(',')+'"><summary><span>Event Replay</span><small>NWS discussions, alerts and reports</small></summary><div class="rp-body"><p class="muted">Loading the historical archives…</p></div></details>';
  }
  function mount(root,meta) {
    if(!root||!meta)return;
    for(const host of root.querySelectorAll('[data-replay]:not([data-rp-bound])')){
      host.dataset.rpBound='1';
      const on=()=>{if(!host.open||host.dataset.rpLoaded)return;host.dataset.rpLoaded='1';
        const [n0,nDays,t0,t1]=host.dataset.replay.split(',').map(Number);
        load(host,meta,n0,nDays,t0,t1).catch(()=>{if(host.isConnected){host.querySelector('.rp-body').textContent='Event Replay could not load. Close and reopen to retry.';delete host.dataset.rpLoaded;}});
      };
      host.addEventListener('toggle',on);
      if(new URLSearchParams(location.hash.split('?')[1]||'').get('replay')==='1'){
        host.open=true;requestAnimationFrame(()=>{if(host.isConnected)host.scrollIntoView({block:'start'});});
      }
      on();
    }
  }
  const cat={afd:'Discussions',alert:'Alerts',sps:'Statements',report:'Storm reports'};
  function versions(x){
    const first=x.text?[{text:x.text,id:x.id,at:x.at,action:'Original'}]:[];
    const list=[...first,...(x.changes||[]).filter(c=>c.text)];
    return [...new Map(list.map((c,i)=>[c.id||i,c])).values()].sort((a,b)=>(a.at||0)-(b.at||0));
  }
  function viewer(x,tz){
    const v=versions(x);
    if(!v.length)return x.related?'<p>'+link(x.related,'View alert archive')+'</p>':'<p>No original text in archive.</p>';
    const opts=v.map((c,i)=>'<option value="'+i+'">'+esc(c.action||'Update')+' · '+esc(local(c.at,tz,true))+'</option>').join('');
    return '<div class="rp-view">'+(v.length>1?'<label>Version <select class="rp-version" aria-label="Text version">'+opts+'</select></label>':'')+
      '<p class="rp-source">'+(idOk(v[0].id)?link(orig(v[0].id),'Open archived original'):'')+(x.related?' · '+link(x.related,'Full alert history'):'')+'</p>'+
      '<pre class="rp-original-text" tabindex="0">'+esc(v[0].text)+'</pre></div>';
  }
  function setVersion(root,x,index){
    const v=versions(x)[index]; if(!v||!root)return;
    const p=root.querySelector('pre');if(p){p.textContent=v.text;p.scrollTop=0;}
    const source=root.querySelector('.rp-source');
    if(source)source.innerHTML=(idOk(v.id)?link(orig(v.id),'Open archived original'):'')+(x.related?' · '+link(x.related,'Full alert history'):'');
    const select=root.querySelector('.rp-version');if(select)select.value=String(index);
  }
  function lanes(host,rows,lo,hi,tz){
    const root=host.querySelector('.rp-lanes'), readout=host.querySelector('.rp-at-time');
    const cats={afd:'Discussions',alert:'Alerts',sps:'SPS',report:'Reports'};
    const items=rows.flatMap((x,i)=>{
      if(x.kind!=='alert')return [{t:x.at,i,v:0,kind:x.kind}];
      const changes=versions(x);
      if(changes.length)return changes.map((c,v)=>({t:c.at,i,v,kind:x.kind,action:c.action}));
      return [{t:x.at,i,v:0,kind:x.kind}];
    }).filter(z=>inRange(z.t,lo,hi));
    if(!items.length){root.hidden=true;return;}
    const tspan=hi-lo; let selection=null;
    const paint=()=>{
      if(!root.isConnected)return;
      const compact=root.clientWidth<460, left=compact?69:112, right=18;
      const buckets=Math.max(3,Math.floor((root.clientWidth-left-right)/30));root.style.setProperty('--rp-left',left+'px');
      root.innerHTML=Object.entries(cats).map(([kind,label])=>{
        const groups=new Map();
        items.filter(z=>z.kind===kind).forEach(z=>{const b=Math.max(0,Math.min(buckets-1,Math.floor((z.t-lo)/tspan*buckets)));if(!groups.has(b))groups.set(b,[]);groups.get(b).push(z);});
        return '<div class="rp-lane rp-lane-'+kind+'"><span>'+label+'</span><div class="rp-track">'+[...groups.entries()].map(([b,g])=>{
          g.sort((a,b)=>a.t-b.t);
          const name=g.length===1?((g[0].action?g[0].action+' · ':'')+rows[g[0].i].name):g.length+' '+label+' items';
          const pct=((g.reduce((v,z)=>v+z.t,0)/g.length-lo)/tspan*100);
          return '<button type="button" class="rp-pin" style="left:'+pct.toFixed(3)+'%" data-pin="'+g.map(z=>z.i+':'+z.v).join(',')+'" title="'+esc(name+' · '+local(g[0].t,tz))+'" aria-label="'+esc(name+' · '+local(g[0].t,tz))+'">'+(g.length===1?'•':g.length)+'</button>';
        }).join('')+'</div></div>';
      }).join('');
    };
    root.hidden=false;paint();let width=root.clientWidth;
    if(window.ResizeObserver){const ro=new ResizeObserver(()=>{if(!root.isConnected){ro.disconnect();return;}if(width!==root.clientWidth){width=root.clientWidth;paint();}});ro.observe(root);}
    function select(rowspec,k){
      const [i,v]=rowspec[k].split(':').map(Number), x=rows[i], body=readout.querySelector('.rp-selected-text');
      if(!x||!body)return;
      selection=x;
      body.innerHTML='<h5>'+esc(x.name)+'</h5><p class="muted">'+esc(x.scope)+'</p>'+viewer(x,tz);
      setVersion(body,x,v);
    }
    root.addEventListener('click',e=>{
      const b=e.target.closest('[data-pin]');if(!b)return;
      const keys=b.dataset.pin.split(',');
      const opts=keys.map((k,i)=>{const [ri,vi]=k.split(':').map(Number), x=rows[ri], vv=versions(x)[vi];return '<option value="'+i+'">'+esc(local(vv?.at??x.at,tz,true)+' · '+x.name+(x.kind==='report'?' · '+x.scope:(vv?.action?' · '+vv.action:'')))+'</option>';}).join('');
      readout.hidden=false;
      readout.innerHTML=(keys.length>1?'<label>Product at this time <select class="rp-cluster" aria-label="Product at this time">'+opts+'</select></label>':'')+'<div class="rp-selected-text"></div>';
      readout.dataset.rowspec=keys.join(',');select(keys,0);
      readout.querySelector('select, pre, a')?.focus({preventScroll:true});
      readout.scrollIntoView({block:'nearest'});
    });
    readout.addEventListener('change',e=>{
      if(e.target.matches('.rp-cluster'))select(readout.dataset.rowspec.split(','),+e.target.value);
      else if(e.target.matches('.rp-version'))setVersion(e.target.closest('.rp-view'),selection,+e.target.value);
    });
  }
  function fmtRow(x,tz,lo,hi,rowIndex){
    const tf=t=>local(t,tz), safe=t=>esc(tf(t));
    const kind=cat[x.kind], badge='<span class="rp-badge rp-'+x.kind+'">'+esc(kind)+'</span>';
    const scheduled=x.changes?.find(c=>Number.isFinite(c.from)&&Number.isFinite(c.to)&&c.to>c.from);
    let valid=x.kind==='alert'&&x.slot?safe(x.from)+' to '+safe(x.to):x.kind==='alert'?
      (scheduled?'Originally '+safe(scheduled.from)+' to '+safe(scheduled.to)+(x.to<x.from?'; superseded before start':''):'Not available or superseded'):
      x.kind==='report'?'Observed time':'Not an alert validity period';
    const href=idOk(x.id)?orig(x.id):'';
    const name=esc(x.name||'Archive product'), clock=x.kind==='alert'&&!Number.isFinite(x.at)?'Issue time not found':safe(x.at);
    const issued=x.kind==='report'&&href?stamp(x.id.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2}).*$/,'$1-$2-$3T$4:$5Z')):NaN;
    const vs=versions(x);
    const details=x.changes?.length>1?'Text & updates':x.kind==='report'?'Report details':'Read text';
    const detail=(vs.length||x.related)?'<details class="rp-original"><summary>'+details+'</summary>'+viewer(x,tz)+'</details>':'<span class="muted">Not in archive</span>';
    return '<tr data-row="'+rowIndex+'" data-kind="'+x.kind+'"><td data-label="'+(x.kind==='report'?'Observed':'Issued')+'">'+clock+(x.prior?'<small>Last before window</small>':x.carried?'<small>Already in effect</small>':issued>x.at?'<small>Published '+safe(issued)+'</small>':'')+'</td>'+
      '<td data-label="Product">'+badge+'<br><strong>'+name+'</strong>'+(x.office?' <small>NWS '+esc(x.office)+'</small>':'')+'</td>'+
      '<td data-label="Scope">'+esc(x.scope)+(x.kind==='report'?' <small>'+Math.round(x.dist*0.621371)+' mi from station</small>':'')+'</td><td data-label="Valid">'+valid+'</td><td data-label="Source">'+detail+'</td></tr>';
  }
  async function load(host,meta,n0,nDays,t0,t1){
    const body=host.querySelector('.rp-body'), tz=meta.tz||'Etc/UTC', d=new Date(n0*DAY),nd=new Date((n0+nDays)*DAY);
    const lo=t0||Data.localMidnightUTC(tz,d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()), hi=t1||Data.localMidnightUTC(tz,nd.getUTCFullYear(),nd.getUTCMonth(),nd.getUTCDate());
    if(!Number.isFinite(meta.lat)||!Number.isFinite(meta.lon)||Math.floor(lo/DAY)>Math.floor(Date.now()/DAY)){
      body.textContent='No archive lookups are available without a station location and a historical date.';return;
    }
    if((Data.Stations.get(meta.id)?.country||'US')!=='US'||meta.kind!=='metar'){
      body.textContent='Event Replay currently covers U.S. airport weather stations in the NWS archive.';return;
    }
    body.innerHTML='<p class="rp-lead"><strong>'+esc(meta.id)+'</strong> · '+esc(local(lo,tz))+' to '+esc(local(hi,tz))+
      '</p><p class="muted">Office-wide discussions and regional statements are not station-specific warnings. All times shown in the station’s time zone.</p>'+
      '<div class="rp-obs"><h4>What the station observed</h4><label class="tsel rp-measure" hidden>Measure <select><option value="wind">Wind &amp; gusts</option><option value="temp">Temperature</option><option value="rain">Hourly precipitation</option></select></label><p class="rp-chartnote muted" role="status">Loading station observations…</p><div class="rp-lane-note muted">Select a marker to read the product. A number groups nearby items. Report markers indicate when the weather was observed.</div><div class="rp-lanes" aria-label="NWS product timeline" hidden></div><div class="rp-chart" hidden></div><div class="rp-at-time" hidden></div></div>'+
      '<div class="rp-timeline"><h4>NWS timeline</h4><p><a href="'+esc(UI.link('region?archive=1'))+'">Search the NWS archive</a></p><div class="rp-filter ctl"></div><p class="rp-status muted" role="status">Looking up NWS products and nearby reports…</p><div class="rp-rows"></div></div>'+
      '<p class="muted rp-foot">Historical only. Archive gaps vary by place, year, and product. Sources: '+link(M+'/nws/text.php','NWS text')+', '+link(M+'/vtec/search.php','point-matched alerts')+' and '+link(M+'/request/gis/lsrs.phtml','storm reports')+' via Iowa State’s Iowa Environmental Mesonet. Point results can include county or zone alerts even when a storm polygon missed the station. Office and statement zone matching uses today’s NWS station-to-zone lookup.</p>';
    const results=Promise.allSettled([weatherText(meta,lo,hi),warningRows(meta,lo,hi),reports(meta,lo,hi)]);
    const obs=observations(meta,lo,hi).then(x=>({x})).catch(()=>({failed:true,x:[]}));
    const [text,warning,report]=await results;if(!host.isConnected)return;
    const alerts=warning.value?.rows||[];
    const rows=[...(text.value?.rows||[]),...alerts,...(report.value||[])].sort((a,b)=>a.when-b.when);
    const missing=[...(text.value?.missing||(text.status==='rejected'?['discussions and statements']:[])),...(warning.status==='rejected'?['alerts']:[]),...(report.status==='rejected'?['storm reports']:[])];
    const status=host.querySelector('.rp-status'), table=host.querySelector('.rp-rows'), filters=host.querySelector('.rp-filter');
    const notes=[missing.length?'Couldn’t load: '+missing.join(', ')+'.':'',alerts.some(x=>x.failed)?'Some alert details and issue times were unavailable.':'',warning.value?.truncated?'Only the first 40 alert events are shown.':''];
    const label=text.value?.office?'NWS '+text.value.office+' · ':'';
    status.textContent=label+(rows.length?rows.length+' archived items.':'No archived products or reports found for this window.')+' '+notes.filter(Boolean).join(' ');
    if(missing.length||alerts.some(x=>x.failed)){
      const retry=document.createElement('button');retry.className='tbtn';retry.type='button';retry.textContent='Retry archive lookup';
      retry.addEventListener('click',()=>{delete host.dataset.rpLoaded;host.dispatchEvent(new Event('toggle'));});status.after(retry);
    }
    if(rows.length){
      const counts=Object.fromEntries(Object.keys(cat).map(k=>[k,rows.filter(x=>x.kind===k).length]));
      filters.innerHTML='<div class="seg" aria-label="Timeline filter">'+[['all','All',rows.length],...Object.entries(cat).map(([k,v])=>[k,v,counts[k]])].map(([k,v,n])=>'<button class="tbtn'+(k==='all'?' on':'')+'" type="button" aria-pressed="'+(k==='all')+'" data-rp-filter="'+k+'">'+esc(v)+' '+n+'</button>').join('')+'</div>';
      table.innerHTML='<table class="rp-table"><thead><tr><th scope="col">Local time</th><th scope="col">Product</th><th scope="col">Area / location</th><th scope="col">Valid window</th><th scope="col">Source</th></tr></thead><tbody>'+rows.map((x,i)=>fmtRow(x,tz,lo,hi,i)).join('')+'</tbody></table><p class="rp-empty muted" hidden>No archived items in this category.</p>';
      lanes(host,rows,lo,hi,tz);
      table.addEventListener('change',e=>{
        if(!e.target.matches('.rp-version'))return;
        const row=e.target.closest('[data-row]');
        setVersion(e.target.closest('.rp-view'),rows[+row.dataset.row],+e.target.value);
      });
      filters.addEventListener('click',ev=>{const b=ev.target.closest('[data-rp-filter]');if(!b)return;
        const key=b.dataset.rpFilter;
        for(const x of filters.querySelectorAll('button')){x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));}
        for(const tr of table.querySelectorAll('tbody tr'))tr.hidden=key!=='all'&&tr.dataset.kind!==key;
        table.querySelector('.rp-empty').hidden=key==='all'||!!counts[key];
      });
    }
    const chartNode=host.querySelector('.rp-chart');
    const {failed,x}=await obs;
    if(!host.isConnected||host.querySelector('.rp-chart')!==chartNode)return;
    if(failed)host.querySelector('.rp-chartnote').textContent='Station observations couldn’t load. The NWS timeline is independent.';
    else {
      try {chart(host,x,alerts,lo,hi,tz,nDays);}
      catch {host.querySelector('.rp-chart').hidden=true;host.querySelector('.rp-measure').hidden=true;host.querySelector('.rp-chartnote').textContent='The observation chart could not render. The NWS timeline is independent.';}
    }
  }
  return {panel,mount,test:{parseText,ugcs,alertUpdates,weatherText}};
})();
if(typeof module!=='undefined')module.exports=EventReplay;
