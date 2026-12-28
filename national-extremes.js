/* Airport observation leaderboard. Match IEM reports by identifier and coordinates. */
(function(root){
  'use strict';
  const H=3600000, KT=1.150779448, endpoint='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py';
  const states=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
  const stateNames={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
  const fields=['tmpf','dwpf','sknt','gust','vsby','mslp','p01i','wxcodes'];
  const extras=[['Highest heat index','heat',1,v=>v>=80&&v<=180],['Lowest wind chill','chill',-1,v=>v>=-160&&v<=50],['Most one-hour precipitation','precip',1,v=>v>0&&v<=12]];
  const categories=[['Temperature',['temp','dew','heat','chill']],['Wind',['wind','gust']],['Pressure',['slp']],['Visibility',['visibility']],['Precipitation',['precip']],['Notable weather',[]]];
  function eligible(stations){
    return stations.filter(s=>s.country==='US'&&states.has(s.region)&&s.id!=='PMDY'&&Number.isFinite(s.lat)&&Number.isFinite(s.lon));
  }
  function scope(stations,area){
    if(area==='us'||area==='48')return eligible(stations).filter(s=>area==='us'||!['AK','HI'].includes(s.region));
    if(area.startsWith('state-'))return eligible(stations).filter(s=>area==='state-'+s.region);
    return stations.filter(s=>area==='world'||area==='continent-'+s.continent||area==='country-'+s.country);
  }
  function url(now,hours){
    const et=Math.floor(now/60000)*60000, iso=t=>new Date(t).toISOString().slice(0,16)+'Z';
    const q=new URLSearchParams({sts:iso(et-hours*H),ets:iso(et),tz:'Etc/UTC',format:'onlycomma',missing:'M',trace:'T',direct:'no',latlon:'yes'});
    fields.forEach(x=>q.append('data',x)); ['3','4'].forEach(x=>q.append('report_type',x));
    return endpoint+'?'+q;
  }
  const num=v=>v!==''&&v!=null&&v!=='M'&&Number.isFinite(Number(v))?Number(v):NaN;
  function decode(text,stations,{now,hours,scoped=false,heat=()=>NaN,chill=()=>NaN}){
    const indexed=new Map(), matched=new Map(), rows=new Map();
    for(const s of (scoped?stations:eligible(stations)))for(const k of new Set([s.sid,s.id])){
      if(!indexed.has(k))indexed.set(k,[]);
      indexed.get(k).push(s);
    }
    const lines=text.trim().split(/\r?\n/);
    let i=0; while(lines[i]?.startsWith('#'))i++;
    const keys=(lines[i++]||'').split(','), ix=Object.fromEntries(keys.map((k,j)=>[k,j]));
    if(!['station','valid','lat','lon',...fields].every(k=>Object.hasOwn(ix,k)))throw new Error('The airport data source returned an unexpected response.');
    const begin=now-hours*H;
    for(;i<lines.length;i++){
      const f=lines[i].split(','), sid=f[ix.station], possible=indexed.get(sid);
      if(!possible||f.length!==keys.length)continue;
      const la=num(f[ix.lat]),lo=num(f[ix.lon]); if(!Number.isFinite(la+lo))continue;
      const locationKey=sid+'|'+la+'|'+lo;
      if(!matched.has(locationKey)){
        const chosen=possible.map(s=>[s,Math.hypot(la-s.lat,(lo-s.lon)*Math.cos(la*Math.PI/180))]).sort((a,b)=>a[1]-b[1]);
        matched.set(locationKey,chosen[0]?.[1]<=.12?chosen[0][0]:null);
      }
      const s=matched.get(locationKey);
      if(!s)continue;
      const at=Date.parse(f[ix.valid].replace(' ','T')+'Z');
      if(!Number.isFinite(at)||at<begin||at>now)continue;
      const temp=num(f[ix.tmpf]),dew=num(f[ix.dwpf]),wind=num(f[ix.sknt])*KT;
      const r={at,temp,dew,wind,gust:num(f[ix.gust])*KT,slp:num(f[ix.mslp]),visibility:num(f[ix.vsby]),
        precip:num(f[ix.p01i]),weather:f[ix.wxcodes]==='M'?'':f[ix.wxcodes],
        heat:temp>=80&&dew<=temp+.2?heat(temp,dew):NaN,chill:temp<=50&&wind>3?chill(temp,wind):NaN};
      if(!rows.has(s.id))rows.set(s.id,[]);
      rows.get(s.id).push(r);
    }
    return {stations:[...new Map([...matched.values()].filter(Boolean).map(s=>[s.id,s])).values()],rows};
  }
  const cache=(root.ObservationSnapshots||(typeof module!=='undefined'&&require('./observation-snapshots.js'))).create('us',{max:2});
  function rankings(text,allowed,{asOf,win,heat,chill,rank}){
    const d=decode(text,allowed,{now:asOf,hours:win,scoped:true,heat,chill});
    const value={...rank(d.stations,d.rows,{now:asOf,hours:win,latest:win===3,limit:10,extras}),asOf};
    const current=win===24?{...rank(d.stations,d.rows,{now:asOf,hours:3,latest:true,limit:10,extras}),asOf}:null;
    return {value,current:current?.reporting?current:null};
  }
  const regional=root.RegionalExtremes||(typeof module!=='undefined'&&require('./regional-extremes.js'));
  async function snapshot(){
    const res=await fetch('https://raw.githubusercontent.com/dsmichaud/climate-data/synop-live-v1/reports.json.gz',{signal:AbortSignal.timeout(14000),cache:'no-cache'});
    if(!res.ok)throw Error('SYNOP unavailable');
    const bytes=new Uint8Array(await res.arrayBuffer());
    const blob=new Blob([bytes]);
    const data=await new Response(bytes[0]===31?blob.stream().pipeThrough(new DecompressionStream('gzip')):blob).json();
    if(!data.stations||!Number.isFinite(data.built))throw Error('Invalid SYNOP snapshot');
    return data;
  }
  function addSynop(d,feed,area,now,win,include,heat,chill){
    const ids=new Map(d.stations.map(s=>[s.id,s]));
    let count=0,oldest=now;
    for(const [code,[m,obs]] of Object.entries(feed.stations)){
      const [name,country,lat,lon,elevM,tz,icao,ghcn,region]=m;
      if(!include&&(icao==='KMWN'||(Math.abs(lat-44.27)<.025&&Math.abs(lon+71.303)<.025)))continue;
      const s={id:'WMO '+code,name:root.CityNames?.[icao]||name,country,lat,lon,elevM,tz,region,ghcn,synop:true,continent:root.WorldAirports?.continents?.[country]};
      if(!scope([s],area).length)continue;
      const airport=ids.get(icao);
      const same=airport&&Math.hypot(airport.lat-lat,(airport.lon-lon)*Math.cos(lat*Math.PI/180))<.12;
      const target=same?airport:s;
      const rows=d.rows.get(target.id)||[], times=new Set(rows.map(r=>r.at));
      let added=false;
      for(const [sec,t,td,p,w] of obs){
        const at=sec*1000;
        if(at>now||at<now-(win===3?7:24)*H||times.has(at))continue;
        if(win===3&&same&&rows.some(r=>!r.synop))continue;
        const temp=t??NaN,dew=td??NaN,wind=w??NaN;
        rows.push({at,temp,dew,slp:p??NaN,wind,synop:true,heat:temp>=80&&dew<=temp+.2?heat(temp,dew):NaN,chill:temp<=50&&wind>3?chill(temp,wind):NaN});
        oldest=Math.min(oldest,at);added=true;times.add(at);
      }
      if(added){count++;if(!same)d.stations.push(s);d.rows.set(target.id,rows)}
    }
    return {count,oldest};
  }
  // The reports behind one SYNOP site, newest first.
  function synopReports(code,entry,fmt,esc){
    if(!entry?.[1]?.length)return '<h2>WMO '+esc(code)+'</h2><p>No reports from this station in the past day.</p>';
    const [m,obs]=entry,value=(k,v)=>Number.isFinite(v)?esc(fmt[k](v)):'–';
    return '<h2 style="margin-top:0">'+esc(m[0])+'</h2><p class="pnote">WMO '+esc(code)+' · '+esc(regional.countryName(m[1]))+' · Raw SYNOP reports in the latest daily feed. Times are station-local with UTC fallback.</p>'
      +'<div class="dt-wrap"><table class="dt" style="width:100%"><thead><tr>'+['Reported','Temp','Dew point','Pressure','Wind'].map((c,i)=>'<th scope="col" style="white-space:normal;padding-inline:6px'+(i?'':';text-align:left')+'">'+c+'</th>').join('')+'</tr></thead><tbody>'
      +obs.slice().reverse().map(([t,v,d,p,w])=>'<tr><th scope="row" style="white-space:normal;padding-inline:6px">'+esc(regional.localTime(t*1000,m[5]))+'</th>'+[['temp',v],['dew',d],['slp',p],['wind',w]].map(([k,x])=>'<td style="padding-inline:6px">'+value(k,x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  // Kept between visits to the page: one download serves every area for three minutes.
  const feeds=new Map();let synFeed;
  const clock=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  function mount(el,{stations,getText,fmt,link,esc,rank,heat,chill}){
    const {place,board,conditions,missing}=regional;
    const names=new Intl.DisplayNames(['en'],{type:'region'});
    const countries=[...new Set(stations.map(s=>s.country))].map(c=>[c,names.of(c)]).sort((a,b)=>a[1].localeCompare(b[1]));
    const options=(type,list)=>list.map(([code,name])=>'<option value="'+type+'-'+code+'">'+esc(name)+'</option>').join('');
    const areas='<label class="tsel">Area <select data-area><option value="us">United States</option><option value="48">Lower 48 + DC</option><option value="world">Worldwide</option><optgroup label="State">'+options('state',Object.entries(stateNames).filter(([c])=>stations.some(s=>s.country==='US'&&s.region===c)))+'</optgroup><optgroup label="Continent">'+options('continent',Object.entries({AF:'Africa',AN:'Antarctica',AS:'Asia',EU:'Europe',NA:'North America',OC:'Oceania',SA:'South America'}))+'</optgroup><optgroup label="Country or territory">'+options('country',countries)+'</optgroup></select></label>';
    el.innerHTML='<div class="ctl lb-ctl">'+areas+'<div class="ext-switch" role="group" aria-label="Observation window"><button class="tbtn on" type="button" data-nat-window="3" aria-pressed="true">Current</button><button class="tbtn" type="button" data-nat-window="24" aria-pressed="false">Past 24 hours</button></div>'
      +'<label class="tsel">Category <select data-nat-category><option value="-1">Overview</option>'+categories.map(([s],i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select></label><button class="tbtn" type="button" data-nat-refresh>Refresh</button>'
      +'<div class="lb-opt"><label data-nat-summit><input type="checkbox" checked data-nat-mwn> Mount Washington</label><label><input type="checkbox" checked data-nat-qc> Hide outliers</label><label><input type="checkbox" checked data-nat-syn> SYNOP stations</label></div></div>'
      +'<p class="pnote" data-nat-status role="status"></p><div data-nat-results></div>'
      +'<details class="method"><summary>Coverage and methods</summary><div><p data-nat-coverage></p>IEM airport observations and DWD land SYNOP bulletins. SYNOP schedules vary and sampling can miss extremes. Current favors a recent airport report at matched sites. Past 24 hours combines both feeds and ranks one extreme per station per metric. Matching uses ICAO and coordinates. SYNOP adds temperature, dew point, pressure and wind where available. Rain is the largest reported one-hour accumulation, not a 24-hour total. Hide outliers compares each metric with nearby reports, allowing up to 330 km and 90 minutes for pressure and narrower windows for other readings. Large elevation differences are excluded for non-pressure comparisons. Isolated pressure spikes and suspect inputs to apparent temperatures are screened. Sparse coverage can leave errors undetected. Real extremes can also be flagged. Pressure is reported sea-level pressure, not altimeter setting. Report times use each station’s time zone (UTC fallback). A blizzard-like report is a snapshot, not a warning or verified blizzard. Unusual reports can contain errors; open the station to inspect them. <a href="https://mesonet.agron.iastate.edu/ASOS/" target="_blank" rel="noopener">IEM airport data</a> · Inspired by <a href="https://coolwx.com/extreme/" target="_blank" rel="noopener">CoolWx</a>.</div></details>';
    const status=el.querySelector('[data-nat-status]'), result=el.querySelector('[data-nat-results]'), area=el.querySelector('[data-area]'),category=el.querySelector('[data-nat-category]');
    const controls=[...el.querySelectorAll('[data-nat-window]')];let hours=3,seq=0,data=null;
    const check=el.querySelector('[data-nat-qc]'),syn=el.querySelector('[data-nat-syn]'),mwn=el.querySelector('[data-nat-mwn]');
    // The area picker already names the country when there is only one.
    const home=()=>/^(us|48|state-)/.test(area.value)?'US':area.value.startsWith('country-')?area.value.slice(8):'';
    // A WMO station with an hourly history opens its station page; the rest list the reports in the feed.
    const paged=s=>s.synop&&root.WmoHistory?.get(s.id.slice(4))?s.id.slice(4):'';
    const station=s=>paged(s)?'<a href="'+esc(link(paged(s)))+'">'+esc(place(s,home()))+'</a> <small>'+esc(s.id)+'</small>':(s.synop?'<button type="button" class="linkbtn" data-synop-history="'+esc(s.id.slice(4))+'">'+esc(place(s,home()))+'</button>':'<a href="'+esc(link(s.id))+'">'+esc(place(s,home()))+'</a>')+' <small>'+esc(s.id)+'</small>';
    const stamp=x=>{
      const label=esc(regional.localTime(x.at,x.s.tz))+(x.r?.synop?' · SYNOP':'');
      if(!x.s.tz||x.s.synop)return label;
      try{
        const [y,m,d]=new Intl.DateTimeFormat('sv-SE',{timeZone:x.s.tz}).format(x.at).split('-');
        return '<a href="'+esc(link(x.s.id).replace(/now$/,'h/'+y+'/'+m+'/'+d))+'">'+label+'</a>';
      }catch{return label}
    };
    const value=(l,x,exact)=>esc((exact&&fmt.exact?.[l.key]||fmt[l.key]||String)(x.value));
    const notable=()=>'<h2 id="lb-wx">Notable weather</h2>'+(data.wx.length?conditions(data.wx,category.value==='5'?10:3,x=>station(x.s)+' <small>'+stamp(x)+' · '+esc(x.code)+'</small>'):'<p>No matching weather codes in the reports received.</p>');
    const anchor=l=>'lb-'+l.key+(l.high>0?'-high':'-low');
    function render(){
      if(!data)return;
      const cat=+category.value;
      if(cat===-1){
        result.innerHTML=board(['Leader','Reading','Station','Local report time'],data.leaders.filter(l=>l.top.length).map(l=>{
          const x=l.top[0],i=categories.findIndex(([,ks])=>ks.includes(l.key));
          return ['<button type="button" class="linkbtn" data-nat-metric="'+i+'" data-to="'+anchor(l)+'">'+l.label+'</button>',value(l,x),station(x.s)+(l.tied>1?' <small>+'+(l.tied-1).toLocaleString()+' tied</small>':''),stamp(x)];
        }))+missing(data.leaders)+notable();
        return;
      }
      result.innerHTML='<p class="pnote"><button type="button" class="linkbtn" data-nat-metric="-1">◀ All measures</button></p>'+(cat===5?notable():
        data.leaders.filter(l=>categories[cat][1].includes(l.key)).map(l=>'<h2 id="'+anchor(l)+'" tabindex="-1">'+l.label+'</h2>'+(l.top.length?board(['Rank','Reading','Station','Local report time'],l.top.map(x=>[String(l.top.findIndex(v=>v.value===x.value)+1),value(l,x,true),station(x.s),stamp(x)]),'lb-rank')
          +'<p class="pnote">'+(l.n===1?'Only 1 station':l.n>l.top.length?'Top '+l.top.length+' of '+l.n.toLocaleString()+' stations':'All '+l.n+' stations')+' reporting this'+(l.tied>1?' · '+l.tied.toLocaleString()+' tied for first':'')+'</p>':'<p>No readings in this window.</p>')).join(''));
    }
    result.addEventListener('click',async e=>{
      const b=e.target.closest('[data-synop-history]');if(!b)return;
      const dialog=document.createElement('dialog');
      dialog.style.cssText='width:min(94vw,760px);max-height:80vh;overflow:auto;color:inherit;background:var(--paper,#fff);border:1px solid var(--rule);border-radius:12px;padding:18px;';
      dialog.setAttribute('aria-label','Recent SYNOP reports');
      dialog.innerHTML='<form method="dialog"><button class="tbtn" style="float:right">Close</button></form><div>Loading reports…</div>';
      dialog.addEventListener('close',()=>dialog.remove());el.append(dialog);dialog.showModal();
      const box=dialog.querySelector('div'),code=b.dataset.synopHistory;
      let feed;
      try{feed=(await synFeed?.data)||await snapshot()}
      catch{box.textContent='SYNOP reports could not be downloaded. Close this and try again.';return}
      box.innerHTML=synopReports(code,feed.stations[code],fmt,esc);
    });
    result.addEventListener('click',e=>{const b=e.target.closest('[data-nat-metric]');if(!b)return;
      category.value=b.dataset.natMetric;remember();render();
      const h=b.dataset.to&&document.getElementById(b.dataset.to);
      if(h){h.focus({preventScroll:true});h.scrollIntoView({block:'start'});}else{category.focus({preventScroll:true});el.scrollIntoView({block:'start'});}});
    for(const input of [syn,mwn,check])input.addEventListener('change',()=>show());
    area.addEventListener('change',()=>{remember();show();});
    category.addEventListener('change',()=>{remember();render();});
    // The address keeps the view, so Back from a station and shared links return to it.
    function remember(){
      const q=new URLSearchParams();
      if(area.value!=='us')q.set('area',area.value);
      if(hours===24)q.set('hours','24');
      if(category.value!=='-1')q.set('show',categories[+category.value][0].toLowerCase().replace(' ','-'));
      if(location.hash.startsWith('#/national'))history.replaceState(history.state,'','#/national'+(q.size?'?'+q:''));
    }
    function restore(){
      const q=new URLSearchParams(location.hash.split('?')[1]||'');
      area.value=q.get('area')||'us';if(area.selectedIndex<0)area.value='us';
      if(q.get('hours')==='24')hours=24;
      category.value=String(categories.findIndex(([n])=>n.toLowerCase().replace(' ','-')===q.get('show')));
      press();
    }
    const press=()=>controls.forEach(x=>{const on=+x.dataset.natWindow===hours;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on));});
    async function show(force=false){
      const run=++seq,win=hours, now=Date.now(), asOf=Math.floor(now/60000)*60000;
      syn.parentElement.hidden=win===24;
      el.querySelector('[data-nat-summit]').hidden=!/^(us|48|world|continent-NA|country-US|state-NH)$/.test(area.value);
      const region=area.value,qc=check.checked,include=mwn.checked,useSyn=win===24||syn.checked;
      // Judge a state's readings against neighbors in every state, as the national board does.
      const state=region.startsWith('state-'),pool=state?'us':region,only=state?s=>scope([s],region).length>0:null;
      const allowed=scope(stations,pool).filter(s=>include||s.id!=='KMWN');
      const key=["qc4",region,win,useSyn,include,qc].join(':');
      data=cache.get(key);
      if(data)render();else result.innerHTML='';
      const coverage=r=>{
        el.querySelector('[data-nat-coverage]').textContent=r.count.toLocaleString()+' reports from '+r.reporting.toLocaleString()+' stations. '+(win===24?'Rolling 24 hours.':'Airport reports are at most 3 hours old'+(useSyn?' and SYNOP reports at most 7':'')+'.')+(qc?' '+r.flagged+' suspect readings hidden.':'')+' '+r.detail;
        return r.note+r.reporting.toLocaleString()+(r.reporting===1?' station':' stations')+' · updated '+clock.format(r.asOf);
      };
      status.textContent=data?'Checking for new reports. Showing saved results: '+coverage(data):(win===24?'Loading a day of reports…':'Loading airport reports…');status.setAttribute('aria-busy','true');
      const usable=()=>el.isConnected&&seq===run;
      try{

        const r=await cache.load(key,async()=>{
          let feed=feeds.get(win);
          if(force||!feed||now-feed.time>=180000){
            feed={time:now,asOf,text:getText(url(asOf,win),{timeout:55000,retries:1})};
            feeds.set(win,feed);
            feed.text.catch(()=>{if(feeds.get(win)===feed)feeds.delete(win)});
          }
          if(useSyn)await root.WmoHistory?.ready().catch(()=>{});
          if(useSyn&&(force||!synFeed||now-synFeed.time>180000))synFeed={time:now,data:snapshot().catch(()=>null)};
          const [raw,land]=await Promise.all([feed.text.catch(()=>null),useSyn?synFeed.data:null]);
          let d;
          try{if(raw)d=decode(raw,allowed,{now:asOf,hours:win,scoped:true,heat,chill})}catch{}
          // A partial answer never replaces a fuller saved one.
          if(!d&&data&&!data.note)throw Error('partial');
          let note=d?'':'Airport reports unavailable. ',detail='';
          d??={stations:[],rows:new Map()};
          if(land){
            const x=addSynop(d,land,pool,asOf,win,include,heat,chill);
            detail=x.count.toLocaleString()+' sites'+(state?' nationwide':'')+' add SYNOP reports, from the file built '+clock.format(land.built*1000)+'.';
            if(win===24&&asOf-x.oldest<23*H)detail+=' The SYNOP file covers only part of the 24 hours.';
          }else if(useSyn)note+='SYNOP stations unavailable. ';
          const value={...rank(d.stations,d.rows,{now:asOf,hours:win===3&&useSyn?7:win,latest:win===3,limit:10,extras,qc,only}),asOf,note,detail};
          if(!value.reporting)throw Error('empty');
          return value;
        },{force:force||!!data?.note});
        if(!usable())return;
        data=r;status.textContent=coverage(r);render();
      }catch(error){
        if(usable()){
          data=cache.get(key);
          if(data)render();
          status.textContent=data?'Refresh unavailable. Showing saved results: '+coverage(data):error.message==='empty'?'No matching reports for this area. Try a larger area or Past 24 hours.':'Airport data is temporarily unavailable. Try Refresh in a minute.';
        }
      }finally{if(usable())status.removeAttribute('aria-busy');}
    }
    controls.forEach(b=>b.addEventListener('click',()=>{hours=+b.dataset.natWindow;press();remember();show();}));
    el.querySelector('[data-nat-refresh]').addEventListener('click',()=>show(true));
    restore();show();
  }
  const api={addSynop,synopReports,snapshot,mount,decode,url,scope,eligible,extras,rankings};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NationalExtremes=api;
})(globalThis);
