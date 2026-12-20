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
function save(key,v){try{localStorage.setItem('sc-design-'+key,JSON.stringify(v))}catch{if($('storageWarning'))$('storageWarning').hidden=false}}
let manifest,station,page,tool,day,tz,serial=0,ctrl,favorites=saved('stars',[]),chart;
if(!Array.isArray(favorites))favorites=[];
const local=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(t);
const iso=t=>new Date(t).toISOString().slice(0,10),ymd=d=>new Date(d+'T12:00:00Z'),pretty=(d,opt={month:'long',day:'numeric'})=>ymd(d).toLocaleDateString('en-US',{timeZone:'UTC',...opt});
const hour=h=>(h%12||12)+(h<12?' AM':' PM'),round=x=>x==null?'—':Math.round(x),normal=x=>x==null?'—':+x.toFixed(1);
const st=()=>extras[station]||manifest.stations[station];
function routes(){
 const id=station,y=local(Date.now()).slice(0,4),path=k=>'#/'+id+'/1991-'+y+'/'+k;
 const [year,m,d]=day.split('-');
 const daily=path('h/'+year+'/'+(+m)+'/'+(+d));
 return {
 today:{
 now:['Seven-day forecast','Daily and hourly conditions',path('now'),'cloud'],
 hourly:['Hourly climate','Typical weather at this hour','?hourly='+id,'today']},
 explore:{
 history:['Day by day','Compare a date with the same day in other years',daily,'events'],
 hour:['Hourly climate','Typical conditions through the day','?hourly='+id,'today'],
 graphs:['Last 30 days','Recent weather in context',path('graphs'),'explore'],
 climate:['Climate averages','Monthly highs and lows',path('y'),'sun'],
 trends:['How is the climate changing?','Annual trends and variability',path('trends'),'explore'],
 compare:['Compare stations','Put two locations side by side','#/compare/1991-'+y+'/'+id,'compare'],
 coast:['Coast vs. inland','Explore sea breezes and temperature gaps','coast/?coast='+id+'&inland='+(id==='KMHT'?'KCON':'KMHT'),'compare'],
 calendar:['Climate calendar','See a full year at a glance',path('calendar'),'events'],
 patterns:['Historical Explorer','Rank dates, filter conditions and compare stations',path('explore'),'explore']},
 records:{
 records:['Station records','Four temperature extremes for a date',path('records'),'records'],
 seasons:['Seasonal milestones','First freezes, last frosts and more','seasons/?station='+id,'events'],
 long:['Long-term records','Explore the wider historical record',path('longrec'),'book'],
 tables:['Monthly records','Four extremes for each day of a month',path('tables'),'events'],
 extremes:['Regional extremes','Compare recent highs and lows',path('extremes'),'compare'],
 rankings:['Climate rankings','Compare stations across North America','rankings/','records'],
 national:['U.S. leaderboard','Recent extremes nationwide','#/national','sun']},
 events:{
 library:['Weather Time Machine','Search the event library or choose any date since 1991','events/library.html','book'],
 discover:['Discover events','Search by conditions and duration','events/?station='+id,'explore'],
 analogs:['Historical analogs','Find episodes that unfolded similarly','events/analogs.html?station='+id,'compare'],
 replay:['Replay a date','Step through station observations and open regional maps','stories/?station='+id,'events'],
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
const extras={},networks=new Map(),catalog=new Map();
let directory,selection=0,nearby=[],searchMessage='';
const available=id=>Object.hasOwn(manifest.stations,id)||Object.hasOwn(extras,id);
const onDemand=()=>!!extras[station];
async function airports(){
 if(!directory)directory=(async()=>{
  const html=await (await fetch(root)).text();
  const text=html.match(/id="stn-index">([\s\S]+?)<\/script>/)?.[1];
  for(const [net,rows] of Object.entries(JSON.parse(text).nets)){
   for(const [sid,name,region,lat,lon,,,end] of rows){
    if(end||!Number.isFinite(lat)||!Number.isFinite(lon)||!/^[A-Z0-9]{3,4}$/.test(sid))continue;
    const id=sid.length===3&&net.length===7?'K'+sid:sid;
    if(!catalog.has(id))catalog.set(id,{id,sid,name,net,region,lat,lon})
   }
  }
 })().catch(e=>{directory=null;throw e});
 await directory
}
async function stationNetwork(net){
 const url='https://mesonet.agron.iastate.edu/geojson/network.php?network='+net;
 try{return await read(url)}catch(err){
  if(ctrl.signal.aborted)throw err;
  return read(url)
 }
}
async function activate(id){
 if(available(id))return;
 await airports();const a=catalog.get(id);
 if(!a)throw Error('Airport not found');
 if(!networks.has(a.net))networks.set(a.net,stationNetwork(a.net).catch(e=>{networks.delete(a.net);throw e}));
 const j=await networks.get(a.net),zone=j.features.find(x=>x.id===a.sid)?.properties.tzname;
 if(!zone)throw Error('Station time zone unavailable');
 new Intl.DateTimeFormat('en',{timeZone:zone});
 extras[id]={...a,tz:zone};names[id]=a.name+', '+a.region
}
function places(){
 const q=$('filter').value.toLowerCase().trim(),words=q.split(/[ ,]+/).filter(Boolean);
 const items=new Map();
 for(const [id,m] of Object.entries(manifest.stations)){
  if(names[id])items.set(id,{...m,id,name:names[id],other:m.name})
 }
 for(const [id,a] of catalog)if(!items.has(id)&&(q||favorites.includes(id)))items.set(id,{...a,name:a.name+', '+a.region});
 const matches=[...items.values()].filter(a=>words.every(w=>[a.id,a.sid,a.name,a.other].join(' ').toLowerCase().includes(w)));
 const order=a=>(favorites.includes(a.id)?10:0)+(Object.hasOwn(manifest.stations,a.id)?3:0)+(q&&[a.id,a.sid].includes(q.toUpperCase())?30:0);
 matches.sort((a,b)=>order(b)-order(a)||a.name.localeCompare(b.name));
 const visible=nearby.length?nearby:matches.slice(0,30);
 $('places').innerHTML=(searchMessage?'<p class="muted">'+esc(searchMessage)+'</p>':'')+visible.map(a=>{
  const built=Object.hasOwn(manifest.stations,a.id);
  return '<div class="row"><button data-station="'+a.id+'"><b>'+a.id+'</b>'+esc(names[a.id]||a.name)+'<small>'+(a.distance!=null?a.distance+' mi · ':'')+(built?'Full archive':'On demand · weather & daily records')+'</small></button>'+star(a.id)+'</div>'
 }).join('')+(visible.length?'':'<p>No airport found. Try a city search or a station ID.</p>')
}
async function findCity(){
 const seq=++selection,query=$('filter').value.trim().split(','),term=query[0].trim();
 if(term.length<2){$('filter').focus();return}
 nearby=[];searchMessage='Finding cities…';places();
 try{
  const res=await fetch('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:term,count:60,language:'en',format:'json'}));
  const locations=(await res.json()).results||[];
  await airports();
  if(seq!==selection)return;
  const options=locations.filter(p=>['US','CA'].includes(p.country_code)&&p.feature_code?.startsWith('PPL')).map(p=>{
   const closest=[...catalog.values()].map(a=>({...a,distance:Math.round(Math.hypot((a.lat-p.latitude)*69,(a.lon-p.longitude)*69*Math.cos(p.latitude*Math.PI/180)))})).sort((a,b)=>a.distance-b.distance);
   return {p,closest}
  }).filter(({p,closest})=>!query[1]||[p.admin1,...closest.slice(0,5).map(a=>a.region)].some(r=>r?.toLowerCase()===query[1].trim().toLowerCase()));
  const show=({p,closest})=>{nearby=closest.slice(0,8);searchMessage='Nearest airports to '+p.name+', '+p.admin1+' · approximate distance';places()};
  if(options.length===1)return show(options[0]);
  searchMessage='';$('places').replaceChildren();
  if(!options.length){searchMessage='City not found. Try the city name without its state, or an airport ID.';places();return}
  for(const o of options.slice(0,18)){
   const b=document.createElement('button');b.className='cityChoice';b.textContent=[o.p.name,o.p.admin1,o.p.country_code].join(', ');b.onclick=()=>show(o);$('places').append(b)
  }
 }catch{if(seq===selection){searchMessage='City service unavailable. Search by airport name or code.';places()}}
}
function pickerInput(){
 selection++;nearby=[];searchMessage='';places();
 if(!catalog.size){
  searchMessage='Loading the airport directory…';places();
  const seq=selection;
  airports().then(()=>{if(selection===seq){searchMessage='';places()}}).catch(()=>{searchMessage='Airport directory unavailable. Showing archived stations.';places()})
 }
}
let pins=saved('views',[]);
if(!Array.isArray(pins))pins=[];
function pinButton(p,k){
 const key=p+'/'+k,active=pins.includes(key);
 return '<button class="pinView" data-pin="'+key+'" aria-pressed="'+active+'" aria-label="'+(active?'Remove ':'Save ')+esc(routes()[p][k][0])+(active?' from':' to')+' Home" title="'+(active?'Remove from Home':'Save to Home')+'"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-7-4-7 4Z" fill="'+(active?'currentColor':'none')+'"/></svg></button>'
}
function isNative(p,k){
 return ['today/now','today/hourly','explore/hour','explore/history','explore/patterns','records/records','records/tables','events/library','events/replay','explore/graphs','explore/climate'].includes(p+'/'+k)
}
function blocked(p,k){
 return onDemand()&&['explore/hour','today/hourly','explore/coast','events/discover','events/analogs','events/unusual','more/comfort','more/forecasts','records/seasons'].includes(p+'/'+k)
}
function tile(p,k,title){
 const [name,desc,rel,ico]=routes()[p][k],native=isNative(p,k),disabled=blocked(p,k);
 const start=disabled?'<button disabled':native?'<button data-page="'+p+'" data-tool="'+k+'"':'<a href="'+esc(new URL(rel,root).href)+'" target="_blank" rel="noopener"';
 return '<div class="card">'+start+' class="tool">'+icon(ico)+'<span>'+(title||name)+'<small>'+(disabled?'Requires a full archive':desc)+'</small></span><em>'+(native?'›':'↗')+'</em>'+(disabled||native?'</button>':'</a>')+pinButton(p,k)+'</div>'
}
// Personal settings live alongside the existing airport and shortcut lists.
const sections={shortcuts:'My shortcuts',workspaces:'Saved analyses',curvePanel:'Temperature chart',recordPanel:'On this day',forecast:'Seven-day forecast',ideas:'Explore your climate'};
let hiddenSections=new Set([].concat(saved('hidden',[])).filter(k=>Object.hasOwn(sections,k)));
let preferred=saved('preferred','');
const analyses=[].concat(saved('analyses',[])).filter(a=>a&&isNative(a.page,a.tool)&&/^[A-Z0-9]{3,4}$/.test(a.station)&&typeof a.name==='string'&&/^\d{4}-\d\d-\d\d$/.test(a.day));
function announce(msg){
 $('toast').textContent=msg;
 clearTimeout(togglePin.timer);togglePin.timer=setTimeout(()=>$('toast').textContent='',3000)
}
function layout(){
 if(!$('workspaces'))return;
 for(const id in sections)$(id).hidden=hiddenSections.has(id);
 const grid=$('curvePanel').parentElement;
 grid.hidden=$('curvePanel').hidden&&$('recordPanel').hidden;
 grid.style.gridTemplateColumns=$('curvePanel').hidden||$('recordPanel').hidden?'1fr':'';
 if(!$('curvePanel').hidden)chart?.()
}
function showSection(id){
 if(hiddenSections.delete(id)){save('hidden',[...hiddenSections]);layout()}
}
function arrange(){
 const list=$('arrange');
 if(!list)return;
 list.innerHTML=pins.map((key,i)=>{
  const [p,k]=key.split('/'),name=esc(routes()[p][k][0]);
  return '<div class="sortRow" data-pos="'+i+'"><span class="handle" aria-hidden="true">⠿</span><span>'+name+'</span>'+
    [-1,1].map(n=>'<button data-step="'+n+'" aria-label="Move '+name+(n<0?' up':' down')+'" '+(pins[i+n]?'':'disabled')+'>'+(n<0?'↑':'↓')+'</button>').join('')+'</div>'
 }).join('')||'<p class="muted">Bookmark a tool below to add a shortcut.</p>';
 function move(from,to){
  if(!pins[to]||from===to)return;
  pins.splice(to,0,pins.splice(from,1)[0]);save('views',pins);arrange();redrawPins()
 }
 list.onclick=e=>{
  const b=e.target.closest('[data-step]');if(!b)return;
  const i=+b.parentNode.dataset.pos,n=+b.dataset.step;
  move(i,i+n);
  list.children[i+n].querySelector('[data-step="'+(pins[i+2*n]?n:-n)+'"]').focus()
 };
 list.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||!e.target.matches('.handle'))return;
  const row=e.target.parentNode,from=+row.dataset.pos;
  let to=from;
  list.setPointerCapture(e.pointerId);row.classList.add('moving');
  list.onpointermove=ev=>{
   const hit=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.sortRow');
   if(!hit||!list.contains(hit))return;
   list.children[to].classList.remove('target');to=+hit.dataset.pos;
   hit.classList.toggle('target',to!==from)
  };
  list.onlostpointercapture=list.onpointercancel=list.onpointerup=ev=>{
   list.onpointermove=list.onpointerup=list.onpointercancel=list.onlostpointercapture=null;
   row.classList.remove('moving');list.children[to].classList.remove('target');
   if(ev.type==='pointerup')move(from,to)
  }
 }
}
function customize(){
 const ids=[...new Set([station,preferred,...favorites,...Object.keys(manifest.stations)])].filter(x=>typeof x==='string'&&/^[A-Z0-9]{3,4}$/.test(x));
 $('settings').innerHTML='<label for="preferred">Start at</label><select id="preferred"><option value="">Last airport viewed</option>'+
 ids.map(id=>'<option value="'+id+'">'+id+(names[id]?' · '+esc(names[id]):'')+'</option>').join('')+'</select>'+
 '<h3>Show on Today</h3>'+Object.entries(sections).map(([id,title])=>'<label class="switch"><input type="checkbox" data-section="'+id+'" '+(hiddenSections.has(id)?'':'checked')+'>'+title+'</label>').join('')+
 '<button class="link" id="orderPins">Organize shortcuts →</button><p class="muted">Changes save in this browser. Open a different airport first to add it to the list.</p>';
 $('preferred').value=preferred;
 $('preferred').onchange=e=>{preferred=e.target.value;save('preferred',preferred)};
 $('settings').onchange=e=>{
  const key=e.target.dataset.section;if(!key)return;
  if(e.target.checked)hiddenSections.delete(key);else hiddenSections.add(key);
  save('hidden',[...hiddenSections]);layout()
 };
 $('orderPins').onclick=()=>{$('personal').close();editPins()};
 $('personal').showModal()
}
function showAnalyses(){
 const box=$('workspaces');if(!box)return;
 box.innerHTML=analyses.length?'<h2 class="section">Saved analyses</h2><div class="tools">'+analyses.map((a,i)=>
  '<div class="card"><button class="tool" data-open="'+i+'">'+icon('book')+'<span>'+esc(a.name)+'<small>'+a.station+' · '+esc(routes()[a.page][a.tool][0])+(a.dated?' · '+a.day:'')+'</small></span></button><button class="remove" aria-label="Remove '+esc(a.name)+'" data-remove="'+i+'">×</button></div>').join('')+'</div>':'';
 box.onclick=async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.remove!==undefined){
   const i=+b.dataset.remove;
   if(confirm('Remove “'+analyses[i].name+'” from saved analyses?')){
    analyses.splice(i,1);save('analyses',analyses);showAnalyses()
   }
   return
  }
  const a=analyses[+b.dataset.open],id=serial;
  b.disabled=true;
  try{
   await activate(a.station);if(id!==serial)return;
   location.hash=[a.page,a.tool,a.station,a.day,a.id].join('/')
  }catch{b.disabled=false;announce('Airport unavailable. Try again.')}
 }
}
function analysisControls(id){
 if(id!==serial||blocked(page,tool)||$('again')||tool==='now')return;
 const fields=['kind','order','findEvent','hours','moisture','sortYears','metric','pace','position'];
 const a=analyses.find(x=>x.id===location.hash.split('/')[4]&&x.page===page&&x.tool===tool&&x.station===station&&x.day===day);
 if(a){
  for(const key of fields){
   const el=$(key);if(!el||!Object.hasOwn(a.values,key))continue;
   if(key==='position'&&a.values.reportTime){
    const index=JSON.parse(el.dataset.times).indexOf(a.values.reportTime);
    if(index<0){announce('Saved report unavailable');continue}
    el.value=index
   }else if(el.type==='checkbox')el.checked=a.values[key];else el.value=a.values[key];
   el.dispatchEvent(new Event(key==='findEvent'||key==='position'?'input':'change'))
  }
  const panel=$('content').querySelector('details');if(panel)panel.open=a.expanded;
  $('analysisName').textContent=a.name;
 }
 if(tool!=='patterns')$('saveAnalysis').hidden=false;
 $('saveAnalysis').onclick=()=>{
  const dated=!!$('date')||tool==='replay',title=tool==='patterns'?$('qField').selectedOptions[0].text+' · '+$('qMonth').selectedOptions[0].text:$('eventTitle')?.textContent||routes()[page][tool][0];
  $('analysisTitle').value=(a?.name||title+' · '+station+(dated?' · '+day:'')).slice(0,70);
  $('snapshot').textContent='Reopen '+station+(dated?' on '+day:'')+' with these settings and refreshed data.';
  $('nameForm').onsubmit=e=>{
   e.preventDefault();
   const name=$('analysisTitle').value.trim();if(!name)return;
   const values=tool==='patterns'?{...lastQuery.get(station)}:{};
   for(const key of fields){
    const el=$(key);if(el)values[key]=el.type==='checkbox'?el.checked:el.value
   }
   if($('position'))values.reportTime=JSON.parse($('position').dataset.times)[+$('position').value];
   const config={id:Date.now().toString(36),name,page,tool,station,day,dated,values,expanded:!!$('content').querySelector('details[open]')};
   analyses.unshift(config);save('analyses',analyses);showSection('workspaces');
   $('naming').close();$('analysisName').textContent=name;announce('Analysis saved to Today')
  };
  $('naming').showModal();$('analysisTitle').select()
 }
}

