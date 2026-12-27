/* Airport observation leaderboard. Match IEM reports by identifier and coordinates. */
(function(root){
  'use strict';
  const H=3600000, KT=1.150779448, endpoint='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py';
  const states=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
  const fields=['tmpf','dwpf','sknt','gust','vsby','mslp','p01i','wxcodes'];
  const extras=[['Highest heat index','heat',1,v=>v>=80&&v<=180],['Lowest wind chill','chill',-1,v=>v>=-160&&v<=50],['Most one-hour precipitation','precip',1,v=>v>0&&v<=12]];
  const categories=[['Temperature',['temp','dew','heat','chill']],['Wind',['wind','gust']],['Pressure',['slp']],['Visibility',['visibility']],['Precipitation',['precip']],['Notable weather',[]]];
  function eligible(stations){
    return stations.filter(s=>s.country==='US'&&states.has(s.region)&&s.id!=='PMDY'&&Number.isFinite(s.lat)&&Number.isFinite(s.lon));
  }
  function scope(stations,area){
    if(area==='us'||area==='48')return eligible(stations).filter(s=>area==='us'||!['AK','HI'].includes(s.region));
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
  const clock=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  function mount(el,{stations,getText,fmt,link,esc,table,rank,heat,chill}){
    const names=new Intl.DisplayNames(['en'],{type:'region'});
    const countries=[...new Set(stations.map(s=>s.country))].map(c=>[c,names.of(c)]).sort((a,b)=>a[1].localeCompare(b[1]));
    const options=(type,list)=>list.map(([code,name])=>'<option value="'+type+'-'+code+'">'+esc(name)+'</option>').join('');
    const areas='<label class="tsel">Area <select data-area><option value="us">United States</option><option value="48">Lower 48 + DC</option><option value="world">Worldwide</option><optgroup label="Continent">'+options('continent',Object.entries({AF:'Africa',AN:'Antarctica',AS:'Asia',EU:'Europe',NA:'North America',OC:'Oceania',SA:'South America'}))+'</optgroup><optgroup label="Country or territory">'+options('country',countries)+'</optgroup></select></label>';
    const feeds=new Map();
    el.innerHTML='<div class="ctl">'+areas+'<div class="ext-switch" role="group" aria-label="Observation window"><button class="tbtn on" type="button" data-nat-window="3" aria-pressed="true">Current</button><button class="tbtn" type="button" data-nat-window="24" aria-pressed="false">Past 24 hours</button></div>'
      +'<label class="tsel">Category <select data-nat-category><option value="-1">Overview</option>'+categories.map(([s],i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select></label><button class="tbtn" type="button" data-nat-refresh>Refresh</button></div>'
      +'<p class="pnote" data-nat-status role="status"></p><div data-nat-results></div>'
      +'<details class="method"><summary>Coverage and methods</summary><div>Ranks are from reporting airport stations matched to the Site catalog within the selected area. Coverage depends on IEM METAR availability. SYNOP-only sites are excluded. Continent follows country, including for transcontinental countries. Current uses each airport’s newest routine or special METAR, no more than 3 hours old. Past 24 hours uses the best report per airport per metric, not official daily summaries. Rain is the largest reported one-hour accumulation, not a 24-hour total. Pressure is reported sea-level pressure, not altimeter setting. Report times use your device’s time zone. A blizzard-like report is a snapshot, not a warning or verified blizzard. Unusual reports can contain errors; open the station to inspect them. <a href="https://mesonet.agron.iastate.edu/ASOS/" target="_blank" rel="noopener">IEM airport data</a> · Inspired by <a href="https://coolwx.com/extreme/" target="_blank" rel="noopener">CoolWx</a>.</div></details>';
    const status=el.querySelector('[data-nat-status]'), result=el.querySelector('[data-nat-results]'), area=el.querySelector('[data-area]'),category=el.querySelector('[data-nat-category]');
    const controls=[...el.querySelectorAll('[data-nat-window]')];let hours=3,seq=0,data=null;
    const station=s=>'<a href="'+esc(link(s.id))+'">'+esc(s.id)+'</a> <small>'+esc([s.name,s.region].filter(Boolean).join(', '))+'</small>';
    const stamp=x=>{
      const label=esc(clock.format(x.at));
      if(!x.s.tz)return label;
      try{
        const [y,m,d]=new Intl.DateTimeFormat('sv-SE',{timeZone:x.s.tz}).format(x.at).split('-');
        return '<a href="'+esc(link(x.s.id).replace(/now$/,'h/'+y+'/'+m+'/'+d))+'">'+label+'</a>';
      }catch{return label}
    };
    const value=(l,x)=>esc((fmt[l.key]||String)(x.value));
    const notable=()=>{
      if(!data.wx.length)return '<p>No matching weather codes in reports received for this window.</p>';
      return table(['Reported condition','Airports'],data.wx.map(w=>[esc(w.label),w.stations.slice(0,category.value==='5'?10:3).map(x=>station(x.s)+' <small>· '+stamp(x)+' · '+esc(x.code)+'</small>').join('<br>')+(w.stations.length> (category.value==='5'?10:3)?'<br><small>'+w.stations.length+' reporting airports total</small>':'')]));
    };
    function render(){
      if(!data)return;
      const cat=+category.value;
      if(cat===-1){
        result.innerHTML=table(['Leader','Reading','Airport','Reported'],data.leaders.map(l=>{
          const x=l.top[0],i=categories.findIndex(([,ks])=>ks.includes(l.key));
          return ['<button type="button" class="linkbtn" data-nat-metric="'+i+'">'+l.label+'</button>',x?value(l,x):'–',x?station(x.s)+(l.tied>1?' <small>('+l.tied+' tied)</small>':''):'–',x?stamp(x):'–'];
        }))+'<h2>Notable weather</h2>'+notable();
      } else if(cat===5){result.innerHTML='<h2>Notable weather</h2>'+notable();}
      else result.innerHTML=data.leaders.filter(l=>categories[cat][1].includes(l.key)).map(l=>'<h2>'+l.label+'</h2>'+(l.top.length?table(['Rank','Reading','Airport','Reported'],l.top.map((x,i)=>[String(l.top.findIndex(v=>v.value===x.value)+1),value(l,x),station(x.s),stamp(x)]))+'<p class="pnote">'+l.n.toLocaleString()+' airports reported this measure'+(l.tied>1?' · '+l.tied+' tied for first':'')+'.</p>':'<p>No matching readings in this window.</p>')).join('');
    }
    result.addEventListener('click',e=>{const b=e.target.closest('[data-nat-metric]');if(b){category.value=b.dataset.natMetric;render();category.focus();}});
    area.addEventListener('change',()=>show());
    category.addEventListener('change',render);
    async function show(force=false){
      const run=++seq,win=hours, now=Date.now(), asOf=Math.floor(now/60000)*60000;
      const region=area.value,allowed=scope(stations,region),availableCount=new Set(allowed.map(s=>s.id)).size;
      const key=region+':'+win;
      data=cache.get(key);
      if(data)render();else result.innerHTML='';
      const coverage=r=>r.reporting.toLocaleString()+' of '+availableCount.toLocaleString()+' cataloged airports reported · '+r.count.toLocaleString()+' reports · as of '+clock.format(r.asOf);
      status.textContent=data?'Checking for new reports. Showing saved results: '+coverage(data):(win===24?'Loading a day of reports…':'Loading airport reports…');status.setAttribute('aria-busy','true');
      const usable=()=>el.isConnected&&seq===run;
      try{
        if(!availableCount)throw new Error('Airport catalog unavailable');
        const r=await cache.load(key,async()=>{
          let feed=feeds.get(win);
          if(force||!feed||now-feed.time>=180000){
            feed={time:now,asOf,text:getText(url(asOf,win),{timeout:55000,retries:0})};
            feeds.set(win,feed);
            feed.text.catch(()=>{if(feeds.get(win)===feed)feeds.delete(win)});
          }
          const raw=await feed.text;
          const {value,current}=rankings(raw,allowed,{asOf:feed.asOf,win,heat,chill,rank});
          if(!value.reporting){
            throw Error('empty');
          }
          if(current&&!cache.inFlight(region+':3'))cache.put(region+':3',current);
          return value;
        },{force});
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
    controls.forEach(b=>b.addEventListener('click',()=>{hours=+b.dataset.natWindow;controls.forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));});show();}));
    el.querySelector('[data-nat-refresh]').addEventListener('click',()=>show(true));
    show();
  }
  const api={mount,decode,url,scope,eligible,extras,rankings};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NationalExtremes=api;
})(globalThis);
