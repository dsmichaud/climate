(()=>{
'use strict';
const $=id=>document.getElementById(id),root='https://dsmichaud.github.io/climate/',data=root+'data/';
const paths={
 today:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0 M12 7v5l3 2',
 explore:'M3 3v18h18M6 15l5-6 4 3 6-8',
 records:'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 5 2 6 4 6m10-6h4c0 5-2 6-4 6m-5 3v6m-5 1h10',
 events:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4m-6 6 5 2.5-5 2.5z',
 more:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 cloud:'M6 18a4 4 0 1 1 1-8 6 6 0 0 1 12 2 3 3 0 1 1 0 6z',
 radar:'M12 12 21 3M21 10a9 9 0 1 1-7-7M17 12a5 5 0 1 1-5-5',
 alert:'M12 3 2 21h20zM12 10v4m0 3v.1',
 refresh:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',
 book:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v15',
 compare:'M3 7h18l-4-4M21 17H3l4 4',
 sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'
};
const icon=k=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const names={KPSM:'Portsmouth, NH',KDAW:'Rochester, NH',KCON:'Concord, NH',KMHT:'Manchester, NH',K1P1:'Plymouth, NH',KLEB:'Lebanon, NH',KPHX:'Phoenix, AZ',KBOS:'Boston, MA',KBOI:'Boise, ID',KMIA:'Miami, FL',KDEN:'Denver, CO',KMDW:'Chicago, IL',KGSP:'Greenville, SC',KMLB:'Melbourne, FL',KSFM:'Sanford, ME',KALB:'Albany, NY',KBVY:'Beverly, MA',KPWM:'Portland, ME',KBTV:'Burlington, VT'};
const nav={today:'Today',explore:'Explore',records:'Records',events:'Events',more:'More'};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const saved=(key,def)=>{try{return JSON.parse(localStorage.getItem('sc-design-'+key))??def}catch{return def}};
function save(key,v){try{localStorage.setItem('sc-design-'+key,JSON.stringify(v))}catch{}}
let manifest,station,page,tool,day,tz,serial=0,ctrl,favorites=saved('stars',[]),chart;
if(!Array.isArray(favorites))favorites=[];
const local=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(t);
const iso=t=>new Date(t).toISOString().slice(0,10),ymd=d=>new Date(d+'T12:00:00Z'),pretty=(d,opt={month:'long',day:'numeric'})=>ymd(d).toLocaleDateString('en-US',{timeZone:'UTC',...opt});
const hour=h=>(h%12||12)+(h<12?' AM':' PM'),round=x=>x==null?'—':Math.round(x),normal=x=>x==null?'—':+x.toFixed(1);
const st=()=>manifest.stations[station];
function routes(){
 const id=station,y=local(Date.now()).slice(0,4),path=k=>'#/'+id+'/1991-'+y+'/'+k;
 const [year,m,d]=day.split('-');
 const daily=path('h/'+year+'/'+(+m)+'/'+(+d));
 return {
 today:{
 now:['Detailed weather','Observations, forecast and radar',path('now'),'cloud'],
 hourly:['Hourly climate','Typical weather at this hour','?hourly='+id,'today']},
 explore:{
 history:['Day by day','Open the observations for a date',daily,'events'],
 hour:['Hourly climate','Typical conditions through the day','?hourly='+id,'today'],
 graphs:['Last 30 days','Recent weather in context',path('graphs'),'explore'],
 climate:['Climate normals','Monthly and annual averages',path('y'),'sun'],
 trends:['How is the climate changing?','Annual trends and variability',path('trends'),'explore'],
 compare:['Compare stations','Put two locations side by side','#/compare/1991-'+y+'/'+id,'compare'],
 coast:['Coast vs. inland','Explore sea breezes and temperature gaps','coast/?coast='+id+'&inland='+(id==='KMHT'?'KCON':'KMHT'),'compare'],
 calendar:['Climate calendar','See a full year at a glance',path('calendar'),'events'],
 patterns:['Explore conditions','Look for combinations of weather variables',path('explore'),'explore']},
 records:{
 records:['Station records','Daily and monthly extremes',path('records'),'records'],
 seasons:['Seasonal milestones','First freezes, last frosts and more','seasons/?station='+id,'events'],
 long:['Long-term records','Explore the wider historical record',path('longrec'),'book'],
 tables:['Monthly tables','Browse historical values',path('tables'),'events'],
 extremes:['Regional extremes','Compare recent highs and lows',path('extremes'),'compare'],
 rankings:['Climate rankings','Compare stations across North America','rankings/','records'],
 national:['U.S. leaderboard','Recent extremes nationwide','#/national','sun']},
 events:{
 library:['Event library','Browse historic storms and heat waves','events/library.html','book'],
 discover:['Discover events','Search by conditions and duration','events/?station='+id,'explore'],
 analogs:['Historical analogs','Find episodes that unfolded similarly','events/analogs.html?station='+id,'compare'],
 replay:['Storm replays','Watch observations, radar and satellite','stories/?station='+id,'events'],
 storm93:['Superstorm of 1993','Explore the original archive','storm1993/','book'],
 catalog:['Station catalog','Review episodes at this airport',path('events'),'pin'],
 unusual:['Unusual warmth','Hours at or above the 99th percentile','events/?preset=warm99&station='+id,'sun']},
 more:{
 comfort:['Outdoor comfort','Find comfortable times and places','comfort/?a='+id+'&b='+(id==='KMLB'?'KPSM':'KMLB'),'sun'],
 forecasts:['Forecast accuracy','Compare past forecasts with observations','forecast-history/?station='+id,'explore'],
 quality:['Data availability','Station coverage and quality checks',path('quality'),'book'],
 wind:['Wind resource','Explore local wind patterns',path('windres'),'explore'],
 minute:['One-minute wind','Inspect short-duration wind changes',path('wind1min'),'today'],
 work:['Work windows','Find suitable weather for outdoor work',path('work'),'events']}}
}
function go(p,k='',s=station,date=day){
 const hash='#'+[p,k,s,date].join('/');
 if(location.hash!==hash)location.hash=hash;else render()
}
function star(id){return '<button aria-label="Toggle favorite '+id+'" class="star '+(favorites.includes(id)?'active':'')+'" data-star="'+id+'" aria-pressed="'+favorites.includes(id)+'">'+(favorites.includes(id)?'★':'☆')+'</button>'}
function places(){
 const q=$('filter').value.toLowerCase().trim();
 const ids=Object.keys(manifest.stations).filter(k=>Object.hasOwn(names,k)&&(k+' '+names[k]+' '+manifest.stations[k].name).toLowerCase().includes(q));
 ids.sort((a,b)=>Number(favorites.includes(b))-Number(favorites.includes(a))||names[a].localeCompare(names[b]));
 $('places').innerHTML=ids.map(k=>'<div class="row"><button data-station="'+k+'"><b>'+k+'</b>'+names[k]+'<small>'+esc(manifest.stations[k].name)+'</small></button>'+star(k)+'</div>').join('')||'<p>No archived airport matches.</p>'
}
function tile(p,k,title){
 const [name,desc,,ico]=routes()[p][k];
 return '<button class="tool" data-page="'+p+'" data-tool="'+k+'">'+icon(ico)+'<span>'+(title||name)+'<small>'+desc+'</small></span><em>›</em></button>'
}
function mast(title){
 return '<div class="mast"><div><h1>'+title+'</h1>'+star(station)+'</div><span class="muted">'+(page==='today'?pretty(local(Date.now()).slice(0,10),{weekday:'long',day:'numeric',month:'long',year:'numeric'}):station+' · '+names[station])+'</span></div>'
}
function render(){
 serial++;ctrl?.abort();ctrl=new AbortController();chart=null;
 const [p,k,s,d]=location.hash.slice(1).split('/');
 page=Object.hasOwn(nav,p)?p:'today';
 station=Object.hasOwn(names,s)&&manifest.stations[s]?s:station;
 save('station',station);tz=st().tz;
 const today=local(Date.now()).slice(0,10);
 day=/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1991-01-01'&&d<=today&&Number.isFinite(+ymd(d))?d:today;
 const group=routes()[page];
 if(page==='events'&&k?.startsWith('story-')&&/^story-[a-z0-9]+$/.test(k)){
  const event=k.slice(6);
  group[k]=['Featured replay','',event==='storm93'?'storm1993/':'stories/?event='+event+'&station='+station,'events'];
 }
 tool=Object.hasOwn(group,k)?k:'';
 $('code').textContent=station;
 document.title=(tool?group[tool][0]:nav[page])+' · '+station+' · Station Climate';
 $('nav').innerHTML=Object.entries(nav).map(([a,b])=>'<button data-page="'+a+'" '+(page===a?'aria-current="page"':'')+'>'+icon(a==='today'?'sun':a)+b+'</button>').join('');
 const main=$('main');
 if(tool){
  const [title,,rel]=group[tool],url=new URL(rel,root).href;
  const selector='<select id="view" aria-label="View">'+Object.keys(group).map(a=>'<option value="'+a+'" '+(a===tool?'selected':'')+'>'+group[a][0]+'</option>').join('')+'</select>';
  const date=tool==='history'?'<input id="date" type="date" aria-label="Observation date" min="1991-01-01" max="'+today+'" value="'+day+'">':'';
  main.innerHTML='<div class="viewer"><button data-page="'+page+'">← '+nav[page]+'</button>'+selector+date+'<a target="_blank" rel="noopener" href="'+esc(url)+'">Open full page ↗</a></div><iframe title="'+title+'" src="'+esc(url)+'"></iframe>';
  $('view').onchange=e=>go(page,e.target.value);
  if(date)$('date').onchange=e=>{if(e.target.value&&e.target.validity.valid)go(page,tool,station,e.target.value)};
 }else if(page==='today')home(serial);
 else{
  main.innerHTML=mast(nav[page])+'<div class="tools">'+Object.keys(group).map(a=>tile(page,a)).join('')+'</div>'+(page==='more'?'<h2 class="section">Preferences</h2><button class="pill" id="favorites">Manage favorite airports</button>':'')+foot();
  if($('favorites'))$('favorites').onclick=pick
 }
 window.scrollTo(0,0)
}
function pick(){$('filter').value='';places();$('picker').showModal();$('filter').focus()}
$('close').onclick=()=>$('picker').close();$('filter').oninput=places;
$('picker').onclick=e=>{if(e.target===$('picker')&&e.clientX<$('picker').getBoundingClientRect().left)$('picker').close()};
$('location').insertAdjacentHTML('afterbegin',icon('pin'));
document.addEventListener('click',e=>{
 if(!manifest)return;
 const b=e.target.closest('button');if(!b)return;
 const {page:p,tool:k,station:s,star:id}=b.dataset;
 if(p)go(p,k||'');
 if(s){$('picker').close();go(page,tool,s,day)}
 if(id){
  favorites=favorites.includes(id)?favorites.filter(i=>i!==id):[...favorites,id];save('stars',favorites);
  document.querySelectorAll('[data-star="'+id+'"]').forEach(x=>x.outerHTML=star(id))
 }
});
function foot(){return '<div class="foot">Redesign preview &nbsp;·&nbsp; <a href="'+root+'" target="_blank" rel="noopener">Compare with the current site ↗</a></div>'}
function panorama(h){
 const night=h<6||h>=19;
 let seed=53;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 let mobile=innerWidth<560,x=mobile?875:840;
 const water=night?'#35708b':'#68a9bb',sky=night?'#102947':'#237395';
 let art='<svg class="scene" viewBox="0 0 1100 300" preserveAspectRatio="'+(mobile?'xMaxYMid slice':'none')+'" aria-hidden="true"><defs><linearGradient x1="0" y1="0" x2="0" y2="1" id="sky"><stop stop-color="'+sky+'"/><stop offset=".62" stop-color="'+(night?'#647da2':'#98d1da')+'"/><stop offset="1" stop-color="#ffd0a0"/></linearGradient><linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+water+'"/><stop offset="1" stop-color="#164158"/></linearGradient><path id="pine" d="M0 0l-4 11h2l-5 10h3l-6 12h8v6h4v-6h8L4 21h3L2 11h2Z"/></defs><rect width="1100" height="204" fill="url(#sky)"/>';
 if(night)for(let i=0;i<95;i++)art+='<circle cx="'+(450+rand()*650)+'" cy="'+rand()*135+'" r="'+(.45+rand())+'" fill="white" opacity="'+(.25+rand()*.7)+'"/>';
 if(mobile)x=1019;
 for(let r of [76,48,26])art+='<circle cx="'+x+'" cy="67" r="'+r+'" fill="'+(night?'#fff6db':'#ffe4a6')+'" opacity="'+(r===26?1:.09)+'"/>';
 for(let j=0;j<3;j++){
  let path='M0 215';
  for(let a=0;a<=1110;a+=15){
   const b=138+j*22+16*Math.sin((a+j*90)/41)+12*Math.cos(a/85+j*4)+rand()*6;
   path+='L'+a+' '+b.toFixed(1)
  }
  art+='<path fill="'+['#567790','#315974','#143e55'][j]+'" d="'+path+'V220H0Z"/>'
 }
 art+='<path fill="url(#water)" d="M0 191H1100V300H0Z"/>';
 for(let j=0;j<67;j++)art+='<path stroke="#ffebbd" opacity="'+(.07+rand()*.32)+'" d="M'+(x+rand()*85-53)+' '+(193+rand()*60)+'h'+(rand()*35+2)+'"/>';
 for(let i=0;i<150;i++){
  const a=450+i*4.5,scale=.12+rand()*.38+Math.max(0,(a-1030)/37);
  if(a>735&&a<1045)continue;
  art+='<use href="#pine" fill="#092c40" transform="translate('+a+' '+(216-37*scale)+') scale('+scale+')"/>'
 }
 return art+'<path fill="#092c40" d="M0 187L670 200 785 224 1100 243V300H0Z"/></svg>'
}
function home(id){
 const m=st();
 const quick=(k,desc,ico)=>'<button data-page="today" data-tool="'+k+'">'+icon(ico)+desc+'</button>';
 $('main').innerHTML=mast(names[station])+
 '<section class="hero">'+panorama(+local(Date.now()).slice(11,13))+'<div class="sky"><div class="byline" id="stamp">Checking '+station+' observations…</div><div class="reading"><div class="temp" id="temp">—</div><div><h2 id="weather">Station report</h2><p id="feel"></p></div></div><div class="delta" id="delta"></div></div><div class="numbers" id="numbers"></div></section>'+
 '<div class="quick">'+quick('now','Full forecast','cloud')+'<a href="https://radar.weather.gov/" target="_blank" rel="noopener">'+icon('radar')+'Radar ↗</a><a target="_blank" rel="noopener" href="'+'https://forecast.weather.gov/MapClick.php?lat='+m.lat+'&amp;lon='+m.lon+'">'+icon('alert')+'NWS alerts ↗</a><button id="reload">'+icon('refresh')+'Refresh</button></div>'+
 '<div class="grid"><section class="panel"><div class="row"><h2 id="chartTitle">How unusual is today?</h2><button class="link" data-page="explore" data-tool="hour">Hourly climate →</button></div><p class="muted" id="sub">Loading local temperature history…</p><div id="legend" class="leg"></div><canvas id="curve" aria-label="Temperature through the day in degrees Fahrenheit"></canvas><input id="scrub" type="range" min="0" max="23" aria-label="Local hour"><div id="detail" aria-live="polite"></div></section>'+
 '<section class="panel"><h2>On this day</h2><p class="muted" id="period">'+pretty(day)+' · Station history</p><div class="records" id="records">Loading daily readings…</div><div id="history"></div></section></div>'+
 '<section class="panel forecast" hidden id="forecast"><div class="row"><h2>Next five days</h2><small>Open-Meteo · Local forecast</small></div><div id="days"></div></section>'+
 '<h2 class="section">Explore your climate</h2><div class="tools">'+tile('records','seasons','When does winter begin?')+tile('explore','trends','How has the climate changed?')+tile('events','analogs','When was the weather similar?')+'</div>'+
 '<p class="foot">Airport reports from <a href="https://mesonet.agron.iastate.edu/" target="_blank" rel="noopener">Iowa Environmental Mesonet</a>. Local station time. Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Landscape is illustrative.</p>'+foot();
 $('reload').onclick=render;
 const s=station,t=local(Date.now()),date=t.slice(0,10),hr=+t.slice(11,13);
 const network=names[s].slice(-2)+'_ASOS';
 const obsURL='https://mesonet.agron.iastate.edu/json/current.py?network='+network+'&station='+s.slice(1);
 const base=data+s+'/',safe=fn=>v=>{if(serial===id)fn(v)};
 const normals=bytes(base+'hourly-1991-2020-'+Number(date.slice(5,7))+'.gzdata').then(b=>JSON.parse(new TextDecoder().decode(b)).rows.slice((+date.slice(8)-1)*24,+date.slice(8)*24)).catch(()=>null);
 const obs=read(obsURL).then(j=>{if(!j.last_ob?.utc_valid)throw Error();return j.last_ob}).catch(async()=>{
  if(id!==serial)return null;
  try{
   const year=manifest.eventThrough.slice(0,4);
   const lines=new TextDecoder().decode(await bytes(base+year+'.csv.gz')).trim().split('\n');
   const r=Object.fromEntries(lines[0].trim().split(',').map((k,i)=>[k,lines.at(-1).split(',')[i]]));
   if(!r.valid||!Number.isFinite(Date.parse(r.valid.replace(' ','T')+'Z')))return null;
   const num=k=>r[k]?.trim()&&Number.isFinite(+r[k])?+r[k]:null;
   return {archived:true,local_valid:r.valid,'airtemp[F]':num('tmpf'),'dewpointtemp[F]':num('dwpf'),'winddirection[deg]':num('drct'),'windspeed[kt]':num('sknt'),'visibility[mile]':num('vsby'),'skycover[code]':[1,2,3,4].map(i=>r['skyc'+i]?.trim()).filter(x=>x&&x!=='M')}
  }catch{return null}
 });
 const model=read('https://api.open-meteo.com/v1/forecast?latitude='+m.lat+'&longitude='+m.lon+'&hourly=temperature_2m&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&forecast_days=5&timezone='+encodeURIComponent(tz)).catch(()=>null);
 obs.then(safe(showObs));
 model.then(safe(showForecast));
 Promise.all([obs,normals]).then(safe(([o,n])=>anomaly(o,n,date)));
 normals.then(safe(n=>plot(n,null,hr,date)));
 Promise.all([normals,model]).then(safe(([n,f])=>plot(n,f,hr,date)));
 Promise.all(['high','low'].map(k=>bytes(base+'events-v2/'+k+'.gzdata').then(buf=>record(buf,date,k)).catch(()=>null))).then(safe(([hi,lo])=>{
  $('period').textContent=pretty(date)+' · Daily records since 1991';
  $('records').innerHTML=[hi,lo].map((r,i)=>'<div><small>'+(i?'Coldest low':'Warmest high')+'</small><strong>'+(r?normal(r.v)+'°F':'—')+'</strong><small>'+(r?r.y+' · '+r.n+' years':'No record')+'</small></div>').join('')
 }));
 read(root+'stories/events.json').then(safe(list=>{
  const dayOf=d=>Date.parse('2000'+d.slice(4))/86400000;
  const best=list.map(e=>({e,diff:Math.abs(dayOf(e.from)-dayOf(date))})).sort((a,b)=>Math.min(a.diff,366-a.diff)-Math.min(b.diff,366-b.diff))[0].e;
  $('history').innerHTML='<div class="eyebrow">This season in New England</div><p>'+esc(best.name)+' · '+pretty(best.from,{month:'short',day:'numeric',year:'numeric'})+'</p><button class="link" data-page="events" data-tool="story-'+best.id+'">Replay this event →</button>';
 })).catch(safe(()=>{$('history').innerHTML='<button class="link" data-page="records">Browse station records →</button>'}))
}
async function request(url){
 const signal=ctrl.signal,c=new AbortController(),timeout=setTimeout(()=>c.abort(),18000),stop=()=>c.abort();
 signal.addEventListener('abort',stop);
 try{
  const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.arrayBuffer()
 }finally{clearTimeout(timeout);signal.removeEventListener('abort',stop)}
}
async function read(url){return JSON.parse(new TextDecoder().decode(await request(url)))}
async function bytes(url){
 const b=await request(url);return new Uint8Array(b)[0]===31?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b
}
function record(buf,date,key){
 const view=new DataView(buf),lo=view.getInt32(0,true),scale=view.getUint32(4,true),n=view.getUint32(8,true),width=view.getUint8(12);
 const values=[];
 for(let y=1991;y<+date.slice(0,4);y++){
  const d=y+date.slice(4);if(iso(Date.parse(d))!==d)continue;
  const i=(Date.parse(d)-Date.UTC(1991,0,1))/86400000;if(i>=n)continue;
  const x=view['getUint'+width*8](13+i*width,true);
  if(x!==2**(width*8)-1)values.push({y,v:(lo+x*scale)/100})
 }
 if(!values.length)return null;
 return {...values.sort((a,b)=>key==='high'?b.v-a.v:a.v-b.v)[0],n:values.length}
}
function showObs(o){
 if(!o){$('stamp').textContent=station+' · No observation available';$('weather').textContent='Report unavailable';$('delta').textContent='Refresh to retry or open Full forecast.';return}
 const time=Date.parse(o.utc_valid),fresh=!o.archived&&Math.abs(Date.now()-time)<10800000;
 $('stamp').innerHTML=o.archived?station+' · Archived '+esc(o.local_valid)+' local':(fresh?'<span class="live"></span>':'')+station+' · '+(fresh?'Observed ':'Last report ')+esc(new Date(time).toLocaleString('en-US',{timeZone:tz,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}));
 $('temp').innerHTML=normal(o['airtemp[F]'])+'<sup>°F</sup>';
 const sky=(o['skycover[code]']||[]).filter(Boolean).at(-1),wx=(o.presentwx||[]).filter(Boolean);
 const desc={CLR:'Clear',SKC:'Clear',FEW:'Mostly clear',SCT:'Partly cloudy',BKN:'Mostly cloudy',OVC:'Overcast',VV:'Obscured sky',SN:'Snow',RA:'Rain',FG:'Fog',FZRA:'Freezing rain',BR:'Mist',DZ:'Drizzle',TSRA:'Thunderstorms'};
 $('weather').textContent=wx.length?wx.map(w=>(w[0]==='-'?'Light ':w[0]==='+'?'Heavy ':'')+(desc[w.replace(/^[-+]/,'')]||w)).join(' · '):desc[sky]||'Airport observation';
 const feels=o['feelslike[F]'];$('feel').textContent=feels==null?'':'Feels like '+round(feels)+'°F';
 const v=o['windspeed[kt]'],dir=o['winddirection[deg]'],compass='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')[Math.round(dir/22.5)%16];
 const metric=(k,u)=>o[k]==null?'—':normal(o[k])+u;
 $('numbers').innerHTML=[['Wind',v===0?'Calm':v==null?'—':(dir==null?'':compass+' ')+round(v*1.15078)+' mph'],['Dew point',metric('dewpointtemp[F]','°F')],['Visibility',metric('visibility[mile]',' mi')],['Sea-level pressure',fresh?metric('mslp[mb]',' hPa'):'—']].map(([l,x])=>'<div><small>'+l+'</small><strong>'+esc(x)+'</strong></div>').join('')
}
function anomaly(o,n,date){
 if(!o||o.archived||!n||o['airtemp[F]']==null||local(Date.parse(o.utc_valid)).slice(0,10)!==date)return;
 const h=+local(Date.parse(o.utc_valid)+1800000).slice(11,13);
 if(local(Date.parse(o.utc_valid)+1800000).slice(0,10)!==date)return;
 const r=n[h]?.[0];if(!r||r[0]<10)return;
 const d=o['airtemp[F]']-r[1];
 $('delta').textContent=Math.abs(d)<.5?'Near the '+hour(h)+' average':normal(Math.abs(d))+'°F '+(d<0?'below':'above')+' the '+hour(h)+' average · 1991–2020'
}
function showForecast(f){
 if(!f?.daily)return;
 const days=f.daily;
 $('forecast').hidden=false;
 $('days').innerHTML=days.time.map((d,i)=>{
  const c=days.weather_code[i],sky=c==null?'—':c===0?'Clear':c<3?'Partly cloudy':c===3?'Cloudy':c<50?'Fog':c<60?'Drizzle':c<70?'Rain':c<80?'Snow':c<85?'Showers':c<90?'Snow':'Storms';
  return '<div>'+pretty(d,{weekday:'short'})+'<b>'+round(days.temperature_2m_max[i])+'° / '+round(days.temperature_2m_min[i])+'°</b><small>'+sky+'</small></div>'
 }).join('')
}
function plot(norm,f,h,date){
 const c=$('curve'),slide=$('scrub'),series=Array(24).fill(null);
 if(f?.hourly)f.hourly.time.forEach((s,i)=>{if(s.slice(0,10)===date)series[+s.slice(11,13)]=f.hourly.temperature_2m[i]});
 const model=series.some(Number.isFinite);
 const rows=Array.from({length:24},(_,i)=>{const a=norm?.[i]?.[9];return [a?.[1],a?.[2],a?.[3],series[i]]});
 const a=rows.flat().filter(Number.isFinite);
 if(!a.length){$('sub').textContent='Hourly data unavailable.';c.hidden=slide.hidden=true;return}
 c.hidden=slide.hidden=false;
 $('chartTitle').textContent=model&&norm?'How unusual is today?':model?'Today’s forecast':'A typical '+pretty(date);
 $('sub').textContent='Hourly temperature · °F'+(norm?' · 1991–2020, ±7 calendar days':'');
 $('legend').innerHTML=(model?'<span>Forecast</span>':'')+(norm?'<span class="mid">Median</span><span class="band">Middle 80%</span>':'');
 const min=Math.floor(Math.min(...a)/5)*5-2,max=Math.ceil(Math.max(...a)/5)*5+2;
 slide.value=h;
 chart=()=>{
  const w=c.clientWidth,H=c.clientHeight,z=Math.min(devicePixelRatio||1,2),i=+slide.value;
  c.width=w*z;c.height=H*z;const g=c.getContext('2d');g.scale(z,z);
  const x=j=>31+(w-49)*j/23,y=t=>H-25-(H-39)*(t-min)/(max-min);
  g.font='11px system-ui';g.fillStyle='#526d78';g.textAlign='right';
  for(let j=0;j<=4;j++){
   const v=min+j*(max-min)/4;
   g.fillText(round(v)+'°',27,y(v)+4);g.strokeStyle='#e5ebea';g.beginPath();g.moveTo(31,y(v));g.lineTo(w-16,y(v));g.stroke()
  }
  g.textAlign='center';for(const j of [0,6,12,18,23])g.fillText(hour(j),x(j),H-5);
  if(norm)for(let j=1;j<24;j++){
   if(![rows[j-1][0],rows[j-1][2],rows[j][0],rows[j][2]].every(Number.isFinite))continue;
   g.fillStyle='#d9ebe9';g.beginPath();g.moveTo(x(j-1),y(rows[j-1][0]));g.lineTo(x(j),y(rows[j][0]));g.lineTo(x(j),y(rows[j][2]));g.lineTo(x(j-1),y(rows[j-1][2]));g.fill()
  }
  for(const k of [1,3]){
   g.beginPath();g.strokeStyle=k===1?'#78929c':'#007a72';g.lineWidth=k===1?1.6:3;g.setLineDash(k===1?[4,3]:[]);
   rows.forEach((r,j)=>{if(Number.isFinite(r[k]))g[Number.isFinite(rows[j-1]?.[k])?'lineTo':'moveTo'](x(j),y(r[k]))});g.stroke()
  }
  g.fillStyle='#184558';g.fillRect(x(i),9,1,H-32);
  const v=rows[i][model?3:1];if(v!=null){g.beginPath();g.arc(x(i),y(v),5,0,2*Math.PI);g.fill()}
  $('detail').textContent=hour(i)+(model?' · Forecast '+round(series[i])+'°':'')+(rows[i][0]!=null?' · Typical '+round(rows[i][0])+'° to '+round(rows[i][2])+'°':'');
  c.onpointerdown=e=>{slide.value=Math.round((e.offsetX-31)*23/(w-49));chart()}
 };
 slide.oninput=chart;chart()
}
async function init(){
 try{
  manifest=await read(data+'hourly.json');
  const id=saved('station','KPSM');
  station=Object.hasOwn(names,id)&&manifest.stations[id]?id:'KPSM';
  $('location').onclick=pick;
  window.addEventListener('hashchange',render);window.addEventListener('resize',()=>chart?.());
  render()
 }catch(e){$('main').innerHTML='<h2>Unable to open the station archive</h2><p>Check your connection and reload.</p>'+foot();console.error(e)}
}
ctrl=new AbortController();init();
})();