function pinned(){
 const tiles=pins.map(x=>typeof x==='string'?x.split('/'):[]).filter(([p,k])=>Object.hasOwn(nav,p)&&Object.hasOwn(routes()[p],k)).map(([p,k])=>tile(p,k));
 return tiles.length?'<div class="row section"><h2>My shortcuts</h2><button class="link" id="editPins">Edit</button></div><div class="tools">'+tiles.join('')+'</div>':''
}
function redrawPins(){
 const box=$('shortcuts');if(box){box.innerHTML=pinned();if($('editPins'))$('editPins').onclick=editPins}
}
function editPins(){
 const d=$('manage');arrange();$('choices').innerHTML=Object.keys(nav).map(p=>'<h3>'+nav[p]+'</h3>'+Object.entries(routes()[p]).map(([k,[title]])=>'<div class="row"><span>'+title+'</span>'+pinButton(p,k)+'</div>').join('')).join('');
 if(!d.open)d.showModal()
}
function togglePin(key){
 if(pins.includes(key))pins=pins.filter(x=>x!==key);else pins.push(key);
 save('views',pins);
 document.querySelectorAll('[data-pin="'+key+'"]').forEach(el=>el.outerHTML=pinButton(...key.split('/')));
 if(pins.includes(key))showSection('shortcuts');arrange();redrawPins();
 $('toast').textContent=pins.includes(key)?'Saved to Today':'Removed from Today';
 clearTimeout(togglePin.timer);togglePin.timer=setTimeout(()=>$('toast').textContent='',2200)
}

// Keep the first row short. Each remaining tool belongs to one named group.
const menus={
 explore:[['','patterns','history','graphs'],['Climate and calendars','climate','hour','calendar'],['Trends and comparisons','trends','compare','coast']],
 records:[['','records','tables','seasons'],['Long-term and regional records','long','extremes'],['National and international rankings','national','rankings']],
 events:[['','library','replay','discover'],['Station events and similar weather','catalog','analogs','unusual'],['Featured archive','storm93']],
 more:[['','comfort','forecasts','quality'],['Wind and work planning','wind','minute','work']]
};
function fold(label,body,count=''){
 return '<details class="fold"><summary>'+esc(label)+(count?'<span>'+count+'</span>':'')+'</summary>'+body+'</details>'
}
function directoryView(){
 const all=routes();
 const groups=menus[page].map(([label,...keys])=>{
  const grid='<div class="tools">'+keys.map(k=>tile(page,k)).join('')+'</div>';
  return label?fold(label,grid,keys.length):grid
 }).join('');
 $('main').innerHTML=mast(nav[page])+
 '<div class="toolSearch"><input type="search" id="toolSearch" aria-label="Search all tools" placeholder="Search all tools"><button class="link" id="clearSearch" hidden>Clear</button></div>'+
 '<div id="matches" hidden></div><div id="groups">'+groups+
 (page==='more'?'<h2 class="section">Preferences</h2><button class="pill" id="favorites">Manage favorite airports</button>':'')+
 '</div><p class="hint guide">Bookmark a card to save it to Today. ↗ opens a separate tool.</p>'+foot();
 if($('favorites'))$('favorites').onclick=pick;
 const input=$('toolSearch');
 function search(){
  const words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  $('groups').hidden=!!words.length;
  $('matches').hidden=$('clearSearch').hidden=!words.length;
  if(!words.length){$('matches').replaceChildren();return}
  let count=0;
  const results=Object.entries(all).map(([p,tools])=>{
   const keys=Object.keys(tools).filter(k=>{
    if(p==='today'&&k==='hourly')return false;
    const text=[nav[p],...tools[k].slice(0,2)].join(' ').toLowerCase();
    return words.every(w=>text.includes(w))
   });
   count+=keys.length;
   return keys.length?'<h2 class="section">'+nav[p]+'</h2><div class="tools">'+keys.map(k=>tile(p,k)).join('')+'</div>':''
  }).join('');
  $('matches').innerHTML='<p role="status" class="muted">'+(count?count+' matching tool'+(count===1?'':'s'):'No tools found. Try “wind” or “records”.')+'</p>'+results
 }
 input.oninput=search;
 $('clearSearch').onclick=()=>{input.value='';search();input.focus()}
}

function mast(title){
 return '<div class="mast"><div><h1>'+esc(title)+'</h1>'+star(station)+'</div><span class="muted">'+(page==='today'?pretty(local(Date.now()).slice(0,10),{weekday:'long',day:'numeric',month:'long',year:'numeric'}):station+' · '+esc(names[station]))+'</span></div>'
}
function render(){
 serial++;ctrl?.abort();ctrl=new AbortController();chart=null;
 const [p,k,s,d]=location.hash.slice(1).split('/');
 page=Object.hasOwn(nav,p)?p:'today';
 station=available(s)?s:station;
 save('station',station);tz=st().tz;
 const today=local(Date.now()).slice(0,10);
 day=page!=='today'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1991-01-01'&&d<=today&&Number.isFinite(+ymd(d))?d:today;
 const group=routes()[page];
 if(serial===1){const all=routes();pins=pins.filter(x=>{if(typeof x!=="string")return false;const [p,k,...rest]=x.split("/");return !rest.length&&Object.hasOwn(nav,p)&&Object.hasOwn(all[p],k)})}
 tool=Object.hasOwn(group,k)?k:'';
 $('code').textContent=station;
 document.title=(tool?group[tool][0]:nav[page])+' · '+station+' · Station Climate';
 $('nav').innerHTML=Object.entries(nav).map(([a,b])=>'<button data-page="'+a+'" '+(page===a?'aria-current="page"':'')+'>'+icon(a==='today'?'sun':a)+b+'</button>').join('');
 const main=$('main');
 if(tool){
  if(isNative(page,tool)){const id=serial;nativeView(id).then(()=>analysisControls(id))}
  else main.innerHTML=mast(group[tool][0])+'<div class="tools">'+tile(page,tool)+'</div>'+foot();
 }else if(page==='today')home(serial);
 else directoryView();
 window.scrollTo(0,0)
}
function pick(){$('filter').value='';pickerInput();$('picker').showModal();$('filter').focus()}
$('close').onclick=()=>$('picker').close();$('filter').oninput=pickerInput;
$('findCity').onclick=findCity;
$('filter').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();findCity()}};
$('cancelName').onclick=()=>$('naming').close();
$('done').onclick=()=>$('manage').close();
$('picker').onclick=e=>{if(e.target===$('picker')&&e.clientX<$('picker').getBoundingClientRect().left)$('picker').close()};
$('location').insertAdjacentHTML('afterbegin',icon('pin'));
document.addEventListener('click',async e=>{
 if(!manifest)return;
 const b=e.target.closest('button');if(!b)return;
 const {page:p,tool:k,station:s,star:id}=b.dataset;
 if(b.dataset.compareDay){go('explore','history',station,b.dataset.compareDay);return}
 if(b.dataset.clock&&b.dataset.clock!=='daily'){
  location.hash=['events','replay',station,b.dataset.travel,'',b.dataset.clock,b.dataset.measure].join('/');return
 }
 if(b.dataset.travel){go('events','replay',station,b.dataset.travel);return}
 if(p)go(p,k||'');
 if(b.dataset.pin){togglePin(b.dataset.pin);return}
 if(s){
  const seq=++selection;b.disabled=true;
  try{
   await activate(s);if(seq!==selection||!$('picker').open)return;
   $('picker').close();go(page,tool,s,day)
  }catch{searchMessage='Could not load airport details. Please retry.';places()}
 }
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
 $('main').innerHTML=mast(names[station])+(onDemand()?'<p class="hint">On demand · Live reports and daily records where available. Hourly climate tools require a full archive.</p>':'')+
 '<section class="hero">'+panorama(+local(Date.now()).slice(11,13))+'<div class="sky"><div class="byline" id="stamp">Checking '+station+' observations…</div><div class="reading"><div class="temp" id="temp">—</div><div id="currentIcon"></div><div><h2 id="weather">Station report</h2><p id="feel"></p></div></div><div class="delta" id="delta"></div></div><div class="numbers" id="numbers"></div></section>'+
 '<div class="quick">'+quick('now','Full forecast','cloud')+'<a href="https://radar.weather.gov/" target="_blank" rel="noopener">'+icon('radar')+'Radar ↗</a><a target="_blank" rel="noopener" href="'+'https://forecast.weather.gov/MapClick.php?lat='+m.lat+'&amp;lon='+m.lon+'">'+icon('alert')+'NWS alerts ↗</a><button id="reload">'+icon('refresh')+'Refresh</button></div>'+
 '<div id="shortcuts"></div><div id="workspaces"></div><div class="grid"><section id="curvePanel" class="panel"><div class="row"><h2 id="chartTitle">How unusual is today?</h2>'+(onDemand()?'':'<button class="link" data-page="explore" data-tool="hour">Hourly climate →</button>')+'</div><p class="muted" id="sub">Loading local temperature history…</p><div id="legend" class="leg"></div><canvas id="curve" aria-label="Temperature through the day in degrees Fahrenheit"></canvas><input id="scrub" type="range" min="0" max="23" aria-label="Local hour"><div id="detail" aria-live="polite"></div></section>'+
 '<section id="recordPanel" class="panel"><h2>On this day</h2><p class="muted" id="period">'+pretty(day)+' · Station history</p><div class="records" id="records">Loading daily readings…</div><button class="link" data-page="records" data-tool="records">Browse all four records →</button><div id="history"></div></section></div>'+
 forecastPanel()+
 '<div id="ideas"><h2 class="section">Explore your climate</h2><div class="tools">'+tile('records','seasons','When does winter begin?')+tile('explore','trends','How has the climate changed?')+tile('events','analogs','When was the weather similar?')+'</div></div>'+
 '<p class="foot">Airport reports from <a href="https://mesonet.agron.iastate.edu/" target="_blank" rel="noopener">Iowa Environmental Mesonet</a>. Local station time. Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Landscape is illustrative.</p>'+foot();
 $('main').querySelector('.mast').insertAdjacentHTML('afterend','<button id="customize" class="link">Customize Today</button>');
 redrawPins();showAnalyses();layout();$('customize').onclick=customize;
 $('reload').onclick=render;
 const s=station,t=local(Date.now()),date=t.slice(0,10),hr=+t.slice(11,13);
 const network=m.net||names[s].slice(-2)+'_ASOS';
 const obsURL='https://mesonet.agron.iastate.edu/json/current.py?network='+network+'&station='+(m.sid||s.slice(1));
 const base=data+s+'/',safe=fn=>v=>{if(serial===id)fn(v)};
 const normals=onDemand()?Promise.resolve(null):bytes(base+'hourly-1991-2020-'+Number(date.slice(5,7))+'.gzdata').then(b=>JSON.parse(new TextDecoder().decode(b)).rows.slice((+date.slice(8)-1)*24,+date.slice(8)*24)).catch(()=>null);
 const obs=read(obsURL).then(j=>{if(!j.last_ob?.utc_valid)throw Error();return j.last_ob}).catch(async()=>{
  if(id!==serial||onDemand())return null;
  try{
   const year=manifest.eventThrough.slice(0,4);
   const lines=new TextDecoder().decode(await bytes(base+year+'.csv.gz')).trim().split('\n');
   const r=Object.fromEntries(lines[0].trim().split(',').map((k,i)=>[k,lines.at(-1).split(',')[i]]));
   if(!r.valid||!Number.isFinite(Date.parse(r.valid.replace(' ','T')+'Z')))return null;
   const num=k=>r[k]?.trim()&&Number.isFinite(+r[k])?+r[k]:null;
   return {archived:true,local_valid:r.valid,'airtemp[F]':num('tmpf'),'dewpointtemp[F]':num('dwpf'),'winddirection[deg]':num('drct'),'windspeed[kt]':num('sknt'),'visibility[mile]':num('vsby'),'skycover[code]':[1,2,3,4].map(i=>r['skyc'+i]?.trim()).filter(x=>x&&x!=='M')}
  }catch{return null}
 });
 const model=read(modelURL(m)).catch(()=>null);
 obs.then(safe(showObs));
 model.then(safe(showForecast));
 Promise.all([obs,normals]).then(safe(([o,n])=>anomaly(o,n,date)));
 normals.then(safe(n=>plot(n,null,hr,date)));
 Promise.all([normals,model]).then(safe(([n,f])=>plot(n,f,hr,date)));
 loadDaily().then(safe(map=>recordsAtHome(map,date))).catch(safe(()=>{$('records').textContent='Daily records unavailable.'}));
 read(root+'stories/events.json').then(safe(list=>{
  const dayOf=d=>Date.parse('2000'+d.slice(4))/86400000;
  const best=list.map(e=>({e,diff:Math.abs(dayOf(e.from)-dayOf(date))})).sort((a,b)=>Math.min(a.diff,366-a.diff)-Math.min(b.diff,366-b.diff))[0].e;
  $('history').innerHTML='<div class="eyebrow">This season in New England</div><p>'+esc(best.name)+' · '+pretty(best.from,{month:'short',day:'numeric',year:'numeric'})+'</p><button class="link" data-travel="'+best.from+'">Replay this event →</button>';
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
const dailyCache=new Map();
async function loadDaily(){
 const key=station,year=+local(Date.now()).slice(0,4),s=st(),out=new Map();
 if(dailyCache.has(key))return dailyCache.get(key);
 if(onDemand()){
  const url='https://mesonet.agron.iastate.edu/cgi-bin/request/daily.py?network='+s.net+'&stations='+s.sid+'&sts=1991-01-01&ets='+year+'-12-31&var=max_temp_f,min_temp_f&format=csv';
  const csv=new TextDecoder().decode(await request(url));
  for(const row of csv.split('\n')){
   const [,date,hi,lo]=row.split(',');
   if(!/^\d{4}-\d\d-\d\d$/.test(date))continue;
   const value=x=>x?.trim()&&+x>-90&&+x<140?+x:null;
   if(value(hi)!=null&&value(lo)!=null&&+lo>+hi)continue;
   out.set(date,[value(hi),value(lo)])
  }
 }else{
  const arrays=await Promise.all(['high','low'].map(k=>bytes(data+key+'/events-v2/'+k+'.gzdata')));
  arrays.forEach((buf,idx)=>{
   const nums=unpackColumn(buf);
   for(let i=0;i<nums.length;i++){
    if(!Number.isFinite(nums[i]))continue;
    const d=iso(Date.UTC(1991,0,1)+i*86400000);
    if(!out.has(d))out.set(d,[null,null]);
    out.get(d)[idx]=nums[i]
   }
  })
 }
 if(!out.size)throw Error('No readings');
 if(dailyCache.size>=5)dailyCache.delete(dailyCache.keys().next().value);
 dailyCache.set(key,out);return out
}
const extremes=['Warmest high','Coldest high','Warmest low','Coldest low'];
function recordSet(map,mmdd){
 const yr=+local(Date.now()).slice(0,4),cols=[[],[]];
 for(const [d,row] of map){
  if(!d.slice(5).startsWith(mmdd)||+d.slice(0,4)>=yr)continue;
  row.forEach((v,i)=>{if(Number.isFinite(v))cols[i].push({v,d})})
 }
 return extremes.map((label,i)=>{
  const col=cols[i>>1],sign=i%2?-1:1;
  const best=col.reduce((a,b)=>!a||sign*b.v>sign*a.v?b:a,null);
  return best?{...best,ties:col.filter(x=>x.v===best.v).length,n:col.length}:null
 })
}
function four(list){
 return list.map((r,i)=>'<div class="'+(i%2?'cool':'warm')+'"><small>'+extremes[i]+'</small><strong>'+(r?round(r.v)+'°F':'—')+'</strong><small>'+(r?r.d.slice(0,4)+(r.ties>1?' + '+(r.ties-1)+' tied':'')+' · '+r.n+' yrs':'No data')+'</small></div>').join('')
}
function recordsAtHome(map,date){
 $('period').textContent=pretty(date)+' · Available years since 1991';
 $('records').innerHTML=four(recordSet(map,date.slice(5)))
}
function table(head,rows){
 return '<div class="scroll"><table><thead><tr>'+head.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
const deg=v=>v==null?'—':round(v)+'°';
// Archive CSV times are local wall times. Keep them as strings, including repeated hours.
const yearCache=new Map();
let catalogCache,libraryFilters=null;
async function eventList(){
 if(!catalogCache)catalogCache=await read(root+'stories/events.json');
 return catalogCache
}
async function stationReports(from,to){
 const year=from.slice(0,4),url=data+station+'/'+year+'.csv.gz';
 if(!yearCache.has(url)){
  const text=new TextDecoder().decode(await bytes(url));
  if(!text.startsWith('station,valid,'))throw Error('Invalid observation archive');
  if(yearCache.size>=3)yearCache.delete(yearCache.keys().next().value);
  yearCache.set(url,text)
 }
 const lines=yearCache.get(url).split('\n'),keys=lines.shift().trim().split(',');
 const rows=[];
 for(const line of lines){
  const date=line.slice(line.indexOf(',')+1,line.indexOf(',')+11);
  if(date<from||date>to)continue;
  const cells=line.split(','),get=k=>cells[keys.indexOf(k)]?.trim()||'';
  const num=k=>get(k)&&Number.isFinite(+get(k))?+get(k):null;
  const time=get('valid').slice(0,16);
  if(!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(time))continue;
  const w=num('sknt'),g=num('gust');
  rows.push({time,t:num('tmpf'),dew:num('dwpf'),p:num('mslp'),v:num('vsby'),w,
   g:g>100||(g>60&&g>3*(w||0))?null:g,dir:num('drct'),wx:get('wxcodes')})
 }
 return rows.sort((a,b)=>a.time.localeCompare(b.time))
}
function reportTime(time){
 const h=+time.slice(11,13);
 return pretty(time.slice(0,10),{month:'short',day:'numeric'})+' · '+(h%12||12)+time.slice(13,16)+(h<12?' AM':' PM')
}
function describeWx(code){
 if(!code||code==='M')return '';
 const labels={FZRA:'Freezing rain',FZDZ:'Freezing drizzle',SN:'Snow',BLSN:'Blowing snow',RA:'Rain',DZ:'Drizzle',PL:'Ice pellets',IP:'Ice pellets',TSRA:'Thunderstorm',TS:'Thunder',FG:'Fog',BR:'Mist',SHRA:'Rain showers',SHSN:'Snow showers',HZ:'Haze'};
 return code.split(/\s+/).map(c=>{
  const label=labels[c.replace(/^[-+]/,'')];
  return label?(c[0]==='+'?'Heavy ':c[0]==='-'?'Light ':'')+label:c
 }).join(' · ')
}
function replayHeader(date){
 return '<form class="jump" id="jump"><label for="when">Travel to a date</label><input id="when" type="date" min="1991-01-01" max="'+local(Date.now()).slice(0,10)+'" value="'+date+'" required><button class="pill">Go</button></form>'
}
function bindJump(){
 $('jump').onsubmit=e=>{e.preventDefault();go('events','replay',station,$('when').value)}
}
function ticker(rows,event,id){
 const spot=$('screen');
 const values={t:['Temperature','°F'],p:['Pressure',' hPa'],w:['Wind',' mph'],v:['Visibility',' mi'],g:['Gust',' mph'],dew:['Dew point','°F']};
 const show=(r,k)=>r[k]==null?'—':(['t','dew'].includes(k)?round(r[k]):['w','g'].includes(k)?round(r[k]*1.15078):r[k])+values[k][1];
 const summary=[['t',1,'High'],['t',-1,'Low'],['g',1,'Top gust'],['p',-1,'Lowest pressure'],['v',-1,'Lowest visibility']];
 const peaks=summary.map(([key,sign,name])=>{
  let best=-1;
  rows.forEach((r,i)=>{if(r[key]!=null&&(best<0||r[key]*sign>rows[best][key]*sign))best=i});
  return best<0?'':'<button data-jump="'+best+'" data-metric="'+key+'">'+name+'<strong>'+show(rows[best],key)+'</strong><small>'+reportTime(rows[best].time)+'</small></button>'
 }).join('');
 const keys=Object.keys(values).filter(k=>rows.some(r=>r[k]!=null));
 if(!keys.length){spot.textContent='No usable measurements for this window.';return}
 spot.innerHTML='<div class="film"><div class="row"><span>'+station+' · Local time</span><b id="stampTime"></b></div><div id="frame"></div>'+
 '<div class="row"><select id="metric" aria-label="Plot measurement">'+keys.map(k=>'<option value="'+k+'">'+values[k][0]+'</option>').join('')+'</select><span id="reading"></span></div>'+
 '<svg id="trace" viewBox="0 0 600 116" preserveAspectRatio="none" aria-hidden="true"></svg>'+
 '<div class="scale"><span>'+pretty(rows[0].time.slice(0,10),{month:'short',day:'numeric'})+'</span><span id="bounds"></span><span>'+pretty(rows.at(-1).time.slice(0,10),{month:'short',day:'numeric'})+'</span></div><input id="position" type="range" min="0" max="'+(rows.length-1)+'" value="0" aria-label="Station observation">'+
 '<div class="transport"><button id="prevReport" aria-label="Previous report">‹</button><button id="run">▶︎ Play</button><button id="nextReport" aria-label="Next report">›</button><select id="pace" aria-label="Playback speed"><option value="1300">½×</option><option value="650" selected>1×</option><option value="260">2.5×</option></select></div></div>'+
 '<p class="muted" id="count"></p><h3>Jump to an observed extreme</h3><div class="peaks">'+peaks+'</div>'+
 '<p class="muted">Each step shows one station report. Intervals vary and gaps are skipped. Extremes cover available reports only.</p>';
 const slider=$('position'),metric=$('metric'),run=$('run');
 const first=rows.findIndex(r=>r.time.slice(0,10)>=day);
 slider.dataset.times=JSON.stringify(rows.map(r=>r.time));
 slider.value=Math.max(0,first);
 const [, , , , ,clock,measure]=location.hash.split('/');
 if(keys.includes(event?.field))metric.value=event.field;
 if(clock&&/^([0-9]|1[0-9]|2[0-3])$/.test(clock)){
  const target=Date.parse(day)+Number(clock)*3600000;
  let nearest=Infinity;
  rows.forEach((r,i)=>{
   const gap=Math.abs(Date.parse(r.time.replace(' ','T')+'Z')-target);
   if(gap<nearest){slider.value=i;nearest=gap}
  });
  const plotted={T:'t',Td:'dew',W:'w',G:'g',V:'v',SLP:'p'}[measure];
  if(keys.includes(plotted))metric.value=plotted;
  if(nearest>1800000)spot.insertAdjacentHTML('afterbegin','<p>No report within 30 minutes. Showing the closest available observation in this window.</p>')
 }
 let timer;
 const stop=()=>{clearInterval(timer);timer=null;run.textContent='▶︎ Play'};
 ctrl.signal.addEventListener('abort',stop,{once:true});
 function paint(){
  const k=metric.value,nums=rows.map(r=>r[k]).filter(Number.isFinite),lo=Math.min(...nums),hi=Math.max(...nums);
  const idx=+slider.value,r=rows[idx],wx=describeWx(r.wx);
  const reportDay=r.time.slice(0,10);
  $('compareDay').dataset.compareDay=reportDay;
  $('compareDay').textContent='Compare '+pretty(reportDay)+' across years →';
  $('bounds').textContent=show({[k]:lo},k)+' – '+show({[k]:hi},k);
  $('stampTime').textContent=reportTime(r.time);
  const dir=r.w>0&&r.dir!=null?'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')[Math.round(r.dir/22.5)%16]+' ':'';
  $('frame').innerHTML='<div><strong>'+show(r,'t')+'</strong> '+esc(wx)+'</div><div class="frameStats">'+['dew','w','g','p','v'].map(key=>'<span>'+values[key][0]+'<b>'+(key==='w'?dir:'')+show(r,key)+'</b></span>').join('')+'</div>';
  $('reading').textContent=show(r,k);
  $('count').textContent='Report '+(idx+1)+' of '+rows.length+' · '+r.time.slice(0,10)+' · '+tz;
  slider.setAttribute('aria-valuetext',r.time+' · '+show(r,k));
  const x=i=>6+588*i/Math.max(1,rows.length-1);
  const dots=rows.map((p,i)=>p[k]==null?'':'<circle cx="'+x(i)+'" cy="'+(hi===lo?58:107-98*(p[k]-lo)/(hi-lo))+'" r="'+(i===idx?6:3)+'" fill="'+(i===idx?'#ffca70':'#85dfd2')+'"/>').join('');
  $('trace').innerHTML='<path d="M'+x(idx)+' 0v116" stroke="#ffca70" stroke-width="2"/>'+dots;
  $('prevReport').disabled=!idx;$('nextReport').disabled=idx===rows.length-1;
  run.disabled=rows.length===1;
  if(idx===rows.length-1)stop()
 }
 const step=n=>{slider.value=+slider.value+n;paint()};
 function start(){
  if(+slider.value===rows.length-1){slider.value=0;paint()}
  run.textContent='Ⅱ Pause';timer=setInterval(()=>{if(id!==serial)stop();else step(1)},+$('pace').value)
 }
 run.onclick=()=>timer?stop():start();
 $('pace').onchange=()=>{if(timer){stop();start()}};
 $('prevReport').onclick=()=>{stop();step(-1)};
 $('nextReport').onclick=()=>{stop();step(1)};
 slider.oninput=()=>{stop();paint()};metric.onchange=paint;
 $('trace').onclick=e=>{
  const rect=$('trace').getBoundingClientRect();
  slider.value=Math.round(((e.clientX-rect.left)/rect.width*600-6)/588*(rows.length-1));
  slider.oninput()
 };
 spot.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{
  stop();metric.value=b.dataset.metric;slider.value=b.dataset.jump;paint();$('stampTime').scrollIntoView({block:'center'})
 });
 $('saveAnalysis').addEventListener('click',stop);
 paint()
}
async function timeMachine(box,id){
 const list=await eventList().catch(()=>[]);
 if(id!==serial)return;
 const e=list.find(x=>x.from<=day&&day<=x.to),from=e?.from||day,to=e?.to||day;
 const regional=['KPSM','KDAW','KCON','KMHT','K1P1','KLEB','KBTV','KALB','KSFM','KPWM','KBVY','KBOS'].includes(station);
 const params=new URLSearchParams({event:e?.id||'custom',from,to,station:regional?station:'KPSM'});
 const link=root+(e?.id==='storm93'?'storm1993/':'stories/?'+params);
 const title=e?.name||pretty(day,{month:'long',year:'numeric',day:'numeric'});
 box.innerHTML='<button class="link" data-page="events" data-tool="library">← Event library</button>'+replayHeader(day)+
 '<div class="eyebrow">'+esc(e?.category||'Station history')+' · '+from+(to===from?'':' – '+to)+'</div><h2 id="eventTitle">'+esc(title)+'</h2>'+
 (e?'<p>'+esc(e.text)+'</p>':'<p class="muted">'+(list.length?'Showing a single day at '+station+'.':'Event catalog unavailable. Showing one day.')+'</p>')+
 '<div id="screen" aria-busy="true">Loading '+station+' observations…</div>'+
 '<div class="replayLinks"><a class="pill" href="'+esc(link)+'" target="_blank" rel="noopener">'+(e?.id==='storm93'?'Original Superstorm replay':'New England map replay')+' ↗</a>'+
 '<button class="link" data-compare-day="'+day+'" id="compareDay">Compare this date across years →</button></div>'+
 (!regional?'<p class="muted">The separate map covers New England and nearby airports.</p>':'')+
 (e?'<p><a target="_blank" rel="noopener" href="'+esc(e.source)+'">'+esc(e.credit)+' ↗</a></p><div id="bulletins"></div>':'')+
 '<p class="muted">Station observations from Iowa Environmental Mesonet. Regional stories may describe other locations.</p>';
 bindJump();
 if(e&&['bob','blizzard96','ice98','march01','ice08','feb13'].includes(e.id)){
  read(root+'stories/briefings.json').then(b=>{
   if(id!==serial)return;
   const reports=b[e.id].filter(k=>b.texts[k]);
   if(reports.length)$('bulletins').innerHTML=fold('Original weather bulletins',reports.map(k=>'<h3>'+esc(k.slice(0,4)+'-'+k.slice(4,6)+'-'+k.slice(6,8)+' · '+k.slice(8,10)+':'+k.slice(10,12)+' UTC · '+k.split('-').at(-1))+'</h3><pre>'+esc(b.texts[k])+'</pre>').join(''),reports.length)
  }).catch(()=>{})
 }
 let rows=[];
 if(!onDemand()){
  try{
   for(let y=+from.slice(0,4);y<=+to.slice(0,4);y++){
    rows.push(...await stationReports(y===+from.slice(0,4)?from:y+'-01-01',to));
    if(id!==serial)return
   }
  }catch{rows=[]}
 }
 if(id!==serial)return;
 $('screen').removeAttribute('aria-busy');
 if(rows.length){ticker(rows,e,id);return}
 $('screen').innerHTML='<p>'+(onDemand()?'This airport has daily coverage only.':'No station reports loaded. Check coverage or retry.')+'</p><button class="link" id="retryTime">Retry</button><div id="dailyReport"></div>';
 $('retryTime').onclick=render;
 $('retryTime').hidden=onDemand();
 const alternatives=[...new Set((e?.peaks||[]).map(row=>row[0]))].filter(code=>code!==station&&Object.hasOwn(manifest.stations,code));
 if(alternatives.length){
  $('screen').insertAdjacentHTML('beforeend','<p>Replay this event at another reporting station</p><div class="replayLinks">'+alternatives.map(code=>'<button class="pill" data-alternate="'+code+'">'+esc(names[code]||code)+' · '+code+'</button>').join('')+'</div>');
  $('screen').querySelectorAll('[data-alternate]').forEach(b=>b.onclick=()=>go('events','replay',b.dataset.alternate,day))
 }
 const daily=await loadDaily().catch(()=>null);if(id!==serial)return;
 const subset=daily?[...daily].filter(([d])=>d>=from&&d<=to).sort(([a],[b])=>a.localeCompare(b)):[];
 $('dailyReport').innerHTML=subset.length?table(['Date','High °F','Low °F'],subset.map(([d,[a,b]])=>[d,deg(a),deg(b)])):'Daily readings unavailable.'
}

// Daily columns cover the archive. Hourly columns start January 1 of each five-year block.
const dailyFields={high:['Daily high','°F'],low:['Daily low','°F'],precip:['Precipitation','in'],snow:['Snowfall','in'],depth:['Snow depth','in'],maxwind:['Peak wind or gust','mph'],minvis:['Minimum visibility','mi']};
const clockFields={T:['Temperature','°F'],Td:['Dew point','°F'],RH:['Humidity','%'],W:['Wind','mph'],G:['Gust','mph'],V:['Visibility','mi'],SLP:['Sea-level pressure','hPa'],P:['Hourly precipitation','in'],HI:['Heat index','°F'],WC:['Wind chill','°F']};
const searchCache=new Map(),lastQuery=new Map();
const queryKeys=['qTime','qField','qStart','qEnd','qMonth','qDay','qPeer','qOrder','qOp','qValue','qSecond','qTest','qLimit'];
function unpackColumn(buf){
 const view=new DataView(buf),lo=view.getInt32(0,true),scale=view.getUint32(4,true),n=view.getUint32(8,true),width=view.getUint8(12);
 if(![1,2,4].includes(width)||buf.byteLength!==13+n*width)throw Error('Invalid column');
 const missing=2**(8*width)-1,nums=new Float64Array(n);
 for(let i=0;i<n;i++){
  const x=view['getUint'+width*8](13+i*width,true);
  nums[i]=x===missing?NaN:(lo+x*scale)/100
 }
 return nums
}
async function searchColumn(code,key,time,from,to){
 if(Object.hasOwn(extras,code)){
  const map=await loadDaily();
  return d=>map.get(d)?.[key==='high'?0:1]
 }
 const hourly=time!=='daily',blocks=new Map();
 const block=y=>1991+5*Math.floor((y-1991)/5);
 const years=[];
 for(let y=hourly?block(+from.slice(0,4)):1991;y<=+to.slice(0,4);y+=5){
  years.push(y);if(!hourly)break
 }
 await Promise.all(years.map(async y=>{
  const url=data+code+'/events-v2/'+key+(hourly?'-'+y:'')+'.gzdata';
  let nums=searchCache.get(url);
  if(!nums){
   nums=unpackColumn(await bytes(url));
   if(searchCache.size>=36)searchCache.delete(searchCache.keys().next().value);
   searchCache.set(url,nums)
  }
  blocks.set(y,{nums,base:Date.UTC(y,0,1)})
 }));
 return (date,ms)=>{
  const {nums,base}=blocks.get(hourly?block(+date.slice(0,4)):1991);
  const i=(ms-base)/86400000;
  return nums[hourly?i*24+Number(time):i]
 }
}
function explorer(box,serialId){
 const code=station,end=manifest.eventThrough,limited=onDemand();
 const option=(v,label)=>'<option value="'+esc(v)+'">'+esc(label)+'</option>';
 const series=(n,start,fn)=>Array.from({length:n},(_,i)=>option(start+i,fn(i+start))).join('');
 const select=(id,label,options)=>'<label>'+label+'<select id="'+id+'">'+options+'</select></label>';
 const cal=(id,label,value)=>'<label>'+label+'<input id="'+id+'" type="date" required min="1991-01-01" max="'+end+'" value="'+value+'"></label>';
 const bound=id=>'<label>Value<input id="'+id+'" type="number" step="any" inputmode="decimal"></label>';
 const ops=option('ge','At least ≥')+option('le','At most ≤')+option('gt','Above >')+option('lt','Below <')+option('eq','Exactly =');
 const peers=Object.keys(manifest.stations).filter(s=>s!==code).sort().map(s=>option(s,s+' · '+names[s])).join('');
 const months=series(12,1,m=>pretty(iso(Date.UTC(2000,m-1,1)),{month:'long'}));
 box.innerHTML='<div class="examples"><button type="button" data-example="low">Warmest December lows</button><button type="button" data-example="cold">Freezing days</button>'+
 (limited?'':'<button type="button" data-example="am">Warmest 7 AM readings</button>')+'<button type="button" data-example="gap">Biggest station gaps</button></div>'+
 '<form id="query"><div class="qFields">'+select('qTime','Local time',option('daily','Daily')+(limited?'':series(24,0,h=>hour(h))))+select('qField','Measurement','')+
 select('qMonth','Month',option('','All months')+months)+select('qDay','Day of month',option('','All days')+series(31,1,String))+
 cal('qStart','From','1991-01-01')+cal('qEnd','Through',end)+select('qPeer','Compare with',option('','No comparison')+peers)+select('qOrder','Rank by','')+'</div>'+
 fold('Filter by conditions','<p id="scope"></p><div class="qFields conditions"><span id="qLabel"></span>'+select('qOp','Condition',option('','Any value')+ops)+bound('qValue')+
 select('qSecond','Also require','')+select('qTest','Condition',ops)+bound('qLimit')+'</div>')+
 '<div class="row"><button class="pill" id="searchDays">Search archive</button><button type="button" class="link" id="qClear">Reset</button></div></form>'+
 '<div id="matchesDays" aria-live="polite"></div><p class="muted" id="qNotes"></p><a href="'+esc(new URL(routes().explore.patterns[2],root).href)+'" target="_blank" rel="noopener">Open the original conditions tool ↗</a>';
 const form=$('query'),out=$('matchesDays');
 const val=k=>$(k).value;
 const fields=()=>limited?{high:dailyFields.high,low:dailyFields.low}:val('qTime')==='daily'?dailyFields:clockFields;
 const fill=(k,html)=>{const old=val(k);$(k).innerHTML=html;if([...$(k).options].some(o=>o.value===old))$(k).value=old};
 function sync(){
  const opts=Object.entries(fields()).map(([k,[name,unit]])=>option(k,name+' ('+unit+')')).join('');
  fill('qField',opts);fill('qSecond',option('','None')+opts);
  fill('qOrder',option('max','Highest first')+option('min','Lowest first')+option('new','Most recent')+option('old','Earliest')+
   (val('qPeer')?option('gap','Largest absolute gap')+option('above',code+' most above')+option('below',code+' most below'):''));
  $('qLabel').textContent=$('qField').selectedOptions[0].text;
  $('scope').textContent='Both conditions apply to '+code+'.';
  for(const [k,active] of [['qValue',val('qOp')],['qLimit',val('qSecond')],['qTest',val('qSecond')]]){
   $(k).disabled=!active;$(k).required=!!active
  }
  $('qEnd').min=val('qStart')||'1991-01-01';
  $('qDay').setCustomValidity(val('qMonth')&&+val('qDay')>new Date(Date.UTC(2000,+val('qMonth'),0)).getUTCDate()?'Choose a valid calendar day.':'');
  $('qNotes').textContent=(limited?'On-demand airports support daily highs and lows. ':'')+
   (val('qTime')==='daily'?'Daily precipitation and snow traces count as zero.':'Hourly readings use the nearest report to the selected local hour.')+
   ' Comparisons use matching local dates and times. Missing readings are excluded. Ranking uses archive precision.'
 }
 let run=0;
 function dirty(){
  run++;out.replaceChildren();$('saveAnalysis').hidden=true;
  $('searchDays').textContent='Search archive'
 }
 form.oninput=dirty;
 form.onchange=()=>{dirty();sync()};
 form.addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true);
 function setup(q){
  form.reset();$('qTime').value=q.qTime||'daily';$('qPeer').value=q.qPeer||'';sync();
  for(const k of queryKeys){
   if(q[k]!==undefined)$(k).value=q[k];
   else if(['qField','qOrder','qSecond'].includes(k))$(k).selectedIndex=0
  }
  sync();form.querySelector('details').open=!!(val('qOp')||val('qSecond'))
 }
 const test=(x,op,n)=>!op||({ge:x>=n,le:x<=n,lt:x<n,gt:x>n,eq:x===n})[op];
 async function search(jump=false){
  dirty();
  const token=run,q=Object.fromEntries(queryKeys.map(k=>[k,val(k)]));
  const alive=()=>token===run&&serialId===serial;
  out.textContent='Reading station data…';if(jump)out.scrollIntoView({block:'start'});$('searchDays').textContent='Searching…';
  try{
   const [name,unit]=fields()[q.qField],other=fields()[q.qSecond];
   const readCol=(s,k)=>searchColumn(s,k,q.qTime,q.qStart,q.qEnd);
   const [primary,peer,second]=await Promise.all([readCol(code,q.qField),q.qPeer&&readCol(q.qPeer,q.qField),q.qSecond&&q.qSecond!==q.qField&&readCol(code,q.qSecond)]);
   if(!alive())return;
   const rows=[];let possible=0,available=0;
   for(let t=Date.parse(q.qStart),last=Date.parse(q.qEnd);t<=last;t+=86400000){
    const d=iso(t);
    if(q.qMonth&&+d.slice(5,7)!==+q.qMonth||q.qDay&&+d.slice(8)!==+q.qDay)continue;
    possible++;
    const a=primary(d,t),b=peer?peer(d,t):null,c=second?second(d,t):a;
    if(!Number.isFinite(a)||peer&&!Number.isFinite(b)||!Number.isFinite(c))continue;
    available++;
    if(!test(a,q.qOp,+q.qValue)||other&&!test(c,q.qTest,+q.qLimit))continue;
    const diff=peer?Math.round((a-b)*100)/100:null;
    const score={max:a,min:-a,new:t,old:-t,gap:Math.abs(diff),above:diff,below:-diff}[q.qOrder];
    // Keep isolated temperature jumps visible and flag them for source review.
    const suspect=(col,value,key)=>{
     if(key!=='high'&&key!=='low')return false;
     const before=value-col(iso(t-86400000),t-86400000),after=value-col(iso(t+86400000),t+86400000);
     return Math.abs(before)>=40&&Math.abs(after)>=40&&before*after>0
    };
    const flags=[];
    if(suspect(primary,a,q.qField))flags.push(code);
    if(second&&suspect(second,c,q.qSecond))flags.push(code+' second');
    if(peer&&suspect(peer,b,q.qField))flags.push(q.qPeer);
    rows.push({d,a,b,c,diff,score,flags})
   }
   rows.sort((x,y)=>y.score-x.score||y.d.localeCompare(x.d));
   rows.forEach((r,i)=>r.rank=i&&r.score===rows[i-1].score?rows[i-1].rank:i+1);
   lastQuery.set(code,q);$('saveAnalysis').hidden=false;
   const fmt=(x,u=unit)=>u==='°F'?deg(x):u==='%'?esc(pct(x)):String(x);
   const heading=name+' · '+(q.qTime==='daily'?'Daily':hour(+q.qTime)+' local')+' · '+unit;
   const period=[q.qStart+' – '+q.qEnd,q.qMonth&&$('qMonth').selectedOptions[0].text,q.qDay&&'Day '+q.qDay,$('qOrder').selectedOptions[0].text].filter(Boolean).join(' · ');
   const rule=(key,op,n)=>fields()[key][0]+' '+$(op).selectedOptions[0].text+' '+n+' '+fields()[key][1];
   const rules=[q.qOp&&rule(q.qField,'qOp',q.qValue),other&&rule(q.qSecond,'qTest',q.qLimit)].filter(Boolean);
   out.innerHTML='<h2>'+rows.length.toLocaleString()+' matching '+(rows.length===1?'day':'days')+'</h2><p>'+esc(heading)+'</p><p class="muted">'+esc(period)+'</p>'+
    (rules.length?'<p>'+esc(code+' · '+rules.join(' and '))+'</p>':'')+
    '<p class="muted">'+available.toLocaleString()+' of '+possible.toLocaleString()+' dates have all required readings. '+(possible-available).toLocaleString()+' excluded for missing data.</p>';
   if(!rows.length){out.insertAdjacentHTML('beforeend','<p>'+(available?'Try a wider threshold or remove a condition.':'Try another measurement, airport or date range.')+'</p>');return}
   if(rows.some(r=>r.flags.length))out.insertAdjacentHTML('beforeend','<p class="review">† Check the source before citing a flagged temperature. It differs by at least 40°F in the same direction from both adjacent days. Flagged dates remain in the results.</p>');
   const avg=k=>Math.round(rows.reduce((s,r)=>s+r[k],0)/rows.length*100)/100;
   const summary=peer?[[code+' mean',avg('a')],[q.qPeer+' mean',avg('b')],['Mean gap',avg('diff')]]:[['Lowest',Math.min(...rows.map(r=>r.a))],['Average',avg('a')],['Highest',Math.max(...rows.map(r=>r.a))]];
   const displayUnit=unit==='%'?'':unit==='°F'?'F':' '+unit;
   out.insertAdjacentHTML('beforeend','<div class="qStats">'+summary.map(([label,n],i)=>'<div>'+label+'<strong>'+ (peer&&i===2&&unit==='%'?round(n)+' pp':fmt(n)+displayUnit)+'</strong></div>').join('')+'</div>'+
    (peer?'<p class="muted">Gap = '+code+' − '+q.qPeer+(unit==='%'?' in percentage points':'')+'.</p>':'')+
    '<div class="row"><span>Choose a date to replay it.</span><button class="link" id="qExport">Export CSV</button></div><div id="qList"></div><div class="row"><button class="pill" id="qPrev">Previous</button><span id="qPage"></span><button class="pill" id="qNext">Next</button></div>');
   const head=['Rank','Date',code,...(peer?[q.qPeer,'Gap']:[]),...(second?[other.join(' ')]:[])];
   let offset=0;
   function draw(){
    $('qList').innerHTML=table(head,rows.slice(offset,offset+20).map(r=>[r.rank,'<button class="link" data-clock="'+q.qTime+'" data-measure="'+q.qField+'" data-travel="'+r.d+'">'+r.d+'</button>',fmt(r.a)+(r.flags.includes(code)?' †':''),...(peer?[fmt(r.b)+(r.flags.includes(q.qPeer)?' †':''),unit==='%'?round(r.diff)+' pp':fmt(r.diff)]:[]),...(second?[fmt(r.c,other[1])+(r.flags.includes(code+' second')?' †':'')]:[])]));
    $('qPage').textContent=(offset+1)+'–'+Math.min(offset+20,rows.length);
    $('qPrev').disabled=!offset;$('qNext').disabled=offset+20>=rows.length
   }
   for(const [key,n] of [['qPrev',-20],['qNext',20]])$(key).onclick=()=>{offset+=n;draw();$('qList').scrollIntoView({block:'start'})};
   $('qExport').onclick=()=>{
    const header=['Rank','Local date','Local hour',code+' '+name+' '+unit,...(peer?[q.qPeer+' '+name+' '+unit,code+' minus '+q.qPeer+' '+(unit==='%'?'pp':unit)]:[]),...(second?[code+' '+other.join(' ')]:[]),'Review stations'];
    const csv=[header,...rows.map(r=>[r.rank,r.d,q.qTime,r.a,...(peer?[r.b,r.diff]:[]),...(second?[r.c]:[]),r.flags.join(' ')])].map(r=>r.join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download=code+'-'+q.qField+'-'+q.qStart+'-'+q.qEnd+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
   };
   draw();if(jump)out.scrollIntoView({block:'start'})
  }catch(err){if(alive()){out.textContent='Unable to load the requested archive. Try searching again.';console.error(err)}}
  finally{if(alive())$('searchDays').textContent='Search archive'}
 }
 form.onsubmit=e=>{e.preventDefault();search(true)};
 const presets={low:{qMonth:'12',qField:'low'},cold:{qOp:'le',qValue:'32',qOrder:'min'},am:{qTime:'7',qField:'T'},gap:{qPeer:code==='KCON'?'KPSM':'KCON',qOrder:'gap'}};
 box.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{setup(presets[b.dataset.example]);form.requestSubmit()});
 $('qClear').onclick=()=>{setup({});form.requestSubmit()};
 const savedQuery=analyses.find(x=>x.id===location.hash.split('/')[4]&&x.station===code&&x.tool==='patterns');
 setup(savedQuery?.values||lastQuery.get(code)||{});
 return search()
}

async function nativeView(id){
 const [title,,link]=routes()[page][tool];
 const dated=['history','records','tables','hour','hourly'].includes(tool);
 $('main').innerHTML='<div class="viewer"><button data-page="'+page+'">← '+nav[page]+'</button>'+'<button id="saveAnalysis" hidden>Save analysis</button>'+pinButton(page,tool)+'</div><div id="analysisName" class="muted"></div>'+mast(title)+
 (dated?'<div class="datebar"><label for="date">Local date</label><input id="date" type="date" min="1991-01-01" max="'+local(Date.now()).slice(0,10)+'" value="'+day+'"></div>':'')+
 '<section class="panel" id="content" aria-live="polite">Reading station data…</section>'+foot();
 if(dated)$('date').onchange=e=>{if(e.target.value&&e.target.validity.valid)go(page,tool,station,e.target.value)};
 const box=$('content');
 if(blocked(page,tool)){box.textContent='Choose a full-archive station for this view.';return}
 try{
  if(tool==='patterns'){await explorer(box,id);return}
  if(tool==='now'){
   box.innerHTML=forecastPanel()+'<a href="'+esc(new URL(link,root).href)+'" target="_blank" rel="noopener">Open detailed station weather ↗</a>';
   const forecast=await read(modelURL(st())).catch(()=>null);if(id===serial)showForecast(forecast);return
  }
  if(tool==='replay'){await timeMachine(box,id);return}
  if(tool==='library'){
   box.innerHTML=replayHeader(day)+'<p id="waiting">Loading the event library…</p>';bindJump();
   const list=await eventList().catch(()=>[]);if(id!==serial)return;
   if(!list.length){$('waiting').textContent='The event library is unavailable. You can still replay a date.';return}
   const categories=[...new Set(list.map(e=>e.category))].sort();
   const featured=['storm93','bob','blizzard96','ice98','march01'].map(key=>list.find(x=>x.id===key)).filter(Boolean);
   box.innerHTML=replayHeader(day)+'<div class="spotlight"><div class="eyebrow">New England · Featured replays</div><div>'+featured.map(e=>'<button data-travel="'+e.from+'">'+esc(e.name)+'</button>').join('')+'</div></div><h2>Event library</h2><input type="search" id="findEvent" placeholder="Search events or years" aria-label="Search events">'+
    fold('Filter events','<div class="settings"><label>Event type<select id="kind"><option value="">All types</option>'+categories.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Order<select id="order"><option>Newest first</option><option>Oldest first</option></select></label><a href="'+root+'events/library.html" target="_blank" rel="noopener">More filters ↗</a></div>')+
    '<div class="row"><span class="muted" id="total"></span><button class="link" id="resetEvents" hidden>Reset filters</button></div><div id="collection"></div>';
   const update=()=>{
    const q=$('findEvent').value.trim().toLowerCase(),kind=$('kind').value,old=$('order').selectedIndex;
    const matches=list.filter(e=>(!kind||kind===e.category)&&[e.name,e.from,e.category].join(' ').toLowerCase().includes(q))
     .sort((a,b)=>(old?1:-1)*a.from.localeCompare(b.from));
    $('total').textContent=matches.length+' event'+(matches.length===1?'':'s')+(kind?' · '+kind:'')+(old?' · Oldest first':'');
    $('resetEvents').hidden=!(q||kind||old);
    $('collection').innerHTML=matches.map(e=>{
     return '<button data-travel="'+e.from+'"><small>'+esc(e.from)+' · '+esc(e.category)+'</small><br>'+esc(e.name)+' →</button>'
    }).join('')||'No events match.';
    libraryFilters=[$('findEvent').value,kind,old]
   };
   bindJump();
   if(!onDemand())$('jump').insertAdjacentHTML('afterend','<a class="discoverLink" target="_blank" rel="noopener" href="'+root+'events/?station='+station+'">Find events by conditions and duration ↗</a>');
   if(libraryFilters){
    $('findEvent').value=libraryFilters[0];$('kind').value=libraryFilters[1];$('order').selectedIndex=libraryFilters[2]
   }
   $('resetEvents').onclick=()=>{$('kind').selectedIndex=$('order').selectedIndex=0;$('findEvent').value='';update();$('findEvent').focus()};
   $('findEvent').oninput=$('kind').onchange=$('order').onchange=update;update();return
  }
  if(['hour','hourly'].includes(tool)){
   const rows=JSON.parse(new TextDecoder().decode(await bytes(data+station+'/hourly-1991-2020-'+(+day.slice(5,7))+'.gzdata'))).rows;
   if(id!==serial)return;
   const start=(+day.slice(8)-1)*24;
   box.innerHTML='<h2>'+pretty(day)+' · 1991–2020</h2><p class="muted">Hourly averages and the middle 80% of temperatures in °F.</p>'+
    fold('Display options','<div class="settings"><label>Local time<select id="hours"><option>All day</option><option>Morning (6 AM–noon)</option><option>Afternoon (noon–6 PM)</option><option>Evening (6 PM–midnight)</option><option>Night (midnight–6 AM)</option></select></label><label><input type="checkbox" id="moisture"> Dew point and humidity</label></div>')+
    '<div class="row"><span class="muted" id="range"></span><button class="link" id="resetHours" hidden>Reset view</button></div><div id="hourTable"></div>';
   const draw=()=>{
    const part=$('hours').selectedIndex,wet=$('moisture').checked;
    $('resetHours').hidden=!part&&!wet;
    $('range').textContent=part?$('hours').selectedOptions[0].text:'';
    const head=['Hour','Mean','10th–90th'];
    if(wet)head.push('Dew point','Humidity');
    $('hourTable').innerHTML=table(head,rows.slice(start,start+24).flatMap(([t,td,rh],i)=>{
     if(part&&Math.floor(i/6)!==part%4)return [];
     const cells=[hour(i),deg(t?.[1]),t?deg(t[2])+' – '+deg(t[4]):'—'];
     if(wet)cells.push(deg(td?.[1]),esc(pct(rh?.[1])));
     return [cells]
    }))
   };
   $('hours').onchange=$('moisture').onchange=draw;
   $('resetHours').onclick=()=>{$('hours').selectedIndex=0;$('moisture').checked=false;draw()};
   draw();return
  }
  const map=await loadDaily();if(id!==serial)return;
  const date=local(Date.now()).slice(0,10);
  const entries=[...map].filter(([d])=>d<date).sort((a,b)=>a[0].localeCompare(b[0]));
  const displayRows=rows=>table(['Date','Daily high','Daily low'],rows.map(([d,[a,b]])=>[d,deg(a),deg(b)]));
  const mmdd=day.slice(5);
  if(tool==='records'||tool==='history'){
   box.innerHTML='<button class="link" data-travel="'+day+'">Replay this date →</button>'+(tool==='history'?'<h2>'+day+'</h2>'+displayRows([[day,map.get(day)||[null,null]]]):'')+'<h2>'+pretty(day)+' · Daily extremes</h2><p class="muted">Available years from 1991 through '+(+date.slice(0,4)-1)+'. Rankings use unrounded observations.</p><div class="records">'+four(recordSet(map,mmdd))+'</div>'+
    fold('Same date by year','<div class="settings"><label>Sort by<select id="sortYears"><option>Newest first</option><option>Oldest first</option>'+extremes.map(t=>'<option>'+t+'</option>').join('')+'</select></label></div><div id="yearTable"></div>');
   const yearly=entries.filter(([d])=>d.endsWith(mmdd));
   const showYears=()=>{
    const sort=$('sortYears').selectedIndex,field=(sort-2)>>1;
    const ordered=yearly.slice().sort(([da,a],[db,b])=>{
     if(sort<2)return (sort?1:-1)*da.localeCompare(db);
     if(!Number.isFinite(a[field]))return Number.isFinite(b[field])?1:0;
     if(!Number.isFinite(b[field]))return -1;
     return (sort%2?1:-1)*(a[field]-b[field])
    });
    $('yearTable').innerHTML=ordered.length?displayRows(ordered):'No observations available.'
   };
   $('sortYears').onchange=showYears;showYears();
  }else if(tool==='tables'){
   const month=+day.slice(5,7);
   const rows=Array.from({length:new Date(Date.UTC(2000,month,0)).getUTCDate()},(_,j)=>{
    const d=day.slice(5,7)+'-'+String(j+1).padStart(2,'0');
    return [d,...recordSet(map,d).map(r=>r?deg(r.v)+'<br><small>'+r.d.slice(0,4)+'</small>':'—')]
   });
   box.innerHTML='<h2>'+pretty(day,{month:'long'})+' · Daily records</h2><p class="muted">Available years since 1991, excluding this year. First year shown for ties.</p>'+table(['Date',...extremes],rows)
  }else if(tool==='climate'){
   const rows=Array.from({length:12},(_,i)=>{
    const ds=entries.filter(([d])=>d.slice(0,4)<='2020'&&+d.slice(5,7)===i+1);
    return [pretty('2000-'+String(i+1).padStart(2,'0')+'-01',{month:'short'}),...[0,1].map(k=>{
     const a=ds.map(([,r])=>r[k]).filter(Number.isFinite);
     return a.length?deg(a.reduce((v,x)=>v+x,0)/a.length):'—'
    })]
   });
   box.innerHTML='<h2>Monthly averages · 1991–2020</h2><p class="muted">Average of available daily readings in °F. Years with gaps contribute fewer observations.</p>'+table(['Month','Average high','Average low'],rows)
  }else{
   const recent=Array.from({length:30},(_,i)=>{const d=iso(Date.parse(date)-(i+1)*86400000);return [d,map.get(d)||[null,null]]});
   box.innerHTML='<h2>Last 30 days · °F</h2>'+displayRows(recent)
  }
  box.insertAdjacentHTML('beforeend','<p class="muted">Iowa Environmental Mesonet daily summaries. Missing values appear as dashes.</p><a target="_blank" rel="noopener" href="'+esc(new URL(link,root).href)+'">Open detailed analysis ↗</a>')
 }catch{if(id===serial)box.innerHTML='<p>Station data unavailable. Try another date or station.</p><button class="pill" id="again">Retry</button>';if(id===serial)$('again').onclick=render}
}

function showObs(o){
 if(!o){$('stamp').textContent=station+' · No observation available';$('weather').textContent='Report unavailable';$('delta').textContent='Refresh to retry or open Full forecast.';return}
 const time=Date.parse(o.utc_valid),fresh=!o.archived&&Math.abs(Date.now()-time)<10800000;
 $('stamp').innerHTML=o.archived?station+' · Archived '+esc(o.local_valid)+' local':(fresh?'<span class="live"></span>':'')+station+' · '+(fresh?'Observed ':'Last report ')+esc(new Date(time).toLocaleString('en-US',{timeZone:tz,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}));
 $('temp').innerHTML=round(o['airtemp[F]'])+'<sup>°F</sup>';
 const sky=(o['skycover[code]']||[]).filter(Boolean).at(-1),wx=(o.presentwx||[]).filter(Boolean);
 const desc={CLR:'Clear',SKC:'Clear',FEW:'Mostly clear',SCT:'Partly cloudy',BKN:'Mostly cloudy',OVC:'Overcast',VV:'Obscured sky',SN:'Snow',RA:'Rain',FG:'Fog',FZRA:'Freezing rain',BR:'Mist',DZ:'Drizzle',TSRA:'Thunderstorms'};
 $('weather').textContent=wx.length?wx.map(w=>(w[0]==='-'?'Light ':w[0]==='+'?'Heavy ':'')+(desc[w.replace(/^[-+]/,'')]||w)).join(' · '):desc[sky]||'Airport observation';
 $('currentIcon').innerHTML=weatherIcon($('weather').textContent,+o.local_valid?.slice(11,13)<6||+o.local_valid?.slice(11,13)>=19);
 const feels=o['feelslike[F]'];$('feel').textContent=feels==null?'':'Feels like '+round(feels)+'°F';
 const v=o['windspeed[kt]'],dir=o['winddirection[deg]'],compass='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')[Math.round(dir/22.5)%16];
 const metric=(k,u)=>o[k]==null?'—':(u==='°F'?round(o[k]):normal(o[k]))+u;
 $('numbers').innerHTML=[['Wind',v===0?'Calm':v==null?'—':(dir==null?'':compass+' ')+round(v*1.15078)+' mph'],['Dew point',metric('dewpointtemp[F]','°F')],['Visibility',metric('visibility[mile]',' mi')],['Sea-level pressure',fresh?metric('mslp[mb]',' hPa'):'—']].map(([l,x])=>'<div><small>'+l+'</small><strong>'+esc(x)+'</strong></div>').join('')
}
function anomaly(o,n,date){
 if(!o||o.archived||!n||o['airtemp[F]']==null||local(Date.parse(o.utc_valid)).slice(0,10)!==date)return;
 const h=+local(Date.parse(o.utc_valid)+1800000).slice(11,13);
 if(local(Date.parse(o.utc_valid)+1800000).slice(0,10)!==date)return;
 const r=n[h]?.[0];if(!r||r[0]<10)return;
 const d=o['airtemp[F]']-r[1];
 $('delta').textContent=Math.abs(d)<.5?'Near the '+hour(h)+' average':round(Math.abs(d))+'°F '+(d<0?'below':'above')+' the '+hour(h)+' average · 1991–2020'
}
function pct(x){
 if(x==null||!Number.isFinite(x))return '—';
 if(x===0)return '0%';
 if(Math.abs(x)<.05)return x<0?'>−0.1%':'<0.1%';
 return (Math.abs(x)<1?Number(x.toFixed(1)):Math.round(x))+'%'
}
function wxType(c){
 if(c==null)return 'Unknown';
 return c===0?'Clear':c<3?'Partly cloudy':c===3?'Cloudy':c<50?'Fog':[56,57,66,67].includes(c)?'Freezing rain':c<60?'Drizzle':c<70?'Rain':c<80?'Snow':c<85?'Showers':c<90?'Snow':'Thunderstorms'
}
function weatherIcon(label,night=false){
 const s=String(label).toLowerCase(),clear=/clear|fair/.test(s),partial=/partly|mostly clear/.test(s);
 const sky=night?'<path d="M23 4A11 11 0 1 0 35 17 13 13 0 0 1 23 4" fill="#ffda85"/>':'<circle cx="22" cy="17" r="9" fill="#f9b343"/><path d="M22 3v2m0 24v2M8 17h2m24 0h2M12 7l2 2m16 16 2 2M12 27l2-2M30 9l2-2" stroke="#e59d28" stroke-width="2.5"/>';
 const cloud='<path d="M10 29a7 7 0 0 1 0-14 11 11 0 0 1 21 1 6.5 6.5 0 0 1 1 13Z" fill="#d8e9f1" stroke="#6692a9" stroke-width="1.6"/>';
 const detail=/thunder/.test(s)?'<path d="M21 22l-7 12h6l-2 8 11-14h-7l3-6Z" fill="#ec9719"/>':/snow|pellet/.test(s)?'<path stroke="#4182ae" stroke-width="2" d="M11 32v8m-4-4h8m7-4v8m-4-4h8m7-4v8m-4-4h8"/>':/fog|mist/.test(s)?'<path stroke="#7296a4" stroke-width="2" d="M5 33h29M11 38h27"/>':/rain|drizzle|shower/.test(s)?'<path stroke="#2884bf" stroke-width="3" d="M13 33l-3 6m13-6-3 6m13-6-3 6"/>':'';
 return '<svg class="condition" aria-hidden="true" viewBox="0 0 44 44" stroke-linecap="round">'+(partial?'<g transform="translate(11 -1) scale(.75)">'+sky+'</g>':clear?sky:'')+(clear&&!partial?'':cloud)+detail+'</svg>'
}
function modelURL(m){
 return 'https://api.open-meteo.com/v1/forecast?latitude='+m.lat+'&longitude='+m.lon+'&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&forecast_days=7&timezone='+encodeURIComponent(m.tz)
}
function showForecast(f){
 $('forecast').hidden=false;
 if(!f?.daily){$('days').innerHTML='<p class="muted">Forecast unavailable. Try refreshing.</p>';return}
 const d=f.daily;
 $('days').innerHTML=d.time.map((date,i)=>{
  const sky=wxType(d.weather_code[i]),pop=pct(d.precipitation_probability_max[i]);
  return '<button data-forecast="'+i+'" aria-label="'+pretty(date,{weekday:'long'})+' hourly forecast">'+
  '<span>'+(i?pretty(date,{weekday:'short'}):'Today')+'</span>'+weatherIcon(sky)+'<span class="skyText">'+sky+'</span><span class="temps"><b>'+round(d.temperature_2m_max[i])+'°</b> '+round(d.temperature_2m_min[i])+'°</span><span class="pop">'+esc(pop)+'</span></button>'
 }).join('');
 const hourly=$('forecastHours');
 for(const b of $('days').querySelectorAll('button'))b.onclick=()=>{
  const expanded=b.getAttribute('aria-expanded')==='true';
  for(const other of $('days').querySelectorAll('button'))other.setAttribute('aria-expanded',other===b&&!expanded);
  hourly.hidden=expanded;if(expanded)return;
  const date=d.time[+b.dataset.forecast],h=f.hourly;
  hourly.innerHTML='<h3>'+pretty(date)+' · Hourly forecast</h3><div class="hourStrip">'+h.time.map((t,i)=>{
   if(t.slice(0,10)!==date)return '';
   const n=+t.slice(11,13),label=wxType(h.weather_code[i]);
   return '<div>'+hour(n)+weatherIcon(label,n<6||n>=19)+'<strong>'+round(h.temperature_2m[i])+'°</strong><small>'+label+'</small><small class="pop">'+esc(pct(h.precipitation_probability[i]))+'</small></div>'
  }).join('')+'</div>';
 };
 if(tool==='now')$('days').querySelector('button')?.click()
}
function forecastPanel(){
 return '<section class="panel forecast" id="forecast"><div class="row"><h2>Seven-day forecast</h2><small>Open-Meteo · Chance of precipitation</small></div><div id="days">Loading forecast…</div><div id="forecastHours" hidden></div><small>Choose a day for hourly conditions. Daily percentages show the highest hourly chance.</small></section>'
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
  const id=preferred||saved('station','KPSM');
  station='KPSM';
  const wanted=location.hash.slice(1).split('/')[2]||id;
  if(typeof wanted==='string'&&/^[A-Z0-9]{3,4}$/.test(wanted)){
   try{await activate(wanted);station=wanted}catch{announce('Airport unavailable. Showing KPSM.')}
  }
  $('location').onclick=pick;
  window.addEventListener('hashchange',render);window.addEventListener('resize',()=>chart?.());
  render()
 }catch(e){$('main').innerHTML='<h2>Unable to open the station archive</h2><p>Check your connection and reload.</p>'+foot();console.error(e)}
}
ctrl=new AbortController();init();
})();
