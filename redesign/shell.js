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
 const daily='#/'+id+'/'+Math.min(1991,+year)+'-'+y+'/h/'+year+'/'+(+m)+'/'+(+d);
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
 long:['Long-term records','Coverage and extremes from both daily archives',path('longrec'),'book'],
 tables:['Monthly records','Four extremes for each day of a month',path('tables'),'events'],
 extremes:['Regional extremes','Compare recent highs and lows',path('extremes'),'compare'],
 rankings:['Climate rankings','Compare U.S. stations · 1991–2025','rankings/','records'],
 national:['U.S. leaderboard','Recent extremes nationwide','#/national','sun']},
 events:{
 library:['Weather Time Machine','Browse historical events or choose a station date','events/library.html','book'],
 discover:['Discover events','Search by conditions and duration','events/?station='+id,'explore'],
 analogs:['Historical analogs','Find episodes that unfolded similarly','events/analogs.html?station='+id,'compare'],
 region:['Regional replay','Play hourly weather across New England','stories/?station='+id,'compare'],
 replay:['Replay a date','Step through station observations and open regional maps','stories/?station='+id,'events'],
 storm93:['Superstorm of 1993','Explore the original archive','storm1993/','book'],
 catalog:['Station catalog','Review episodes at this airport',path('events'),'pin'],
 unusual:['Unusual warmth','Hours at or above the 99th percentile','events/?preset=warm99&station='+id,'sun']},
 more:{
 methods:['Data & Methods','Sources, calculations and limitations','#','book'],
 comfort:['Outdoor comfort','Find comfortable times and places','comfort/?a='+id+'&b='+(id==='KMLB'?'KPSM':'KMLB'),'sun'],
 forecasts:['Forecast accuracy','Compare past forecasts with observations','forecast-history/?station='+id,'explore'],
 quality:['Station profile','Data availability, identifiers, gaps and quality checks',path('quality'),'book'],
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
const menusForTools={today:['hourly','now'],explore:['hour','history','graphs','climate','trends','patterns','coast','compare','calendar'],records:['long','seasons','tables','records','national','rankings','extremes'],events:['library','replay','region','catalog','unusual','discover','analogs','storm93'],more:['quality','methods','comfort','work','wind','minute','forecasts']};
let pins=saved('views',[]);
if(!Array.isArray(pins))pins=[];
pins=[...new Set(pins.map(k=>k==='today/hourly'?'explore/hour':k))];
function pinButton(p,k){
 const key=k==='hourly'?'explore/hour':p+'/'+k,active=pins.includes(key);
 return '<button class="pinView" data-pin="'+key+'" aria-pressed="'+active+'" aria-label="'+(active?'Remove ':'Save ')+esc(routes()[p][k][0])+(active?' from':' to')+' Home" title="'+(active?'Remove from Home':'Save to Home')+'"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-7-4-7 4Z" fill="'+(active?'currentColor':'none')+'"/></svg></button>'
}
function isNative(p,k){return !!menusForTools[p]?.includes(k)}
function blocked(p,k){
 return onDemand()&&!['now','methods','quality','history','records','tables','library','replay','patterns','graphs','national','rankings','long','storm93','region'].includes(k)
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
 $('settings').innerHTML='<label for="themeChoice">Appearance</label><select id="themeChoice"><option value="auto">Use device setting</option><option value="light">Light</option><option value="dark">Dark</option></select><label for="preferred">Start at</label><select id="preferred"><option value="">Last airport viewed</option>'+
 ids.map(id=>'<option value="'+id+'">'+id+(names[id]?' · '+esc(names[id]):'')+'</option>').join('')+'</select>'+
 '<h3>Show on Today</h3>'+Object.entries(sections).map(([id,title])=>'<label class="switch"><input type="checkbox" data-section="'+id+'" '+(hiddenSections.has(id)?'':'checked')+'>'+title+'</label>').join('')+
 '<button class="link" id="orderPins">Organize shortcuts →</button><p class="muted">Changes save in this browser. Open a different airport first to add it to the list.</p>';
 $('themeChoice').value=saved('theme','auto');
 $('themeChoice').onchange=e=>{save('theme',e.target.value);theme()};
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
 if($('study')&&$('study').dataset.dirty)return;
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
  const panel=$('sortYears')?.closest('details')||$('content').querySelector('details');if(panel)panel.open=a.expanded;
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
   if($('study'))values.study=Object.fromEntries(new FormData($('study')));
   if(tool==='region'&&$('frame'))values.frame=$('frame').value;
   if($('recordSeries'))values.series=$('recordSeries').value;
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
 const d=$('manage');arrange();$('choices').innerHTML=Object.keys(nav).map(p=>'<h3>'+nav[p]+'</h3>'+Object.entries(routes()[p]).filter(([k])=>k!=='hourly').map(([k,[title]])=>'<div class="row"><span>'+title+'</span>'+pinButton(p,k)+'</div>').join('')).join('');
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
 records:[['','records','tables','seasons'],['Long-term and regional records','long','extremes'],['U.S. rankings','national','rankings']],
 events:[['','library','replay','discover'],['Station events and similar weather','region','catalog','analogs','unusual'],['Featured archive','storm93']],
 more:[['','quality','methods','forecasts'],['Outdoor planning','comfort'],['Wind and work planning','wind','minute','work']]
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
 '</div><p class="hint guide">Bookmark a card to save it to Today. Advanced views open separately.</p>'+foot();
 if($('favorites')){
  $('favorites').onclick=pick;
  $('favorites').insertAdjacentHTML('afterend',' <button class="pill" id="appearance">Appearance & Today</button>');
  $('appearance').onclick=customize
 }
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
let carryStudy;
function render(){
 const next=location.hash.slice(1).split('/');
 carryStudy=$('study')&&next[0]===page&&next[1]===tool?Object.fromEntries(new FormData($('study'))):null;
 document.querySelector('dialog.widePlot')?.close();
 serial++;ctrl?.abort();ctrl=new AbortController();chart=null;
 const [p,k,s,d]=location.hash.slice(1).split('/');
 page=Object.hasOwn(nav,p)?p:'today';
 station=available(s)?s:station;
 save('station',station);tz=st().tz;
 const today=local(Date.now()).slice(0,10);
 day=(page!=='today'||k==='hourly')&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>=earliest(k)&&d<=today&&Number.isFinite(+ymd(d))&&iso(+ymd(d))===d?d:today;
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
 if(p)go(p,k||'',station,b.dataset.when||day);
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
function foot(){return '<div class="foot"><button class="link" data-page="more" data-tool="quality">'+station+' profile</button> · <button class="link" data-page="more" data-tool="methods">Data & Methods</button><br>Redesign preview &nbsp;·&nbsp; <a href="'+root+'" target="_blank" rel="noopener">Compare with the current site ↗</a></div>'}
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
 $('main').querySelector('.mast').insertAdjacentHTML('afterend','<div class="homeBar"><button id="lookup" class="link">'+icon('pin')+' Find city or airport</button><button id="customize" class="link">Customize Today</button></div>');
 $('lookup').onclick=pick;
 $('workspaces').after($('forecast'));
 $('curvePanel').querySelector('.row h2').insertAdjacentHTML('afterend',info('today'));
 $('recordPanel').querySelector('h2').insertAdjacentHTML('beforeend',info('records'));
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
 let climateRows,modelRows,ob;
 const updateCurve=()=>plot(climateRows,modelRows,hr,date,ob);
 normals.then(safe(n=>{climateRows=n;updateCurve()}));
 model.then(safe(f=>{modelRows=f;updateCurve()}));
 obs.then(safe(o=>{ob=o;updateCurve()}));
 loadDaily(station,recordMode()==='ghcn'?'ghcn':'iem').then(safe(map=>recordsAtHome(eligibleMap(map,recordMode()),date))).catch(safe(()=>{$('records').textContent='Daily records unavailable.'}));
 read(root+'stories/events.json').then(safe(list=>{
  const dayOf=d=>Date.parse('2000'+d.slice(4))/86400000;
  const best=list.map(e=>({e,diff:Math.abs(dayOf(e.from)-dayOf(date))})).sort((a,b)=>Math.min(a.diff,366-a.diff)-Math.min(b.diff,366-b.diff))[0].e;
  $('history').innerHTML='<div class="eyebrow">This season in New England</div><p>'+esc(best.name)+' · '+pretty(best.from,{month:'short',day:'numeric',year:'numeric'})+'</p><button class="link" data-travel="'+best.from+'">Replay this event →</button>';
 })).catch(safe(()=>{$('history').innerHTML='<button class="link" data-page="records">Browse station records →</button>'}))
}
async function request(url,timeoutMs=18000){
 const signal=ctrl.signal,c=new AbortController(),timeout=setTimeout(()=>c.abort(),timeoutMs),stop=()=>c.abort();
 signal.addEventListener('abort',stop);
 try{
  const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.arrayBuffer()
 }finally{clearTimeout(timeout);signal.removeEventListener('abort',stop)}
}
async function read(url){return JSON.parse(new TextDecoder().decode(await request(url)))}
async function bytes(url){
 const b=await request(url);return new Uint8Array(b)[0]===31?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b
}
const stationFiles={"KCON":{"start":"1948-01-01","id":"USW00014745","ghcn":"1939-04-01"},"KPSM":{"start":"1948-01-01","id":"USW00004743","ghcn":"1956-04-10"},"KBOS":{"start":"1936-01-01","id":"USW00014739","ghcn":"1936-01-01"},"KDAW":{"start":"2000-01-19","id":"USW00054791","ghcn":"2000-01-16"},"KPHX":{"start":"1931-01-01","id":"USW00023183","ghcn":"1933-06-01"},"KBOI":{"start":"1929-01-01","id":"USW00024131","ghcn":"1940-01-01"},"KMIA":{"start":"1932-07-01","id":"USW00012839","ghcn":"1948-01-01"},"KDEN":{"start":"1974-11-13","id":"USW00003017","ghcn":"1994-07-20"},"KMDW":{"start":"1928-10-04","id":"USW00014819","ghcn":"1997-05-01"},"KGSP":{"start":"1962-10-15","id":"USW00003870","ghcn":"1962-10-15"},"KMLB":{"start":"1928-01-01","id":"USW00012838","ghcn":"2000-07-01"},"KSFM":{"start":"1945-03-01","id":"USW00064709","ghcn":"2017-10-19"},"KALB":{"start":"1945-01-01","id":"USW00014735","ghcn":"1938-06-01"},"KMHT":{"start":"1991-01-01","id":"USW00014710","ghcn":"1948-06-06"},"K1P1":{"start":"2005-10-27","id":"USW00064773","ghcn":null},"KBVY":{"start":"1991-06-02","id":"USW00054733","ghcn":"1998-12-05"},"KPWM":{"start":"1991-01-01","id":"USW00014764","ghcn":"1940-11-07"},"KLEB":{"start":"1991-01-06","id":"USW00094765","ghcn":"1962-09-01"},"KBTV":{"start":"1991-01-01","id":"USW00014742","ghcn":"1940-12-01"}};
// Shared temperature screening. Daily values remain inspectable even when ineligible.
function dailySeries(text,source){
 const gh=source==='ghcn',raw=new Map(),duplicate=new Set(),flags=new Map(),clean=new Map();
 const lines=text.trim().split(/\r?\n/);
 if(!lines.shift().startsWith(gh?'date,tmax,tmin':'station,day,max_temp_f,min_temp_f'))throw Error('Unexpected station file');
 const numeric=s=>s?.trim()&&Number.isFinite(Number(s))?Number(s):null;
 for(const line of lines){
  const a=line.split(','),i=gh?0:1,d=a[i];
  if(!/^\d{4}-\d\d-\d\d$/.test(d))continue;
  if(!Number.isFinite(Date.parse(d))||iso(Date.parse(d))!==d)continue;
  const row=[numeric(a[i+1]),numeric(a[i+2])];
  if(raw.has(d)&&String(row)!==String(raw.get(d)))duplicate.add(d);
  if(row.some(Number.isFinite))raw.set(d,row)
 }
 const dates=[...raw.keys()].sort();
 for(const d of dates){
  const ms=Date.parse(d),before=raw.get(iso(ms-86400000)),after=raw.get(iso(ms+86400000));
  const row=raw.get(d),both=row.every(Number.isFinite);
  const outside=x=>x<=-90||x>=140;
  const reasons=row.map((x,i)=>{
   if(x==null)return '';
   if(duplicate.has(d))return 'Conflicting duplicate';
   if(outside(x))return 'Outside screening bounds';
   if(both&&!row.some(outside)&&row[1]>row[0])return 'Inverted high and low';
   if(!Number.isFinite(before?.[i])||!Number.isFinite(after?.[i]))return '';
   const delta=x-before[i],next=x-after[i];
   if(Math.min(Math.abs(delta),Math.abs(next))>=40&&delta*next>0)return 'Isolated jump ≥40°F';
   return ''
  });
  if(both&&row[0]-row[1]>=70&&!reasons.some(Boolean))reasons.fill('Daily range ≥70°F');
  if(reasons.some(Boolean))flags.set(d,reasons);
  clean.set(d,row.map((x,i)=>reasons[i]?null:x))
 }
 if(!clean.size)throw Error('No daily readings');
 return Object.assign(clean,{source,flags,raw,dates})
}
function hourlyIssue(x,prev,next){
 if(!Number.isFinite(x))return '';
 if(x<=-90||x>=140)return 'Outside screening bounds';
 if(Number.isFinite(prev)&&Number.isFinite(next)&&Math.min(Math.abs(x-prev),Math.abs(x-next))>=40&&(x-prev)*(x-next)>0)return 'Isolated hourly jump ≥40°F';
 return ''
}
function reportScreen(rows){
 const temps=rows.map(r=>r.t);
 rows.forEach((r,i)=>{
  const neighbor=n=>{
   for(let j=i+n;j>=0&&j<rows.length;j+=n){
    const stamp=k=>Date.parse(rows[k].time.replace(' ','T')+'Z');
    if(Math.abs(stamp(j)-stamp(i))>7200000)break;
    if(Number.isFinite(temps[j]))return temps[j]
   }
  };
  const reason=hourlyIssue(r.t,neighbor(-1),neighbor(1));
  if(reason){r.rawT=r.t;r.reason=reason;r.t=null}
  if(r.dew!=null&&r.t!=null&&r.dew>r.t+2){r.rawDew=r.dew;r.dew=null}
 })
}
// End temperature screening
const dailyCache=new Map(),pendingDaily=new Map();
async function loadDaily(key=station,source='iem'){
 const cacheKey=key+'/'+source,token=serial+':'+cacheKey;
 const date=local(Date.now()).slice(0,10);
 if(dailyCache.get(cacheKey)?.loadedOn===date)return dailyCache.get(cacheKey);
 if(pendingDaily.has(token))return pendingDaily.get(token);
 const active=ctrl.signal,s=extras[key];
 const task=(async()=>{
  let text;
  if(s){
   const year=local(Date.now()).slice(0,4);
   const url='https://mesonet.agron.iastate.edu/cgi-bin/request/daily.py?network='+s.net+'&stations='+s.sid+'&sts=1991-01-01&ets='+year+'-12-31&var=max_temp_f,min_temp_f&format=csv';
   // Keep just one on-demand response across reloads in this tab.
   try{
    const cached=JSON.parse(sessionStorage.getItem('sc-daily'));
    if(cached?.key===cacheKey&&cached.date===date)text=cached.text
   }catch{}
   if(!text)text=new TextDecoder().decode(await request(url,55000))
  }else{
   text=new TextDecoder().decode(await bytes(data+key+'/'+(source==='ghcn'?'ghcnd':'daily')+'.csv.gz'))
  }
  if(active.aborted)throw Error('Changed view');
  const map=dailySeries(text,source);
  map.loadedOn=date;
  if(s)try{sessionStorage.setItem('sc-daily',JSON.stringify({key:cacheKey,date,text}))}catch{}
  if(dailyCache.size>=5)dailyCache.delete(dailyCache.keys().next().value);
  dailyCache.set(cacheKey,map);
  return map
 })();
 pendingDaily.set(token,task);
 try{return await task}finally{pendingDaily.delete(token)}
}
function earliest(k){
 if(!['history','records','tables','replay','library'].includes(k))return '1991-01-01';
 const f=stationFiles[station];return [f?.start,f?.ghcn,'1991-01-01'].filter(Boolean).sort()[0]
}
function sourceOptions(){
 const meta=stationFiles[station];
 if(!meta)return '';
 const options=[['iem','IEM · '+meta.start.slice(0,4)+' onward'],['modern','IEM · since 1991']];
 if(meta.ghcn)options.push(['ghcn','GHCN · '+meta.ghcn.slice(0,4)+' onward']);
 return '<label class="sourcePick">Record series<select id="recordSeries">'+options.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label>'
}
const recordMode=()=>{
 const analysis=analyses.find(x=>x.id===location.hash.split('/')[4]&&x.station===station&&x.tool===tool);
 const selected=analysis?.values?.series||saved('series-'+station,'iem');
 return !onDemand()&&(selected==='modern'||selected==='ghcn'&&stationFiles[station]?.ghcn)?selected:'iem'
};
function eligibleMap(m,mode){
 if(mode!=='modern')return m;
 const after=d=>d>='1991-01-01';
 return Object.assign(new Map([...m].filter(([d])=>after(d))),{source:m.source,raw:m.raw,dates:m.dates.filter(after),flags:new Map([...m.flags].filter(([d])=>after(d)))})
}
function spanInfo(map){
 const end=+local(Date.now()).slice(0,4)-1;
 const days=map.dates.filter(d=>+d.slice(0,4)<=end&&map.get(d).some(Number.isFinite));
 const years=new Set(days.map(d=>+d.slice(0,4)));
 const first=+days[0]?.slice(0,4),last=+days.at(-1)?.slice(0,4);
 const gaps=[];
 for(let y=first;y<=end;y++){
  if(years.has(y))continue;
  let to=y;
  while(to<end&&!years.has(to+1))to++;
  gaps.push(y===to?y:y+'–'+to);y=to
 }
 const source=map.source==='ghcn'?'GHCN '+stationFiles[station].id:'IEM';
 return {end,source,years:years.size,label:source+' · '+(days.length?first+'–'+last:'No complete past years'),gaps:gaps.join(', ')}
}
function reviewRows(m,filter){
 const rows=[];
 for(const [d,reasons] of m.flags)if(filter(d))reasons.forEach((reason,i)=>{
  if(reason)rows.push([d,i?'Low':'High',deg(m.raw.get(d)[i]),reason])
 });
 return rows
}
function qualityPanel(m,mmdd){
 const info=spanInfo(m),review=reviewRows(m,d=>+d.slice(0,4)<=info.end);
 const attention=review.filter(r=>r[0].slice(5).startsWith(mmdd));
 const label=info.label+' · '+info.years+' years with readings';
 const counts=['High','Low'].map((name,i)=>{
  const dates=m.dates.filter(d=>+d.slice(0,4)<=info.end&&Number.isFinite(m.get(d)[i]));
  const years=new Set(dates.map(d=>+d.slice(0,4)));
  return [name,dates[0]||'—',dates.at(-1)||'—',dates.length.toLocaleString(),years.size]
 });
 return '<p class="muted">'+label+'. Current year excluded.</p>'+
  (info.gaps?'<p class="review">Missing entire years · '+info.gaps+'</p>':'')+
  (attention.length?'<p class="review">Excluded from these records · '+attention.map(r=>r.slice(0,3).join(' ')).join(', ')+' · needs review</p>':'')+
  fold('Coverage and quality checks','<div class="qcBody">'+table(['Field','First','Last','Days','Years'],counts)+'<p>Calendar dates are ranked on unrounded, available values. Some years are partial. Each source stands alone. These provisional extremes have not been adjusted for station moves or changes in observing time. Temperature normals stay at 1991–2020.</p><p>Checks include conflicting duplicates, physical bounds, reversed highs and lows, isolated jumps of 40°F or more, and daily ranges of at least 70°F. Withheld values remain below for review.</p>'+
   (review.length?table(['Date','Field','Raw °F','Reason'],review):'<p>No values withheld in this record period.</p>')+
   (stationFiles[station]?.ghcn?'<button class="pill" id="compareFiles">Compare both sources</button><div id="reconcile" role="status"></div>':'')+'</div>',review.length||'')
}
function wireComparison(id){
 const btn=$('compareFiles');if(!btn)return;
 btn.onclick=async()=>{
  btn.disabled=true;
  const box=$('reconcile');box.textContent='Checking overlapping days…';
  try{
   const [a,b]=await Promise.all([loadDaily(),loadDaily(station,'ghcn')]);
   if(id!==serial)return;
   const until=local(Date.now()).slice(0,4);
   let days=0;const counts=[0,0],adjacent=[0,0],pair=[];
   for(const [d,row] of a.raw){
    const peer=b.raw.get(d);
    if(d.slice(0,4)>=until||!peer?.every(Number.isFinite)||!row.every(Number.isFinite))continue;
    days++;
    row.forEach((v,i)=>{
     const gap=Math.abs(v-peer[i]);
     if(gap>=5){
      counts[i]++;pair.push({d,i,v,other:peer[i],gap});
      if([-1,1].some(k=>{
       const neighbor=b.raw.get(iso(Date.parse(d)+k*86400000))?.[i];
       return Number.isFinite(neighbor)&&Math.abs(v-neighbor)<=1
      }))adjacent[i]++
     }
    })
   }
   box.innerHTML='<p>Before '+until+' · '+days.toLocaleString()+' shared dates with both highs and lows. Raw values differ by at least 5°F on '+counts[0]+' highs and '+counts[1]+' lows. Of those, '+adjacent[0]+' highs and '+adjacent[1]+' lows match a neighboring GHCN day within 1°F. Observation times and revisions can differ. No values are substituted.</p>'+
    (pair.length?'<b>Largest differences</b>'+table(['Date','Field','IEM','GHCN'],pair.sort((x,y)=>y.gap-x.gap).slice(0,8).map(x=>[x.d,x.i?'Low':'High',deg(x.v),deg(x.other)])):'')
  }catch{box.textContent='Comparison unavailable. Retry when connected.';btn.disabled=false}
 }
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
  const best=col.reduce((a,b)=>!a||sign*b.v>sign*a.v||b.v===a.v&&b.d<a.d?b:a,null);
  return best?{...best,ties:col.filter(x=>x.v===best.v).length,n:col.length}:null
 })
}
function four(list){
 return list.map((r,i)=>'<div class="'+(i%2?'cool':'warm')+'"><small>'+extremes[i]+'</small><strong>'+(r?round(r.v)+'°F':'—')+'</strong><small>'+(r?r.d.slice(0,4)+(r.ties>1?' + '+(r.ties-1)+' tied':'')+' · '+r.n+' yrs':'No data')+'</small></div>').join('')
}
function recordsAtHome(map,date){
 $('period').textContent=pretty(date)+' · '+spanInfo(map).label+' · screened';
 const gaps=spanInfo(map).gaps;
 if(gaps)$('period').textContent+=' · gaps '+gaps;
 const notes=reviewRows(map,d=>d.endsWith(date.slice(5))&&d<date.slice(0,4));
 $('records').innerHTML=four(recordSet(map,date.slice(5)));
 if(notes.length)$('period').textContent+=' · '+notes.length+' held for review'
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
 return '<form class="jump" id="jump"><label for="when">Travel to a date</label><input id="when" type="date" min="'+earliest('replay')+'"  max="'+local(Date.now()).slice(0,10)+'" value="'+date+'" required><button class="pill">Go</button></form>'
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
 '<div class="replayLinks">'+(day<'1991'?'':'<button class="pill" data-page="events" data-tool="region">Regional replay →</button><a class="pill" href="'+esc(link)+'" target="_blank" rel="noopener">'+(e?.id==='storm93'?'Original Superstorm replay':'New England map replay')+' ↗</a>')+
 '<button class="link" data-compare-day="'+day+'" id="compareDay">Compare this date across years →</button></div>'+
 (!regional?'<p class="muted">The regional map covers New England and nearby airports.</p>':'')+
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
 if(!onDemand()&&day>=(stationFiles[station]?.start||'1991').slice(0,4)){
  try{
   for(let y=+from.slice(0,4);y<=+to.slice(0,4);y++){
    rows.push(...await stationReports(y===+from.slice(0,4)?from:y+'-01-01',to));
    if(id!==serial)return
   }
  }catch{rows=[]}
 }
 if(id!==serial)return;
 $('screen').removeAttribute('aria-busy');
 if(rows.length){
  reportScreen(rows);ticker(rows,e,id);
  const withheld=rows.filter(r=>r.reason||r.rawDew!=null);
  if(withheld.length)$('screen').insertAdjacentHTML('afterbegin','<p class="review">Withheld from replay extremes · '+withheld.map(r=>esc(r.time)+' '+(r.reason?deg(r.rawT)+' '+r.reason:'dew point '+deg(r.rawDew)+' above temperature')).join(', ')+'</p>');
  return
 }
 $('screen').innerHTML='<p>'+(onDemand()?'This airport has daily coverage only.':'No station reports loaded. Check coverage or retry.')+'</p><button class="link" id="retryTime">Retry</button><div id="dailyReport"></div>';
 $('retryTime').onclick=render;
 $('dailyReport').textContent='Loading daily summaries…';
 const alternatives=[...new Set((e?.peaks||[]).map(row=>row[0]))].filter(code=>code!==station&&Object.hasOwn(manifest.stations,code));
 if(alternatives.length){
  $('screen').insertAdjacentHTML('beforeend','<p>Replay this event at another reporting station</p><div class="replayLinks">'+alternatives.map(code=>'<button class="pill" data-alternate="'+code+'">'+esc(names[code]||code)+' · '+code+'</button>').join('')+'</div>');
  $('screen').querySelectorAll('[data-alternate]').forEach(b=>b.onclick=()=>go('events','replay',b.dataset.alternate,day))
 }
 const fallbackMode=recordMode()==='ghcn'||day<stationFiles[station]?.start&&stationFiles[station]?.ghcn?'ghcn':'iem';
 const daily=await loadDaily(station,fallbackMode).catch(()=>null);if(id!==serial)return;
 const subset=daily?[...daily].filter(([d])=>d>=from&&d<=to).sort(([a],[b])=>a.localeCompare(b)):[];
 $('dailyReport').innerHTML=subset.length?'<p>'+fallbackMode.toUpperCase()+' · screened daily readings</p>'+table(['Date','High °F','Low °F'],subset.map(([d,[a,b]])=>[d,deg(a),deg(b)])):daily?'No daily observations for this period.':'Could not load daily summaries. Retry when connected.'
}

// Daily columns cover the archive. Hourly columns start January 1 of each five-year block.
const dailyFields={high:['Daily high','°F'],low:['Daily low','°F'],precip:['Precipitation','in'],snow:['Snowfall','in'],depth:['Snow depth','in'],maxwind:['Peak wind or gust','mph'],minvis:['Minimum visibility','mi']};
const clockFields={T:['Temperature','°F'],Td:['Dew point','°F'],RH:['Humidity','%'],W:['Wind','mph'],G:['Gust','mph'],V:['Visibility','mi'],SLP:['Sea-level pressure','hPa'],P:['Hourly precipitation','in'],HI:['Heat index','°F'],WC:['Wind chill','°F']};
const searchCache=new Map(),lastQuery=new Map();
const queryKeys=['qSource','qTime','qField','qStart','qEnd','qMonth','qDay','qPeer','qOrder','qOp','qValue','qSecond','qTest','qLimit'];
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
async function searchColumn(code,key,time,from,to,source){
 if(key==='high'||key==='low'){
  const map=await loadDaily(code,source),i=key==='high'?0:1;
  const get=d=>map.get(d)?.[i];
  get.review=d=>map.flags.get(d)?.[i]?{raw:map.raw.get(d)[i],reason:map.flags.get(d)[i]}:null;
  return get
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
 const raw=(date,ms)=>{
  const {nums,base}=blocks.get(hourly?block(+date.slice(0,4)):1991);
  const i=(ms-base)/86400000;
  return nums[hourly?i*24+Number(time):i]
 }
 if(key!=='T')return raw;
 raw.review=(date,ms)=>{
  const {nums,base}=blocks.get(block(+date.slice(0,4))),i=(ms-base)/3600000+Number(time);
  const reason=hourlyIssue(nums[i],Number.isFinite(nums[i-1])?nums[i-1]:nums[i-2],Number.isFinite(nums[i+1])?nums[i+1]:nums[i+2]);
  return reason?{raw:nums[i],reason}:null
 };
 return raw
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
 '<form id="query"><div class="qFields">'+select('qSource','Daily temperatures',option('iem','IEM')+(stationFiles[code]?.ghcn?option('ghcn','GHCN') :''))+select('qTime','Local time',option('daily','Daily')+(limited?'':series(24,0,h=>hour(h))))+select('qField','Measurement','')+
 select('qMonth','Month',option('','All months')+months)+select('qDay','Day of month',option('','All days')+series(31,1,String))+
 cal('qStart','From','1991-01-01')+cal('qEnd','Through',end)+select('qPeer','Compare with',option('','No comparison')+peers)+select('qOrder','Rank by','')+'</div>'+
 fold('Filter by conditions','<p id="scope"></p><div class="qFields conditions"><span id="qLabel"></span>'+select('qOp','Condition',option('','Any value')+ops)+bound('qValue')+
 select('qSecond','Also require','')+select('qTest','Condition',ops)+bound('qLimit')+'</div>')+
 '<div class="row"><button class="pill" id="searchDays">Search archive</button><button type="button" class="link" id="whole">Full period</button><button type="button" class="link" id="qClear">Reset</button></div></form>'+
 '<div id="matchesDays" aria-live="polite"></div><p class="muted" id="qNotes"></p><a href="'+esc(new URL(routes().explore.patterns[2],root).href)+'" target="_blank" rel="noopener">Open the original conditions tool ↗</a>';
 const form=$('query'),out=$('matchesDays');
 const val=k=>$(k).value;
 const fields=()=>limited||val('qSource')==='ghcn'?{high:dailyFields.high,low:dailyFields.low}:val('qTime')==='daily'?dailyFields:clockFields;
 const fill=(k,html)=>{const old=val(k);$(k).innerHTML=html;if([...$(k).options].some(o=>o.value===old))$(k).value=old};
 function sync(){
  const daily=val('qTime')==='daily';
  if(!daily)$('qSource').value='iem';
  $('qSource').disabled=!daily||!stationFiles[code]?.ghcn;
  const ghcn=val('qSource')==='ghcn';
  for(const o of $('qPeer').options)o.disabled=!!o.value&&ghcn&&!stationFiles[o.value]?.ghcn;
  if($('qPeer').selectedOptions[0]?.disabled)$('qPeer').value='';
  const opts=Object.entries(fields()).map(([k,[name,unit]])=>option(k,name+' ('+unit+')')).join('');
  fill('qField',opts);fill('qSecond',option('','None')+opts);
  fill('qOrder',option('max','Highest first')+option('min','Lowest first')+option('new','Most recent')+option('old','Earliest')+
   (val('qPeer')?option('gap','Largest absolute gap')+option('above',code+' most above')+option('below',code+' most below'):''));
  $('qLabel').textContent=$('qField').selectedOptions[0].text;
  $('scope').textContent='Both conditions apply to '+code+'.';
  for(const [k,active] of [['qValue',val('qOp')],['qLimit',val('qSecond')],['qTest',val('qSecond')]]){
   $(k).disabled=!active;$(k).required=!!active
  }
  const raw=daily&&['high','low'].includes(val('qField'))&&['','high','low'].includes(val('qSecond'));
  const start=raw?stationFiles[code]?.[ghcn?'ghcn':'start']:null;
  const min=start&&start<'1991'?start:'1991-01-01';
  $('qStart').min=min;
  if(val('qStart')&&val('qStart')<min)$('qStart').value=min;
  $('qEnd').min=val('qStart')||min;
  $('whole').hidden=min==='1991-01-01';
  $('whole').textContent='Start in '+min.slice(0,4);
  $('whole').onclick=()=>{$('qStart').value=min;sync();form.requestSubmit()};
  $('qDay').setCustomValidity(val('qMonth')&&+val('qDay')>new Date(Date.UTC(2000,+val('qMonth'),0)).getUTCDate()?'Choose a valid calendar day.':'');
  $('qNotes').textContent=(limited?'On-demand airports support daily highs and lows. ':'')+
   (val('qTime')==='daily'?'Daily precipitation and snow traces count as zero.':'Hourly readings use the nearest report to the selected local hour.')+
   ' Comparisons use matching local dates and times. Missing readings are excluded. Ranking uses archive precision.'
 }
 let run=0;
 function dirty(){
  run++;out.removeAttribute('aria-busy');out.replaceChildren();$('saveAnalysis').hidden=true;
  $('searchDays').textContent='Search archive'
 }
 form.oninput=dirty;
 form.onchange=()=>{dirty();sync()};
 form.addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true);
 function setup(q){
  form.reset();$('qSource').value=q.qSource||'iem';$('qTime').value=q.qTime||'daily';$('qPeer').value=q.qPeer||'';sync();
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
  out.setAttribute('aria-busy','true');out.textContent='Reading station data…';if(jump)out.scrollIntoView({block:'start'});$('searchDays').textContent='Searching…';
  try{
   const [name,unit]=fields()[q.qField],other=fields()[q.qSecond];
   const readCol=(s,k)=>searchColumn(s,k,q.qTime,q.qStart,q.qEnd,q.qSource);
   const [primary,peer,second]=await Promise.all([readCol(code,q.qField),q.qPeer&&readCol(q.qPeer,q.qField),q.qSecond&&q.qSecond!==q.qField&&readCol(code,q.qSecond)]);
   if(!alive())return;
   const rows=[],held=[];let possible=0,available=0;
   for(let t=Date.parse(q.qStart),last=Date.parse(q.qEnd);t<=last;t+=86400000){
    const d=iso(t);
    if(q.qMonth&&+d.slice(5,7)!==+q.qMonth||q.qDay&&+d.slice(8)!==+q.qDay)continue;
    possible++;
    const a=primary(d,t),b=peer?peer(d,t):null,c=second?second(d,t):a;
    const marked=[[code,q.qField,primary],[q.qPeer,q.qField,peer],[code,q.qSecond,second]].flatMap(([s,k,col])=>{
     const issue=col?.review?.(d,t);
     return issue?[[d,s,k,issue.raw,issue.reason]]:[]
    });
    if(marked.length){held.push(...marked);continue}
    if(!Number.isFinite(a)||peer&&!Number.isFinite(b)||!Number.isFinite(c))continue;
    available++;
    if(!test(a,q.qOp,+q.qValue)||other&&!test(c,q.qTest,+q.qLimit))continue;
    const diff=peer?Math.round((a-b)*100)/100:null;
    const score={max:a,min:-a,new:t,old:-t,gap:Math.abs(diff),above:diff,below:-diff}[q.qOrder];
    rows.push({d,a,b,c,diff,score})
   }
   rows.sort((x,y)=>y.score-x.score||y.d.localeCompare(x.d));
   rows.forEach((r,i)=>r.rank=i&&r.score===rows[i-1].score?rows[i-1].rank:i+1);
   lastQuery.set(code,q);$('saveAnalysis').hidden=false;
   const fmt=(x,u=unit)=>u==='°F'?deg(x):u==='%'?esc(pct(x)):String(x);
   const heading=(q.qTime==='daily'&&['high','low'].includes(q.qField)?q.qSource.toUpperCase()+' · ':'')+name+' · '+(q.qTime==='daily'?'Daily':hour(+q.qTime)+' local')+' · '+unit;
   const period=[q.qStart+' – '+q.qEnd,q.qMonth&&$('qMonth').selectedOptions[0].text,q.qDay&&'Day '+q.qDay,$('qOrder').selectedOptions[0].text].filter(Boolean).join(' · ');
   const rule=(key,op,n)=>fields()[key][0]+' '+$(op).selectedOptions[0].text+' '+n+' '+fields()[key][1];
   const rules=[q.qOp&&rule(q.qField,'qOp',q.qValue),other&&rule(q.qSecond,'qTest',q.qLimit)].filter(Boolean);
   out.innerHTML='<h2>'+rows.length.toLocaleString()+' matching '+(rows.length===1?'day':'days')+'</h2><p>'+esc(heading)+'</p><p class="muted">'+esc(period)+(q.qEnd.slice(0,4)===local(Date.now()).slice(0,4)?' · Current year preliminary':'')+'</p>'+
    (rules.length?'<p>'+esc(code+' · '+rules.join(' and '))+'</p>':'')+
    '<p class="muted">'+available.toLocaleString()+' of '+possible.toLocaleString()+' dates have all required readings. '+(possible-available).toLocaleString()+ ' excluded for missing or withheld readings.</p>';
   if(held.length){
    out.insertAdjacentHTML('beforeend',fold('Withheld before filtering','<button class="link" id="qReview">Export review CSV</button>'+table(['Date','Airport','Field','Raw °F','Reason'],held.map(([d,s,k,v,r])=>[d,s,esc(fields()[k][0]),deg(v),r])),held.length));
    $('qReview').onclick=()=>{
     const csv=[['Date','Station','Variable','Raw F','Review reason','Source','Local hour'],...held.map(r=>[...r,q.qSource,q.qTime])].map(r=>r.join(',')).join('\r\n');
     const a=document.createElement('a');a.download=code+'-review.csv';a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
    }
   }
   if(!rows.length){out.insertAdjacentHTML('beforeend','<p>'+(available?'Try a wider threshold or remove a condition.':'Try another measurement, airport or date range.')+'</p>');return}
   const avg=k=>Math.round(rows.reduce((s,r)=>s+r[k],0)/rows.length*100)/100;
   const summary=peer?[[code+' mean',avg('a')],[q.qPeer+' mean',avg('b')],['Mean gap',avg('diff')]]:[['Lowest',Math.min(...rows.map(r=>r.a))],['Average',avg('a')],['Highest',Math.max(...rows.map(r=>r.a))]];
   const displayUnit=unit==='%'?'':unit==='°F'?'F':' '+unit;
   out.insertAdjacentHTML('beforeend','<div class="qStats">'+summary.map(([label,n],i)=>'<div>'+label+'<strong>'+ (peer&&i===2&&unit==='%'?round(n)+' pp':fmt(n)+displayUnit)+'</strong></div>').join('')+'</div>'+
    (peer?'<p class="muted">Gap = '+code+' − '+q.qPeer+(unit==='%'?' in percentage points':'')+'.</p>':'')+
    '<div class="row"><span>Choose a date to replay it.</span><button class="link" id="qExport">Export CSV</button></div><div id="qList"></div><div class="row"><button class="pill" id="qPrev">Previous</button><span id="qPage"></span><button class="pill" id="qNext">Next</button></div>');
   const head=['Rank','Date',code,...(peer?[q.qPeer,'Gap']:[]),...(second?[other.join(' ')]:[])];
   let offset=0;
   function draw(){
    $('qList').innerHTML=table(head,rows.slice(offset,offset+20).map(r=>[r.rank,'<button class="link" data-clock="'+q.qTime+'" data-measure="'+q.qField+'" data-travel="'+r.d+'">'+r.d+'</button>',fmt(r.a),...(peer?[fmt(r.b),unit==='%'?round(r.diff)+' pp':fmt(r.diff)]:[]),...(second?[fmt(r.c,other[1])]:[])]));
    $('qPage').textContent=(offset+1)+'–'+Math.min(offset+20,rows.length);
    $('qPrev').disabled=!offset;$('qNext').disabled=offset+20>=rows.length
   }
   for(const [key,n] of [['qPrev',-20],['qNext',20]])$(key).onclick=()=>{offset+=n;draw();$('qList').scrollIntoView({block:'start'})};
   $('qExport').onclick=()=>{
    const header=['Rank','Local date','Local hour','Source',code+' '+name+' '+unit,...(peer?[q.qPeer+' '+name+' '+unit,code+' minus '+q.qPeer+' '+(unit==='%'?'pp':unit)]:[]),...(second?[code+' '+other.join(' ')]:[]),'Quality screen'];
    const csv=[header,...rows.map(r=>[r.rank,r.d,q.qTime,q.qSource,r.a,...(peer?[r.b,r.diff]:[]),...(second?[r.c]:[]),'Eligible'])].map(r=>r.join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download=code+'-'+q.qField+'-'+q.qStart+'-'+q.qEnd+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
   };
   draw();if(jump)out.scrollIntoView({block:'start'})
  }catch(err){if(alive()){out.textContent='Unable to load the requested archive. Try searching again.';console.error(err)}}
  finally{if(alive()){out.removeAttribute('aria-busy');$('searchDays').textContent='Search archive'}}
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
 const dated=['history','records','tables','hour','hourly','region','extremes','analogs','minute','coast','compare','graphs'].includes(tool);
 $('main').innerHTML='<div class="viewer"><button data-page="'+page+'">← '+nav[page]+'</button>'+'<button id="saveAnalysis" hidden>Save analysis</button>'+pinButton(page,tool)+'</div><div id="analysisName" class="muted"></div>'+mast(title)+
 (dated?'<div class="datebar"><label for="date">Local date</label><input id="date" type="date" min="'+earliest(tool)+'"  max="'+local(Date.now()).slice(0,10)+'" value="'+day+'"></div>':'')+
 '<section class="panel" id="content" aria-live="polite">Reading station data…</section>'+foot();
 if(dated)$('date').onchange=e=>{if(e.target.value&&e.target.validity.valid)go(page,tool,station,e.target.value)};
 const box=$('content');
 if(tool!=='methods')$('main').querySelector('.mast h1').insertAdjacentHTML('beforeend',info(tool));
 box.classList.add('busy');
 const hasRecords=['history','records','tables'].includes(tool),mode=hasRecords?recordMode():'iem';
 if(hasRecords){
  box.insertAdjacentHTML('beforebegin',sourceOptions());
  if($('recordSeries')){
   $('recordSeries').value=mode;
   $('recordSeries').onchange=e=>{
    save('series-'+station,e.target.value);
    go(page,tool)
   }
  }
 }
 if(blocked(page,tool)){box.classList.remove('busy');box.textContent='Choose a full-archive station for this view.';return}
 try{
  if(tool==='storm93'){go('events','replay',station,'1993-03-13');return}
  if(stageViews[tool]){await studio(box,id,link);return}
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
   if(!onDemand())$('jump').insertAdjacentHTML('afterend','<button class="link" data-page="events" data-tool="discover">Find events by conditions and duration →</button>');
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
    '<div class="row"><span class="muted" id="range"></span><button class="link" id="resetHours" hidden>Reset view</button></div><div id="hourPlot" class="plotBox"></div><div id="hourTable"></div>';
   const draw=()=>{
    const part=$('hours').selectedIndex,wet=$('moisture').checked;
    $('resetHours').hidden=!part&&!wet;
    $('range').textContent=part?$('hours').selectedOptions[0].text:'';
    const head=['Hour','Mean','10th–90th','Years'];
    if(wet)head.push('Dew point','Humidity');
    const hours=range(0,23).filter(i=>!part||Math.floor(i/6)===part%4);
    const col=(k,n)=>hours.map(i=>rows[start+i]?.[k]?.[n]);
    drawSeries($('hourPlot'),pretty(day)+' · 1991–2020',hours.map(hour),[['Mean',col(0,1)],...(wet?[['Dew point',col(1,1),true]]:[])],{bands:[['Extremes',col(0,5),col(0,7)],['Middle 80%',col(0,2),col(0,4)]]});
    $('hourTable').innerHTML=table(head,rows.slice(start,start+24).flatMap(([t,td,rh],i)=>{
     if(part&&Math.floor(i/6)!==part%4)return [];
     const cells=[hour(i),deg(t?.[1]),t?deg(t[2])+' – '+deg(t[4]):'—',t?.[0]||0];
     if(wet)cells.push(deg(td?.[1]),esc(pct(rh?.[1])));
     return [cells]
    }))
   };
   $('hours').onchange=$('moisture').onchange=draw;
   $('resetHours').onclick=()=>{$('hours').selectedIndex=0;$('moisture').checked=false;draw()};
   draw();return
  }
  if(onDemand())box.textContent='Loading daily summaries from IEM since 1991. This can take up to a minute…';
  const map=eligibleMap(await loadDaily(station,mode==='ghcn'?'ghcn':'iem'),mode);if(id!==serial)return;
  const date=local(Date.now()).slice(0,10);
  const entries=[...map].filter(([d])=>d<date&&(!hasRecords||d.slice(0,4)<date.slice(0,4))).sort((a,b)=>a[0].localeCompare(b[0]));
  const displayRows=rows=>table(['Date','Daily high','Daily low'],rows.map(([d,[a,b]])=>[d,deg(a),deg(b)]));
  const mmdd=day.slice(5);
  if(tool==='records'||tool==='history'){
   box.innerHTML='<button class="link" data-travel="'+day+'">Replay this date →</button>'+(tool==='history'?'<h2>'+day+'</h2>'+displayRows([[day,map.get(day)||[null,null]]]):'')+'<h2>'+pretty(day)+' · Daily extremes</h2>'+qualityPanel(map,mmdd)+'<div class="records">'+four(recordSet(map,mmdd))+'</div>'+
    fold('Entire series · four extremes','<div class="qcBody">All calendar dates through '+(+date.slice(0,4)-1)+'<div class="records">'+recordSet(map,'').map((r,i)=>'<div><small>'+extremes[i]+'</small><strong>'+(r?deg(r.v):'—')+'</strong><small>'+(r?r.d+(r.ties>1?' + '+(r.ties-1)+' tied':''):'')+'</small></div>').join('')+'</div></div>')+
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
   box.innerHTML='<h2>'+pretty(day,{month:'long'})+' · Daily records</h2>'+qualityPanel(map,day.slice(5,7))+'<p>First year shown for ties.</p>'+table(['Date',...extremes],rows)
  }else if(tool==='climate'){
   const rows=Array.from({length:12},(_,i)=>{
    const ds=entries.filter(([d])=>d>='1991-01-01'&&d.slice(0,4)<='2020'&&+d.slice(5,7)===i+1);
    return [pretty('2000-'+String(i+1).padStart(2,'0')+'-01',{month:'short'}),...[0,1].map(k=>{
     const a=ds.map(([,r])=>r[k]).filter(Number.isFinite);
     return a.length?deg(a.reduce((v,x)=>v+x,0)/a.length):'—'
    })]
   });
   box.innerHTML='<h2>Monthly averages · 1991–2020</h2><p class="muted">Average of available daily readings in °F. Years with gaps contribute fewer observations.</p>'+table(['Month','Average high','Average low'],rows)
  }
  wireComparison(id);
  box.insertAdjacentHTML('beforeend','<p class="muted">'+(map.source==='ghcn'?'NOAA GHCN-Daily':'Iowa Environmental Mesonet')+' daily summaries. Missing values appear as dashes.</p><a target="_blank" rel="noopener" href="'+esc(new URL(link,root).href)+'">Open detailed analysis ↗</a>')
 }catch{if(id===serial)box.innerHTML='<p>Station data unavailable. Try another date or station.</p><button class="pill" id="again">Retry</button>';if(id===serial)$('again').onclick=render}finally{box.classList.remove('busy')}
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

// Chart controls share the same data and cursor in compact and expanded views.
function theme(){
 const mode=saved('theme','auto'),dark=mode==='dark'||mode==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches;
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.querySelector('meta[name=theme-color]').content=dark?'#122531':'#fafbf9';
 chart?.()
}
function download(blob,name){
 const a=document.createElement('a');a.download=station+'-'+name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function drawSeries(el,title,labels,lines,{bands=[],unit='°F',at=labels.length-1,home=false}={}){
 const keep=home&&$('scrub')?+$('scrub').value:null;
 const previous=home&&el.dataset.ready;
 if(el.closest('dialog')){el.pending=()=>drawSeries(el,title,labels,lines,{bands,unit,home,at});return}
 const n=labels.length;
 el.dataset.ready='1';
 const palette=['#00877b','#b65a22','#657c9e','#924780'],dark=['#62ddc9','#ffba79','#a9c1ec','#efa8ed'];
 const colors=()=>document.documentElement.dataset.theme==='dark'?dark:palette;
 const fmt=v=>Number.isFinite(v)?(unit==='°F'?deg(v):unit==='%'?pct(v):+v.toFixed(2)+' '+unit):'—';
 const legend=lines.map(([label,,dash],k)=>'<span class="key k'+k+' '+(dash?'dash':'')+'">'+esc(label)+'</span>').join('')+bands.map(([label],k)=>'<span class="key shade b'+k+'">'+esc(label)+'</span>').join('');
 el.innerHTML='<div class="plotHead">'+esc(title)+'</div><div class="keys" id="legend">'+legend+'</div><canvas id="curve" aria-label="'+esc(title)+'"></canvas><input id="scrub" type="range" min="0" max="'+(n-1)+'" aria-label="Inspect chart"><div id="detail" aria-live="polite"></div><div class="actions"><button type="button" data-act="minus" aria-label="Zoom out">−</button><button type="button" data-act="plus" aria-label="Zoom in">+</button><button type="button" data-act="all">Reset</button><button type="button" data-act="expand">Expand</button><button type="button" data-act="png">PNG ↓</button></div>';
 const c=$('curve'),slider=$('scrub'),detail=$('detail'),holder=el.parentElement;
 let len=n,start=0,dialog;
 slider.value=previous?keep:at;
 const paint=()=>{
  if(!c.isConnected||!c.clientWidth)return;
  const w=c.clientWidth,h=c.clientHeight,z=Math.max(2,devicePixelRatio),a=+slider.value;
  if(a<start)start=a;if(a>=start+len)start=a-len+1;
  const idx=Array.from({length:len},(_,i)=>start+i);
  const nums=idx.flatMap(i=>lines.map(l=>l[1][i]).concat(bands.flatMap(b=>[b[1][i],b[2][i]]))).filter(Number.isFinite);
  const min=nums.length?Math.min(...nums):0,max=nums.length?Math.max(...nums):1;
  const range=Math.max(1,max-min);
  c.width=w*z;c.height=h*z;const g=c.getContext('2d');g.scale(z,z);
  const style=getComputedStyle(document.documentElement);
  g.fillStyle=style.getPropertyValue('--surface');g.fillRect(0,0,w,h);
  const x=i=>38+(w-63)*(i-start)/Math.max(len-1,1),y=v=>h-31-(h-50)*(v-min)/range;
  g.font='12px system-ui';g.textAlign='right';
  const steps=unit==='°F'?Math.max(1,Math.min(4,Math.floor(range))):4;
  for(let j=0;j<=steps;j++){
   const value=min+j*range/steps;
   g.fillStyle=style.getPropertyValue('--muted');g.fillText(unit==='°F'?deg(value):+value.toFixed(1),33,y(value)+4);
   g.strokeStyle=style.getPropertyValue('--line');g.beginPath();g.moveTo(38,y(value));g.lineTo(w-24,y(value));g.stroke()
  }
  g.textAlign='center';
  const ticks=Math.min(len-1,Math.max(1,Math.floor(w/78)));
  for(let j=0;j<=ticks;j++){const i=start+Math.round(j*(len-1)/(ticks||1));g.fillText(labels[i].replace(/^\d{4}-/,''),x(i),h-7)}
  bands.forEach(([,lo,hi],k)=>{
   g.fillStyle=colors()[k?0:2]+(k?'32':'1c');
   for(const i of idx.slice(1)){
    if(![lo[i-1],hi[i-1],lo[i],hi[i]].every(Number.isFinite))continue;
    g.beginPath();g.moveTo(x(i-1),y(lo[i-1]));g.lineTo(x(i),y(lo[i]));g.lineTo(x(i),y(hi[i]));g.lineTo(x(i-1),y(hi[i-1]));g.fill()
   }
  });
  lines.forEach(([,arr,dash],k)=>{
   g.strokeStyle=g.fillStyle=colors()[k];g.lineWidth=2.5;g.setLineDash(dash?[6,4]:[]);g.beginPath();
   for(const i of idx)if(Number.isFinite(arr[i]))g[i===start||!Number.isFinite(arr[i-1])?'moveTo':'lineTo'](x(i),y(arr[i]));
   g.stroke();g.setLineDash([]);
   for(const i of idx)if(Number.isFinite(arr[i])&&(i===a||len<36||!Number.isFinite(arr[i-1])&&!Number.isFinite(arr[i+1]))){
    g.beginPath();g.arc(x(i),y(arr[i]),i===a||!Number.isFinite(arr[i-1])&&!Number.isFinite(arr[i+1])?4:2,0,Math.PI*2);g.fill()
   }
  });
  g.fillStyle=style.getPropertyValue('--muted');g.fillRect(x(a),6,1,h-31);
  detail.textContent=[labels[a],...lines.filter(([name,arr])=>name!=='Observed'||valid(arr[a])||!home).map(([name,arr])=>name+' '+fmt(arr[a])),...bands.map(([name,l,u,sizes])=>name+' '+fmt(l[a])+' to '+fmt(u[a])+(sizes?.[a]?' (n='+sizes[a]+')':''))].join(' · ');
  slider.setAttribute('aria-valuetext',detail.textContent);
  el.querySelector('[data-act=minus]').disabled=len===n;el.querySelector('[data-act=plus]').disabled=len<=4
 };
 let drag;
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag={x:e.offsetX,start,at:+slider.value}};
 c.onpointermove=e=>{
  if(!drag)return;
  const delta=Math.round((drag.x-e.offsetX)*(len-1)/(c.clientWidth-63));
  if(len<n&&Math.abs(e.offsetX-drag.x)>5){
   drag.moved=true;start=Math.max(0,Math.min(n-len,drag.start+delta));slider.value=drag.at+start-drag.start
  }else slider.value=start+Math.round((e.offsetX-38)*(len-1)/(c.clientWidth-63));
  paint()
 };
 c.onpointerup=e=>{if(drag&&!drag.moved)c.onpointermove(e);drag=null};
 c.onpointercancel=()=>drag=null;
 el.onclick=e=>{
  const k=e.target.dataset.act;if(!k)return;
  if(k==='png'){
   const out=document.createElement('canvas');out.width=Math.max(c.width,780);out.height=c.height+170;
   const g=out.getContext('2d');g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--surface');g.fillRect(0,0,out.width,out.height);
   g.fillStyle=getComputedStyle(document.body).color;g.font='bold 25px system-ui';g.fillText(station+' · '+title+' · '+unit,20,36,out.width-40);
   g.font='22px system-ui';g.fillText(labels[start]+' – '+labels[start+len-1],20,72);
   g.drawImage(c,0,86,out.width,c.height);
   lines.forEach(([l],i)=>{g.fillStyle=colors()[i];g.fillText(l,20+i*(out.width-40)/lines.length,out.height-52,(out.width-50)/lines.length)});
   g.fillStyle=getComputedStyle(document.body).color;g.fillText(bands.map(b=>b[0]).join(' · ')+'   Station Climate',20,out.height-15,out.width-40);
   out.toBlob(blob=>download(blob,'chart.png'));return
  }
  if(k==='expand'){
   if(dialog){dialog.close();return}
   dialog=document.createElement('dialog');dialog.className='widePlot';document.body.append(dialog);dialog.append(el);
   const btn=e.target;btn.textContent='Close';
   dialog.onclose=()=>{holder.append(el);dialog.remove();dialog=null;btn.textContent='Expand';paint();btn.focus();const next=el.pending;el.pending=null;next?.()};
   dialog.showModal();btn.focus()
  }else{
   len=k==='all'?n:k==='minus'?Math.min(n,len*2):Math.max(4,Math.ceil(len/2));
   start=Math.max(0,Math.min(n-len,+slider.value-Math.floor(len/2)))
  }
  paint()
 };
 chart=paint;slider.oninput=paint;paint()
}
function plot(norm,f,h,date,o){
 const panel=$('curvePanel'),series=Array(24).fill(null),obs=Array(24).fill(null);
 if(!panel)return;
 f?.hourly?.time.forEach((s,i)=>{if(s.startsWith(date))series[+s.slice(11,13)]=f.hourly.temperature_2m[i]});
 const stamp=Date.parse(o?.utc_valid);
 if(!o?.archived&&Number.isFinite(stamp)&&local(stamp).startsWith(date)&&Number.isFinite(o['airtemp[F]'])){
  const report=local(stamp);
  obs[Math.min(23,+report.slice(11,13)+(+report.slice(14,16)>=30?1:0))]=o['airtemp[F]']
 }
 const model=series.some(Number.isFinite),actual=obs.some(Number.isFinite);
 const col=(k,j)=>Array.from({length:24},(_,i)=>norm?.[i]?.[k]?.[j]);
 $('sub').textContent='Hourly temperature · °F'+(norm?' · 1991–2020 reference':'');
 if(!model&&!norm&&!actual){$('sub').textContent='Hourly temperature data unavailable.';return}
 let el=$('homePlot');
 if(!el){
  el=document.createElement('div');el.className='plotBox';el.id='homePlot';
  for(const id of ['legend','curve','scrub','detail'])$(id).remove();
  panel.append(el)
 }
 drawSeries(el,'Today · '+date,Array.from({length:24},(_,i)=>hour(i)),[...(model?[['Forecast',series,true]]:[]),...(actual?[['Observed',obs]]:[]),...(norm?[['Median',col(9,2)]]:[])],{home:true,at:h,bands:norm?[['Hourly extremes',col(0,5),col(0,7),col(0,0)],['Middle 80%',col(9,1),col(9,3),col(9,0)]]:[]})
}


// Shared source notes and consistent navigation for the analysis screens.
const D=86400000,valid=Number.isFinite,offset=(d,n)=>iso(Date.parse(d)+D*n);
const mean=a=>{const b=a.filter(valid);return b.length?b.reduce((x,y)=>x+y,0)/b.length:null};
const quant=(a,q)=>{const v=a.filter(valid).sort((a,b)=>a-b);if(!v.length)return null;const j=(v.length-1)*q;return v[Math.floor(j)]+(j%1)*(v[Math.ceil(j)]-v[Math.floor(j)])};
const methods={
 today:'The dot is the latest available station report today, placed at the nearest hour within the day. The dashed forecast is Open-Meteo model output. The inner band spans the 10th to 90th percentiles for that hour within ±7 days in 1991–2020. The outer shading shows the observed minimum and maximum for the exact date and hour in those years. The two bands can cross.',
 records:'Daily highs and lows are ranked independently at source precision. Years with readings are counted per field and ties show the earliest date. Current-year readings and unresolved values are excluded. The default series uses the entire IEM file. GHCN is kept separate.',
 quality:'Coverage is the number of usable daily observations divided by calendar days from the first reported day through the last completed year. A missing year has no qualifying reading for that field. Historical identifiers come from the published airport directory. Station moves have not been reconciled.',
 patterns:'Dates and clock hours are local at each airport. A match requires every selected field. The denominator includes missing and withheld dates matching the calendar filters. Ranked ties share a rank. Review CSV contains excluded readings.',
 graphs:'The reference is the same calendar day in 1991–2020. The middle band uses the 10th and 90th percentiles. The broad band shows screened prior-year extremes. Departures subtract the same-date mean. Accumulations sum reported precipitation only. Missing dates are gaps.',
 compare:'Both stations use IEM daily summaries on matching local dates. The difference is the selected airport minus its peer. Times in different zones are not simultaneous.',
 coast:'Compares hourly airport temperatures at matching local hours. A negative gap means the first airport was cooler. This is a temperature contrast, not a diagnosis of sea breeze.',
 seasons:'Use the first qualifying day in the specified season and the last qualifying day for spring frost. Require at least 90% coverage of the listed period. Missing days can change a date.',
 trends:'Annual means use the selected high, low or midpoint of paired highs and lows. Require at least 90% of calendar days. The fitted slope uses ordinary least squares on qualifying years only. A station move may affect the result.',
 calendar:'Daily departures subtract the 1991–2020 mean for the exact calendar day. February 29 uses leap years only. Dashes mean unavailable or screened.',
 discover:'Consecutive local hours or days must meet the selected rule. A missing observation ends a run. Only runs within the requested years are counted. Results are screening candidates.',
 analogs:'Rank complete 24-hour curves for the selected variable by root mean squared difference from the target day. Skip the target year and compare within 15 calendar days of the anniversary. Smaller differences are closer.',
 region:'Each frame uses the nearest routine local-hour report at New England and nearby stations. A dash indicates no reading. No spatial interpolation. This is an observation replay.',
 forecasts:'NWS gridded forecasts paired with airport reports. Lead time is measured from forecast reference to valid time. Bias is mean forecast minus observed. MAE averages absolute errors. RMSE is the square root of mean squared errors. Multiple cycles can verify at one time.',
 rankings:'U.S. climate archive, 1991–2025. Use qualifying station years. Means weight observed days, while threshold counts are averaged per qualifying year. At least 80% of requested years must be available.',
 national:'Recent IEM airport reports matched to U.S. airport identifiers and coordinates. Only reporting stations count. These are preliminary observations, with no guarantee of nationwide completeness.',
 extremes:'Ranks reporting airports in this archive on the selected local date. Stations without an eligible reading are left out. This is a station sample.',
 comfort:'Counts observed hours inside the inclusive temperature range and at or below the wind limit. The end hour is exclusive. Percentages use hours with all required measurements.',
 work:'Count consecutive usable hours within each local day under your selected temperature and wind limits with zero reported hourly precipitation. A missing hour interrupts a window. These retrospective summaries do not establish safe operating limits.',
 wind:'Monthly wind speed is the arithmetic mean of available routine hourly observations in mph. The 90th percentile uses linear interpolation. Surface observations do not estimate hub-height production.',
 minute:'IEM ASOS minute reports by UTC hour. Require at least 45 distinct minute readings. Mean speeds and maximum reported gusts convert knots to mph. The clock here is UTC.',
 replay:'Annual CSVs contain individual airport reports at local wall times. Steps are observations with uneven spacing. Daily summaries can differ from report peaks. Isolated temperature jumps are withheld.',
 hour:'Hourly climatology uses available routine reports from 1991–2020. The table shows the exact calendar date and local hour. Percentiles and means come from the prebuilt hourly archive.',
 climate:'Monthly means use all available screened daily highs or lows in 1991–2020, weighted by the number of contributing days.',
 now:'Open-Meteo supplies hourly temperatures and weather codes. Each daily precipitation percentage is the highest hourly chance for that local day.'
};
for(const [k,v] of Object.entries({hourly:'hour',history:'records',tables:'records',library:'replay',catalog:'discover',long:'records',unusual:'discover',storm93:'replay'}))methods[k]=methods[v];
function info(k){return '<button class="about" data-info="'+k+'" aria-label="About this calculation">ⓘ</button>'}
document.addEventListener('click',e=>{
 const key=e.target.closest('[data-info]')?.dataset.info;if(!methods[key])return;
 const d=document.createElement('dialog');d.setAttribute('aria-label','Calculation notes');
 d.innerHTML='<div class="row"><h2>How it works</h2><button class="square" aria-label="Close">×</button></div><p>'+esc(methods[key])+'</p><button class="link" data-page="more" data-tool="methods">Data & Methods →</button>';
 d.onclick=e=>{if(e.target.closest('button'))d.close()};d.onclose=()=>d.remove();document.body.append(d);d.showModal()
});
const stageViews={compare:compareView,coast:compareView,graphs:graphView,calendar:calendarView,trends:annualView,seasons:annualView,long:profileView,quality:profileView,methods:methodsView,analogs:analogView,discover:findView,catalog:findView,unusual:findView,region:regionView,forecasts:verifyView,national:nationalView,rankings:rankView,extremes:regionalView,comfort:hoursView,work:hoursView,wind:hoursView,minute:minuteView};
const opt=(name,label,items,value)=>'<label>'+label+'<select name="'+name+'">'+items.map(x=>{
 const [v,t]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(v)+'" '+(String(value)===String(v)?'selected':'')+'>'+esc(t)+'</option>'
}).join('')+'</select></label>';
const range=(a,b)=>Array.from({length:Math.max(0,b-a+1)},(_,i)=>a+i);
const field=(k,t,v,a,b)=>'<label>'+t+'<input name="'+k+'" type="number" required min="'+a+'" max="'+b+'" value="'+v+'"></label>';
const yearSelect=(k,t,v,a=1991,b=manifest.last)=>opt(k,t,range(a,b).reverse(),v);
const peer=()=>opt('peer','Compare with',Object.keys(manifest.stations).filter(k=>k!==station).map(k=>[k,k+' · '+names[k]]),station==='KCON'?'KPSM':'KCON');
const metricChoice=()=>opt('metric','Daily reading',[['hi','High'],['lo','Low'],['avg','High/low midpoint']]);
const measure=(r,k)=>k==='avg'?r?.every(valid)?mean(r):null:r?.[k==='lo'?1:0];
const months=range(1,12).map(i=>pretty('2000-'+String(i).padStart(2,'0')+'-01',{month:'short'}));
const dayLink=(d,k='replay')=>'<button class="link" data-page="'+(k==='replay'?'events':'explore')+'" data-tool="'+k+'" data-when="'+d+'">'+d+'</button>';
function studio(box,id,link){
 const name=tool,code=station,def=stageViews[name](),savedView=analyses.find(a=>a.id===location.hash.split('/')[4]&&a.station===code&&a.tool===name);
 box.innerHTML=(def.controls?'<form id="study"><div class="qFields">'+def.controls+'</div><button class="pill" id="apply">Update results</button></form>':'')+
 '<div id="result" aria-live="polite"></div>'+
 (name==='methods'?'':'<p class="muted note">'+esc(methods[name])+'</p><button class="link" data-page="more" data-tool="methods">Data & Methods</button> · <a class="advanced" href="'+esc(new URL(link,root).href)+'" target="_blank" rel="noopener">Original advanced view ↗</a>');
 const form=$('study'),out=$('result');
 let run=0;
 if(form){
  const config=savedView?.values.study||carryStudy;
  for(const el of form.elements){
   const v=config?.[el.name];
   if(v!=null&&(!el.options||[...el.options].some(o=>o.value===v)))el.value=v
  }
  form.oninput=()=>{run++;form.dataset.dirty='1';$('saveAnalysis').hidden=true;out.innerHTML='<p>Update results to apply your changes.</p>';out.removeAttribute('aria-busy')};
  form.onsubmit=e=>{e.preventDefault();start().then(()=>analysisControls(id))}
 }
 async function start(){
  const token=++run,q=form?Object.fromEntries(new FormData(form)):{};
  const alive=()=>id===serial&&run===token;
  chart=null;out.setAttribute('aria-busy','true');out.innerHTML='<p>Loading '+esc(routes()[page][tool][0])+'…</p>';
  if(form)delete form.dataset.dirty;
  const waiting=setTimeout(()=>{
   if(!alive())return;
   out.innerHTML='<p>Still reading the archive…</p><button class="link" id="cancelStudy">Cancel</button>';
   $('cancelStudy').onclick=()=>{
    run++;ctrl.abort();ctrl=new AbortController();box.classList.remove('busy');out.removeAttribute('aria-busy');
    if(form)form.dataset.dirty='1';$('saveAnalysis').hidden=true;
    out.innerHTML='<p>Search stopped.</p><button id="again" class="pill">Retry</button>';
    $('again').onclick=()=>start().then(()=>analysisControls(id))
   }
  },4000);
  try{
   const res=await def.run(q,alive);if(!alive())return;
   const {body='',plot,head,rows=[],cells,after}=res;
   out.innerHTML=body+(plot?'<div class="plotBox" id="studyPlot"></div>':'')+(head&&rows.length?'<div class="row"><b>'+rows.length.toLocaleString()+' rows</b><button class="link" id="export">CSV ↓</button></div><div id="listing"></div><button class="link" id="nextRows">Show more</button>':head?'<p>No qualifying observations in this selection.</p>':'');
   if(plot)drawSeries($('studyPlot'),...plot);
   if(head&&rows.length){
    let count=0;
    const more=()=>{count+=50;$('listing').innerHTML=table(head,rows.slice(0,count).map(r=>cells?cells(r):r.map(v=>esc(v??'—'))));$('nextRows').hidden=rows.length<=count};
    more();$('nextRows').onclick=more;
    $('export').onclick=()=>{
     const csv=[['Selected airport',...head],...rows.map(r=>[code,...r])].map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
     download(new Blob([csv],{type:'text/csv'}),name+'.csv')
    }
   }
   after?.(savedView?.values.frame)
  }catch(e){
   if(!alive())return;
   out.innerHTML='<p class="review">'+esc(e.user||'Could not load this selection. Check station coverage or retry.')+'</p><button class="pill" id="again">Retry</button>';
   $('again').onclick=()=>start().then(()=>analysisControls(id))
  }finally{clearTimeout(waiting);if(alive())out.removeAttribute('aria-busy')}
 }
 return start()
}
function check(ok,user){if(!ok)throw Object.assign(Error(user),{user})}
function stats(items){return '<div class="facts">'+items.map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'}
function methodsView(){
 return {run:async()=>({body:'<h2>Where the numbers come from</h2><p>All times are local to the airport unless marked UTC. Temperatures display in whole °F. Ranking, averages and exports use archive precision. A dash means missing or withheld. A reported zero is a measurement.</p>'+
 '<button class="link" data-page="more" data-tool="quality">'+station+' · Coverage and station details →</button>'+
 fold('Sources and updates','<div class="note"><a href="https://mesonet.agron.iastate.edu/" target="_blank" rel="noopener">Iowa Environmental Mesonet</a> supplies station observations and daily summaries. NOAA GHCN-Daily is a separate record. Station identity and reporting windows may change. Forecasts use Open-Meteo. Verification uses archived NWS grids.<p><a href="'+data+'index.json">Station index</a> · <a href="'+data+'hourly.json">Hourly inventory</a> · <a href="https://github.com/dsmichaud/climate-data">Data repository</a></p></div>')+
 fold('Quality checks and uncertainty','<p class="note">We hold conflicting duplicates, inverted pairs, temperatures at or beyond −90°F or 140°F, isolated changes of at least 40°F against both neighbors and unexplained daily ranges of at least 70°F. Checks can flag real weather and miss errors. Precomputed hourly normals, ranking files, forecasts and advanced tools have their own processing. These records are provisional. Missing values are never replaced with zero. Current-year data may change.</p>')+
 [['Today','today'],['Daily records','records'],['Local-hour averages','hour'],['Historical Explorer','patterns'],['Weather Time Machine','replay'],['Forecast accuracy','forecasts'],['Trends','trends'],['U.S. climate rankings','rankings'],['Comfort hours','comfort']].map(([t,k])=>fold(t,'<p class="note">'+esc(methods[k])+'</p>')).join('')})}
}
function profileView(){
 return {run:async()=>{
  const key=station,m=st(),meta=stationFiles[key],extra=onDemand(),long=tool==='long';
  const [idx,...maps]=await Promise.all([read(data+'index.json').catch(()=>null),loadDaily(key).catch(()=>null),...(meta?.ghcn?[loadDaily(key,'ghcn').catch(()=>null)]:[])]);
  const props=idx?.stations[key],a=props?.meta;
  let body='<h2>'+esc(m.name||names[key])+'</h2>'+stats([['Airport',key],['Time zone',m.tz],['Latitude, longitude',m.lat.toFixed(4)+', '+m.lon.toFixed(4)],['Elevation',valid(a?.elevM)?round(a.elevM*3.28084)+' ft':'Unavailable'],['IEM',props?.iemId||m.sid||key],['GHCN / WBAN',meta?.id?meta.id+' / '+(a?.wban||'—'):'Unavailable']])+
   '<p>'+(extra?'On demand · IEM daily summaries since 1991 where available.':'Last station index update · '+esc(idx?.updated||'unavailable')+'<br>Hourly search archive through '+manifest.eventThrough)+'</p>';
  for(const [i,map] of maps.entries()){
   if(!map){body+='<p>'+['IEM','GHCN'][i]+' series unavailable.</p>';continue}
   const span=spanInfo(map),end=span.end+'-12-31',dates=map.dates.filter(d=>d<=end),total=(Date.parse(end)-Date.parse(dates[0]))/D+1;
   body+='<h3>'+span.label+'</h3><p>Latest reported day · '+map.dates.at(-1)+'</p>';
   if(!dates.length)continue;
   for(const j of [0,1]){
    const use=dates.filter(d=>valid(map.get(d)[j])),years=new Set(use.map(d=>+d.slice(0,4)));
    const gaps=range(+dates[0].slice(0,4),span.end).filter(y=>!years.has(y));
    body+='<p><b>'+['High','Low'][j]+' · '+pct(use.length/total*100)+'</b> · '+use.length.toLocaleString()+' days out of '+total.toLocaleString()+' since '+dates[0]+'. '+(gaps.length?'Missing years · '+gaps.join(', '):'Every year represented.')+'</p>'
   }
   if(long)body+='<div class="records">'+recordSet(map,'').map((r,i)=>'<div><small>'+extremes[i]+'</small><strong>'+deg(r?.v)+'</strong><small>'+(r?.d||'—')+'</small></div>').join('')+'</div>';
   body+=fold('Year by year · '+span.source,table(['Year','High days','Low days','Withheld dates'],range(+dates[0].slice(0,4),span.end).reverse().map(y=>{
    const ds=dates.filter(d=>d.startsWith(y));return [y,...[0,1].map(i=>ds.filter(d=>valid(map.get(d)[i])).length),ds.filter(d=>map.flags.has(d)).length]
   })))
  }
  return {body:body+'<button class="link" data-page="records" data-tool="records">Inspect individual records →</button>'}
 }}
}

function compareView(){
 const coast=tool==='coast';
 return {controls:peer()+(coast?'':metricChoice()+opt('span','Days',[7,30,90,365],30)),run:async q=>{
  const key=station,end=day<manifest.eventThrough?day:manifest.eventThrough,first=coast?end:offset(end,1-q.span);
  const axis=coast?range(0,23).map(hour):range(0,+q.span-1).map(i=>offset(first,i));
  const pair=await Promise.all([key,q.peer].map(async id=>{
   if(coast)return [...await column(id,'T',+end.slice(0,4))].slice(dayIndex(end)*24,dayIndex(end)*24+24).map(cleanNum);
   const m=await loadDaily(id);return axis.map(d=>measure(m.get(d),q.metric))
  }));
  const rows=axis.map((x,i)=>[x,pair[0][i],pair[1][i]]).map(([x,a,b])=>[x,a,b,valid(a)&&valid(b)?+(a-b).toFixed(2):null]);
  const gaps=rows.map(r=>r[3]).filter(valid);
  return {body:stats([['Matched',gaps.length+' / '+rows.length],['Mean gap',deg(mean(gaps))],['Ending',end]]),plot:[coast?'Hourly contrast · '+end:'Daily comparison',axis,[[key,pair[0]],[q.peer,pair[1]]]],head:[coast?'Hour':'Date',key,q.peer,'Gap °F'],rows,cells:([d,...r])=>[coast?d:dayLink(d,'history'),...r.map(deg)]}
 }}
}
function reference(m,k){
 const ref=new Map(),last=local(Date.now()).slice(0,4);
 for(const [d,row] of m){
  const t=measure(row,k),md=d.slice(5);if(!valid(t)||d>=last)continue;
  if(!ref.has(md))ref.set(md,{all:[],base:[]});
  const r=ref.get(md);r.all.push(t);if(d>='1991'&&d<'2021')r.base.push(t)
 }
 return d=>{const r=ref.get(d.slice(5))||{base:[],all:[]};return [mean(r.base),quant(r.base,.1),quant(r.base,.9),quant(r.all,0),quant(r.all,1),r.base.length]}
}
function graphView(){
 const extra=onDemand();
 return {controls:metricChoice()+opt('display','Chart',[['range','Temperature & normals'],['gap','Departure'],...(extra?[]:[['rain','Running precipitation']])])+opt('span','Days',[30,90,365]),run:async q=>{
  const key=station,rain=q.display==='rain',end=day<manifest.eventThrough?day:manifest.eventThrough;
  const m=await loadDaily(key),ref=reference(m,q.metric),axis=range(1,+q.span).map(i=>offset(end,i-q.span));
  const col=(a,i)=>a.map(r=>r[i]);
  if(rain){
   const get=await searchColumn(key,'precip','daily',axis[0],end);let sum=0,avg=0;
   const rows=axis.map(d=>{
    const x=get(d,Date.parse(d)),a=mean(range(1991,2020).map(y=>y+d.slice(4)).filter(s=>iso(Date.parse(s))===s).map(s=>get(s,Date.parse(s))));
    if(valid(x))sum+=x;if(valid(a))avg+=a;
    return [d,cleanNum(x),valid(x)?+sum.toFixed(2):null,valid(a)?+avg.toFixed(2):null]
   });
   return {body:'<p>Available days only · '+rows.filter(r=>valid(r[1])).length+' of '+rows.length+'. Missing days can lower totals.</p>',plot:['Running precipitation',axis,[['Observed',col(rows,2)],['1991–2020',col(rows,3),true]],{unit:'in'}],head:['Date','Inches','Total','Normal total'],rows}
  }
  const rows=axis.map(d=>{const x=measure(m.get(d),q.metric),[a,...r]=ref(d);return [d,x,a,valid(x)&&valid(a)?x-a:null,...r]});
  const val=i=>col(rows,i);
  return {plot:q.display==='gap'?['Departure from normal',axis,[['Departure',val(3)]]]:['Daily temperatures',axis,[['Observed',val(1)],['1991–2020',val(2),true]],{bands:[['Extremes',val(6),val(7)],['Middle 80%',val(4),val(5)]]}],head:['Date','Actual','Mean','Departure','P10','P90','Min','Max','N'],rows:rows.reverse(),cells:r=>[dayLink(r[0],'history'),...r.slice(1,-1).map(deg),r.at(-1)]}
 }}
}
function calendarView(){
 return {controls:yearSelect('year','Year',manifest.last,+(stationFiles[station]?.start||'1991').slice(0,4),+manifest.eventThrough.slice(0,4))+metricChoice(),run:async q=>{
  const m=await loadDaily(),ref=reference(m,q.metric);
  let body='<p>Daily temperature · °F. Blue is below normal, orange above. Choose a day to see its history.</p>';
  for(const [j,name] of months.entries()){
   const days=range(1,new Date(Date.UTC(+q.year,j+1,0)).getUTCDate()).map(i=>iso(Date.UTC(+q.year,j,i)));
   body+=fold(name+' · '+deg(mean(days.map(d=>measure(m.get(d),q.metric))))+' average','<div class="cal">'+days.map(d=>{
    const t=measure(m.get(d),q.metric),a=ref(d)[0],cl=valid(t)&&valid(a)?t>a?'hot':t<a?'cold':'':'';
    return '<button class="'+cl+'" data-page="explore" data-tool="history" data-when="'+d+'"><small>'+d.slice(8)+'</small>'+deg(t)+'</button>'
   }).join('')+'</div>')
  }
  return {body,after:()=>{$('result').querySelectorAll('details')[+day.slice(5,7)-1].open=true}}
 }}
}
function annualView(){
 const seasons=tool==='seasons';
 return {controls:seasons?opt('kind','Milestone',[['first','First warm day'],['spring','Last freeze · Jan–Jun'],['fall','First freeze · Jul–Dec']])+field('threshold','Warm threshold °F',80,32,130):metricChoice()+yearSelect('start','First year',1991,Math.min(1991,+stationFiles[station].start.slice(0,4)),manifest.last-1),run:async q=>{
  const m=await loadDaily(),years=range(+(q.start||1991),manifest.last),freezing=seasons&&q.kind!=='first';
  const all=years.map(y=>{
   const start=y+(q.kind==='fall'?'-07-01':'-01-01'),end=q.kind==='spring'?y+'-07-01':(y+1)+'-01-01';
   const n=(Date.parse(end)-Date.parse(start))/D;
   const a=range(0,n-1).map(i=>offset(start,i)).map(d=>[d,measure(m.get(d),seasons?freezing?'lo':'hi':q.metric)]).filter(r=>valid(r[1]));
   const ok=a.length>=.9*n;
   const hit=a.filter(r=>freezing?r[1]<=32:r[1]>=+q.threshold).at(q.kind==='spring'?-1:0);
   return [y,ok?seasons?hit?.[0]||'None':mean(a.map(r=>r[1])):null,a.length,n]
  });
  if(seasons)return {head:['Year','Date','Days','Possible'],rows:all.reverse(),cells:([y,d,n,m])=>[y,d&&d!=='None'?dayLink(d):d||'Sparse',n,m]};
  const rows=all.filter(r=>valid(r[1])),x=mean(rows.map(r=>r[0])),t=mean(rows.map(r=>r[1]));
  const slope=rows.reduce((s,[y,a])=>s+(y-x)*(a-t),0)/rows.reduce((s,[y])=>s+(y-x)**2,0);
  const fit=rows.length>=10&&rows.length>=years.length*.8;
  return {body:stats([['Qualifying years',rows.length+' / '+years.length],['Fitted change over period',fit?deg(slope*(rows.at(-1)[0]-rows[0][0])):'Insufficient coverage']]),plot:['Annual temperatures',years.map(String),[['Annual mean',all.map(r=>r[1])],...(fit?[['Linear fit',years.map(y=>t+(y-x)*slope),true]]:[])]],head:['Year','Mean °F','Days','Possible'],rows:all.reverse(),cells:([y,v,n,m])=>[y,deg(v),n,m]}
 }}
}
function cleanNum(x){return valid(x)?x:null}
function dayIndex(d){return (Date.parse(d)-Date.UTC(+d.slice(0,4),0,1))/D}
async function column(key,k,y){
 const start=1991+5*Math.floor((y-1991)/5),url=data+key+'/events-v2/'+k+'-'+start+'.gzdata';
 let arr=searchCache.get(url);
 if(!arr){
  try{arr=unpackColumn(await bytes(url))}catch(err){
   if(err.message!=='503')throw err;
   await new Promise(done=>setTimeout(done,650));
   arr=unpackColumn(await bytes(url))
  }
  if(searchCache.size>=36)searchCache.delete(searchCache.keys().next().value);
  searchCache.set(url,arr)
 }
 const i=(Date.UTC(y,0,1)-Date.UTC(start,0,1))/D*24,n=(Date.UTC(y+1,0,1)-Date.UTC(y,0,1))/D*24;
 const a=arr.slice(i,i+n);
 if(k==='T')for(let j=0;j<a.length;j++){
  const p=i+j;
  if(hourlyIssue(a[j],valid(arr[p-1])?arr[p-1]:arr[p-2],valid(arr[p+1])?arr[p+1]:arr[p+2]))a[j]=NaN
 }
 return a
}
function analogView(){
 return {controls:opt('variable','Compare 24 hours',[['T','Temperature'],['SLP','Pressure'],['W','Wind']]),run:async(q,alive)=>{
  const k=q.variable,key=station,target=day>manifest.eventThrough?manifest.eventThrough:day,y=+target.slice(0,4),i=dayIndex(target)*24;
  const sample=(await column(key,k,y)).slice(i,i+24);
  check(sample.length===24&&sample.every(valid),'Choose a date with 24 complete hourly readings.');
  const rows=[];
  for(let a=1991;a<=manifest.last;a++){
   if(!alive())return;
   if(a===y)continue;
   const arr=await column(key,k,a),j=dayIndex(a+target.slice(4));
   for(let d=j-15;d<=j+15;d++){
    if(d<0||d*24+24>arr.length)continue;
    const v=arr.slice(d*24,d*24+24);if(!v.every(valid))continue;
    rows.push([offset(a+'-01-01',d),Math.sqrt(mean([...v].map((x,h)=>(x-sample[h])**2))),v])
   }
  }
  rows.sort((a,b)=>a[1]-b[1]);const unit={T:'°F',SLP:'hPa',W:'mph'}[k];
  return {body:'<p>Closest days to '+target+' · '+rows.length+' complete comparisons</p>',plot:rows.length?['Closest match',range(0,23).map(hour),[[target,sample],[rows[0][0],rows[0][2],true]],{unit}]:null,head:['Date','RMSE '+unit],rows:rows.map(r=>r.slice(0,2)),cells:([d,v])=>[dayLink(d),k==='T'?deg(v):v.toFixed(1)]}
 }}
}

const endYear=()=>+manifest.eventThrough.slice(0,4);
function findView(){
 const warm=tool==='unusual',daily=tool==='catalog';
 return {controls:(warm?'':opt('kind','Condition',daily?[['heat','High ≥ 90°F'],['cold','High ≤ 32°F'],['freeze','Low ≤ 32°F'],['swing','Daily range ≥ 40°F']]:[['snow','Snow & wind ≥ 25 mph'],['ice','Freezing rain or drizzle'],['storm','Thunderstorm'],['wind','Wind or gust ≥ 40 mph'],['dew','Dew point ≥ 70°F'],['zero','Temperature ≤ 0°F'],['rise','30°F rise in 6 h']]))+yearSelect('from','First year',warm?manifest.last:1991,1991,endYear())+yearSelect('to','Last year',endYear(),1991,endYear())+field('n',daily?'Minimum days':'Minimum hours',1,1,365),run:async(q,alive)=>{
  check(+q.to>=+q.from,'Check the order of the years.');
  const key=station,runs=[],kind=q.kind;
  let current;
  const record=(ok,t)=>{
   if(!ok){current=null;return}
   if(!current){current=[t,t,0];runs.push(current)}
   current[1]=t;current[2]++
  };
  if(daily){
   const map=await loadDaily(key);
   for(let d=q.from+'-01-01';d<=q.to+'-12-31'&&d<=manifest.eventThrough;d=offset(d,1)){
    const [a,b]=map.get(d)||[];
    record(kind==='freeze'?valid(b)&&b<=32:valid(a)&&(kind==='heat'?a>=90:kind==='cold'?a<=32:valid(b)&&a-b>=40),d)
   }
  }else{
   const fields=warm?['T']:({snow:['wx','wind'],ice:['wx'],storm:['wx'],wind:['wind'],dew:['Td'],zero:['T'],rise:['T']})[kind];
   let threshold;
   if(warm){
    const pools=range(0,287).map(()=>[]);
    for(let y=1991;y<=2020;y++){
     if(!alive())return;
     const a=await column(key,'T',y);
     for(let d=0;d<a.length/24;d++){
      const m=new Date(Date.UTC(y,0,d+1)).getUTCMonth();
      for(let h=0;h<24;h++)if(valid(a[d*24+h]))pools[24*m+h].push(a[d*24+h])
     }
    }
    threshold=pools.map(p=>p.length>=100?quant(p,.99):null)
   }
   for(let y=+q.from;y<=+q.to;y++){
    if(!alive())return;
    const [a,b]=await Promise.all(fields.map(k=>column(key,k,y)));
    if(!a.length){current=null;continue}
    for(let i=0;i<a.length;i++){
     const t=new Date(Date.UTC(y,0,1,i)),v=a[i],bound=threshold?.[t.getUTCMonth()*24+i%24];
     if(t.toISOString().slice(0,10)>manifest.eventThrough)break;
     const ok=warm?valid(bound)&&v>=bound:kind==='snow'?(v&128)&&b[i]>=25:kind==='ice'?v&16:kind==='storm'?v&8:kind==='wind'?v>=40:kind==='dew'?v>=70:kind==='zero'?v<=0:v-a[i-6]>=30;
     record(valid(v)&&ok,t.toISOString().slice(0,13).replace('T',' ')+':00')
    }
   }
  }
  const rows=runs.filter(r=>r[2]>=q.n).sort((a,b)=>b[2]-a[2]||b[0].localeCompare(a[0]));
  return {body:(warm?'<p>At or above the 99th percentile for that month and local hour in 1991–2020. At least 100 reference reports required.</p>':'')+'<button class="link" data-page="explore" data-tool="patterns">Build a custom search →</button>',head:['Start · local','End',daily?'Days':'Hours'],rows,cells:([a,b,n])=>['<button class="link" data-travel="'+a.slice(0,10)+'" data-clock="'+(daily?'daily':+a.slice(11,13))+'">'+a+'</button>',b,n]}
 }}
}
const northeast='KPSM KDAW KCON KMHT K1P1 KLEB KBTV KALB KSFM KPWM KBVY KBOS'.split(' ');
function regionView(){
 return {controls:opt('var','Map',[['T','Temperature · °F'],['SLP','Pressure · hPa'],['W','Wind · mph'],['V','Visibility · mi']]),run:async(q,alive)=>{
  const d=day>manifest.eventThrough?manifest.eventThrough:day;
  const e=(await eventList().catch(()=>[])).find(e=>e.from<=d&&e.to>=d);
  const from=e?.from||d,to=e?.to||d,k=q.var;
  const times=range(0,(Date.parse(to)-Date.parse(from))/D).flatMap(j=>range(0,23).map(h=>[offset(from,j),h]));
  const polys=await read(root+'stories/borders.json').catch(()=>[]);
  if(!alive())return;
  const items=await Promise.all(northeast.map(async code=>{
   const data={};
   for(const y of range(+from.slice(0,4),+to.slice(0,4))){
    if(!alive())return;
    data[y]=await column(code,k,y).catch(()=>null)
   }
   return times.map(([dt,h])=>cleanNum(data[dt.slice(0,4)]?.[dayIndex(dt)*24+h]))
  }));
  if(!alive())return;
  const rows=times.map(([dt,h],i)=>[dt+' '+hour(h),...items.map(a=>a[i])]);
  check(rows.some(r=>r.some(valid)),'No regional reports loaded. Choose another date or retry.');
  const body='<h2>'+esc(e?.name||d)+'</h2><p>'+from+' – '+to+' · Eastern time</p><div id="mapBox"><b id="frameTime"></b><div id="mapArea"></div><input type="range" id="frame" min="0" max="'+(times.length-1)+'" aria-label="Regional hour"><div class="actions"><button id="backHour">−1 h</button><button id="playMap">Play</button><button id="aheadHour">+1 h</button></div></div><p>Choose a reporting airport to open its local replay.</p><div id="mapList"></div>';
  const fmt=v=>!valid(v)?'—':k==='T'?deg(v):k==='V'?+v.toFixed(1):round(v);
  return {body,head:['Time',...northeast],rows,cells:([t,...r])=>[t,...r.map(fmt)],after:stored=>{
   const f=$('frame'),b=$('playMap');
   f.value=stored??times.findIndex(([dt,h])=>dt===d&&h===12);
   const xy=([lon,lat])=>[(lon+74)*70,(45.35-lat)*94];
   const outline=polys.map(poly=>'<polyline fill="none" stroke="#7496a4" points="'+poly.map(p=>xy(p).map(round).join(',')).join(' ')+'"/>').join('');
   const positions=[[335,222],[324,173],[160,171],[183,234],[170,106],[104,151],[43,54],[26,255],[290,123],[399,104],[308,275],[232,312]];
   const draw=()=>{
    const [t,...vals]=rows[+f.value];
    $('frameTime').textContent=t+' · '+$('study').elements.var.selectedOptions[0].text;
    $('mapArea').innerHTML='<svg viewBox="0 0 440 346" aria-label="Station observations">'+outline+northeast.map((code,j)=>{
     const m=manifest.stations[code],[x,y]=xy([m.lon,m.lat]),[tx,ty]=positions[j];
     return `<path d="M${x} ${y}L${tx} ${ty}" stroke="#7299a7"/><circle cx="${x}" cy="${y}" r="3" fill="#ffcd82"/><g transform="translate(${tx} ${ty})"><rect x="-26" y="-19" width="52" height="40" rx="6" fill="#153441"/><text text-anchor="middle" fill="white" font-size="13" y="-3">${code}</text><text y="16" text-anchor="middle" fill="#ffdc97" font-size="18">${fmt(vals[j])}</text></g>`
    }).join('')+'</svg>';
    $('mapList').innerHTML=northeast.map((code,j)=>'<button class="link" data-local="'+code+'">'+code+' '+fmt(vals[j])+'</button>').join('')
   };
   $('mapList').onclick=e=>{const s=e.target.dataset.local;if(s){const [dt,h]=times[f.value];location.hash=['events','replay',s,dt,'',h,k].join('/')}};
   let playing=false;
   const step=n=>{f.value=(+f.value+n+rows.length)%rows.length;draw()};
   $('backHour').onclick=()=>step(-1);$('aheadHour').onclick=()=>step(1);f.oninput=draw;
   let timer;
   b.onclick=()=>{playing=!playing;b.textContent=playing?'Pause':'Play';clearInterval(timer);if(playing)timer=setInterval(()=>{if(!alive()||!f.isConnected)return clearInterval(timer);step(1)},650)};
   draw()
  }}
 }}
}
function hoursView(){
 const wind=tool==='wind',work=tool==='work';
 return {controls:yearSelect('year','Year',manifest.last,1991,endYear())+(wind?'':field('low','Minimum °F',50,-90,140)+field('high','Maximum °F',100,-90,140)+field('wind','Wind limit · mph',work?15:25,0,150)+field('from','Start hour',6,0,23)+field('to','End hour',18,1,24)+(work?field('run','Required hours',4,1,24):opt('feel','Temperature',[['actual','Air temperature'],['feels','Heat index / wind chill']]))),run:async q=>{
  check(wind||+q.from<+q.to&&+q.low<=+q.high,'Check your hour and temperature limits.');
  const y=+q.year;
  const [w,t,p,hi,wc]=await Promise.all(['W',wind?null:'T',work?'P':null,q.feel==='feels'?'HI':null,q.feel==='feels'?'WC':null].map(k=>k&&column(station,k,y)));
  const rows=months.map((name,m)=>{
   const a=[],days=new Set();let count=0,streak=0;
   for(let i=(Date.UTC(y,m,1)-Date.UTC(y,0,1))/D*24;i<Math.min(w.length,(Date.UTC(y,m+1,1)-Date.UTC(y,0,1))/D*24);i++){
    if(i%24===0)streak=0;
    if(wind){if(valid(w[i]))a.push(w[i]);continue}
    if(i%24<q.from||i%24>=q.to)continue;
    const temp=hi&&t[i]>=80?hi[i]:wc&&t[i]<=50&&w[i]>3?wc[i]:t[i];
    if(!valid(w[i])||!valid(t[i])||!valid(temp)||work&&!valid(p[i])){streak=0;continue}
    a.push(temp);
    if(temp>=q.low&&temp<=q.high&&w[i]<=q.wind&&(!work||p[i]===0)){
     count++;if(++streak>=(q.run||1))days.add(Math.floor(i/24))
    }else streak=0
   }
   return wind?[name,mean(a),quant(a,.9),a.length]:[name,a.length?count/a.length*100:null,count,a.length,days.size]
  });
  return {body:'<p>'+y+' · Local hours'+(work?' · No reported precipitation':'')+'</p>',plot:[wind?'Monthly wind':'Hours meeting conditions',months,[[wind?'Mean':'Share',rows.map(r=>r[1])],...(wind?[['90th percentile',rows.map(r=>r[2]),true]]:[])],{unit:wind?'mph':'%'}],head:wind?['Month','Mean mph','P90 mph','Hours']:['Month','Share','Met','Valid',work?'Days with window':'Days'],rows,cells:([m,v,c,...r])=>[m,wind?round(v):pct(v),wind?round(c):c,...r]}
 }}
}
function minuteView(){
 return {controls:opt('span','UTC period',[['day','Selected day'],['month','Entire month']]),run:async q=>{
  const start=q.span==='month'?day.slice(0,8)+'01':day,end=q.span==='month'?iso(Date.UTC(+day.slice(0,4),+day.slice(5,7),1)):offset(day,1);
  const s=station.slice(1),url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos1min.py?station='+s+'&vars=sknt&vars=gust_sknt&sts='+start+'T00:00Z&ets='+end+'T00:00Z&sample=1min&what=download&delim=comma&gis=no&tz=UTC';
  const lines=new TextDecoder().decode(await request(url,55000)).split(/\r?\n/).filter(l=>!l.startsWith('#')&&l);
  const cols=lines.shift()?.split(',')||[],bins=new Map();
  for(const l of lines){
   const r=l.split(','),d=r[cols.findIndex(k=>k.startsWith('valid'))],v=r[cols.indexOf('sknt')],g=r[cols.indexOf('gust_sknt')];
   if(!/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(d)||d.slice(0,10)<start||d.slice(0,10)>=end||!v||!valid(+v)||+v<0)continue;
   const h=d.slice(0,13);if(!bins.has(h))bins.set(h,new Map());
   bins.get(h).set(d.slice(14,16),[+v*1.150779,g&&valid(+g)&&+g>=0?+g*1.150779:null])
  }
  const rows=[...bins].filter(([,m])=>m.size>=45).map(([h,m])=>[h+':00',mean([...m.values()].map(r=>r[0])),quant([...m.values()].map(r=>r[1]),1),m.size]);
  return {body:rows.length?'':'<p>The IEM feed has no qualifying hours for this airport and date. Try Boston (KBOS) or another month.</p>',head:['UTC hour','Mean mph','Peak gust','Minutes'],rows,cells:([t,m,g,n])=>[t,round(m),round(g),n]}
 }}
}

function verifyView(){
 return {controls:yearSelect('year','Local year',manifest.last,2020,endYear())+field('min','Minimum lead · h',0,0,192)+field('max','Maximum lead · h',72,0,192)+opt('hr','Local hour',[['all','All hours'],...range(0,23).map(h=>[h,hour(h)])]),run:async q=>{
  const id=station;
  check('KPSM KDAW KCON KSFM KBOS KALB KBOI KDEN KGSP KMDW KMIA KMLB KPHX'.split(' ').includes(id),'Forecast verification is unavailable for this airport. Try KPSM or KDAW.');
  check(+q.min<=+q.max,'Check the lead time limits.');
  const response=JSON.parse(new TextDecoder().decode(await bytes('https://raw.githubusercontent.com/dsmichaud/climate-data/main/forecast/rebuild/browser/'+id+'.gzdata')));
  check(response.station===id,'Airport mismatch in forecast archive.');
  const rows=[],bins=new Map();
  let possible=0;
  for(const [,d,h,l,f,o] of response.data){
   if(!String(d).startsWith(q.year)||l<q.min*2||l>q.max*2||q.hr!=='all'&&h!==+q.hr)continue;
   possible++;if(!valid(f)||!valid(o))continue;
   const err=(f-o)/100,k=Math.ceil(l/24);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(Math.abs(err));
   rows.push([String(d).replace(/(\d{4})(\d\d)(\d\d)/,'$1-$2-$3')+' '+hour(h),l/2,f/100,o/100,err])
  }
  rows.sort((a,b)=>Math.abs(b[4])-Math.abs(a[4]));
  const e=rows.map(r=>r[4]),labels=[...bins.keys()].sort((a,b)=>a-b);
  return {body:stats([['Forecasts matched',e.length.toLocaleString()+' / '+possible.toLocaleString()],['MAE',deg(mean(e.map(Math.abs)))],['Bias',deg(mean(e))],['RMSE',deg(e.length?Math.sqrt(mean(e.map(x=>x*x))):null)]])+'<p>Largest misses first · '+esc(response.first)+' through '+esc(response.last)+'</p>',plot:labels.length?['Mean absolute error by lead',labels.map(x=>x*12+' h'),[['MAE',labels.map(k=>mean(bins.get(k)))]]]:null,head:['Local time','Lead h','Forecast','Observed','Error'],rows,cells:([t,l,...r])=>[t,l,...r.map(deg)]}
 }}
}
function regionalView(){
 return {controls:metricChoice()+opt('area','Group',[['ne','Northeast'],['all','All archived airports']]),run:async q=>{
  const d=day>manifest.eventThrough?manifest.eventThrough:day;
  const ids=q.area==='ne'?northeast:Object.keys(manifest.stations);
  const rows=(await Promise.all(ids.map(async code=>{
   const m=await loadDaily(code).catch(()=>null);return [code,measure(m?.get(d),q.metric)]
  }))).filter(r=>valid(r[1])).sort((a,b)=>b[1]-a[1]);
  check(rows.length,'No readings loaded for this date.');
  return {body:stats([['Date',d],['Airports reporting',rows.length+' / '+ids.length]]),head:['Airport','°F'],rows,cells:([s,v])=>['<button class="link" data-switch="'+s+'">'+s+' · '+esc(names[s])+'</button>',deg(v)],after:()=>{$('listing').onclick=e=>{if(e.target.dataset.switch)go('explore','history',e.target.dataset.switch,d)}}}
 }}
}
function rankView(){
 return {controls:opt('k','Statistic',[['hot','High ≥ 90°F days/yr'],['freeze','Low < 32°F days/yr'],['hi','Mean high'],['lo','Mean low'],['mean','Mean temperature'],['rain','Precipitation in/yr'],['snow','Snowfall in/yr']])+opt('area','Region',[['ne','New England'],['all','United States']])+yearSelect('start','From',2021,1991,2025)+yearSelect('end','To',2025,1991,2025)+opt('sort','Order',['Highest','Lowest']),run:async q=>{
  check(+q.end>=+q.start,'Choose an end year at or after the start.');
  const base='https://raw.githubusercontent.com/dsmichaud/climate-data/90d95928aaab6212cff59ba625b8367f67355e4e/rankings/';
  const readBlock=async k=>JSON.parse(new TextDecoder().decode(await bytes(base+k+'.gzdata')));
  const type=({hot:'hi',freeze:'lo'})[q.k]||q.k,counts=['hot','freeze'].includes(q.k),rain=['rain','snow'].includes(q.k);
  const [stations,...blocks]=await Promise.all(['stations',...range(0,6).map(i=>1991+i*5).filter(y=>y<=q.end&&y+4>=q.start).map(y=>type+y)].map(readBlock));
  const totals=new Map(),rows=[];
  for(const block of blocks)for(const [i,y,d,s,c] of block){
   if(y<q.start||y>q.end)continue;
   const item=totals.get(i)||[0,0,0];item[0]++;item[1]+=d;item[2]+=counts?c:s;totals.set(i,item)
  }
  for(const [i,id,name,state] of stations){
   if(q.area==='ne'&&!['CT','MA','ME','NH','RI','VT'].includes(state))continue;
   const [n,d,s]=totals.get(i)||[];if(!n||n<.8*(q.end-q.start+1))continue;
   rows.push([id,name,state,n,counts?s/n:rain?s/254/n:s/d/(type==='mean'?200:100)])
  }
  rows.sort((a,b)=>(q.sort==='Highest'?-1:1)*(a[4]-b[4]));
  return {head:['ID','Station','State','Years',counts?'Days/yr':rain?'In/yr':'°F'],rows,cells:([id,n,s,y,v])=>[esc(id),esc(n),esc(s),y,counts||rain?+v.toFixed(2):deg(v)]}
 }}
}
function nationalView(){
 return {controls:opt('metric','Recent report',[['tmpf','Highest temperature'],['min','Lowest temperature'],['gust','Peak gust']])+opt('hours','Lookback hours',[1,3,6]),run:async q=>{
  const now=Date.now(),start=now-q.hours*3600000,stamp=t=>new Date(t).toISOString().slice(0,16)+'Z',k=q.metric==='min'?'tmpf':q.metric;
  const args=new URLSearchParams({sts:stamp(start),ets:stamp(now),tz:'Etc/UTC',format:'onlycomma',missing:'M',trace:'T',direct:'no',latlon:'yes',data:k});
  for(const type of [3,4])args.append('report_type',type);
  const [,buf]=await Promise.all([airports(),request('https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+args,55000)]);
  const lines=new TextDecoder().decode(buf).trim().split(/\r?\n/).filter(s=>!s.startsWith('#')),keys=lines.shift().split(','),peaks=new Map(),sign=q.metric==='min'?-1:1;
  for(const line of lines){
   const r=line.split(','),get=s=>r[keys.indexOf(s)],sid=get('station'),code=sid?.length===3?'K'+sid:sid,a=catalog.get(code),v=+get(k),time=get('valid');
   if(!a||!get(k)||!valid(v)||!time||!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(time)||!('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ').includes(a.region))||!(Math.hypot(a.lat-get('lat'),a.lon-get('lon'))<.15))continue;
   if(k==='tmpf'?hourlyIssue(v):v<0||v>160)continue;
   if(!peaks.has(code)||sign*v>sign*peaks.get(code)[3])peaks.set(code,[code,a.region,time,v])
  }
  const rows=[...peaks.values()].sort((a,b)=>sign*(b[3]-a[3]));
  check(rows.length,'No matching U.S. reports returned. Retry or try a longer window.');
  return {body:'<p>Through '+stamp(now)+' · preliminary</p>',head:['Airport','State','UTC',k==='tmpf'?'°F':'mph'],rows:rows.map(([s,r,t,v])=>[s,r,t,k==='tmpf'?v:v*1.150779]),cells:([s,r,t,v])=>[esc(s),esc(r),esc(t),round(v)]}
 }}
}

async function init(){
 try{
  const baseline={"last":2025,"stations":{"KCON":{"name":"Concord Municipal Airport","tz":"America/New_York","lat":43.20489,"lon":-71.50257},"KPSM":{"name":"Pease Air Force Base / Portsmouth","tz":"America/New_York","lat":43.08333,"lon":-70.81667},"KBOS":{"name":"Boston, Logan International Airport","tz":"America/New_York","lat":42.36056,"lon":-71.01056},"KDAW":{"name":"Rochester - Skyhaven Airport","tz":"America/New_York","lat":43.27939,"lon":-70.92426},"KPHX":{"name":"Phoenix, Phoenix Sky Harbor International Airport","tz":"America/Phoenix","lat":33.427799,"lon":-112.003465},"KBOI":{"name":"Boise Air Terminal","tz":"America/Boise","lat":43.56704,"lon":-116.24053},"KMIA":{"name":"Miami, Miami International Airport","tz":"America/New_York","lat":25.79056,"lon":-80.31639},"KDEN":{"name":"Denver, Denver International Airport","tz":"America/Denver","lat":39.84658,"lon":-104.65622},"KMDW":{"name":"Chicago, Chicago Midway Airport","tz":"America/Chicago","lat":41.78417,"lon":-87.75528},"KGSP":{"name":"Greenville Spartanburg International Airport","tz":"America/New_York","lat":34.90611,"lon":-82.21255},"KMLB":{"name":"Melbourne International Airport","tz":"America/New_York","lat":28.09973,"lon":-80.6356},"KSFM":{"name":"Sanford, Sanford Regional Airport","tz":"America/New_York","lat":43.4,"lon":-70.71667},"KALB":{"name":"Albany International Airport","tz":"America/New_York","lat":42.74722,"lon":-73.79912},"KMHT":{"name":"Manchester Airport","tz":"America/New_York","lat":42.92964,"lon":-71.43559},"K1P1":{"name":"Plymouth Municipal Airport","tz":"America/New_York","lat":43.77714,"lon":-71.75598},"KBVY":{"name":"Beverly, Beverly Municipal Airport","tz":"America/New_York","lat":42.58361,"lon":-70.91639},"KPWM":{"name":"Portland, Portland International Jetport","tz":"America/New_York","lat":43.64222,"lon":-70.30444},"KLEB":{"name":"Lebanon Municipal Airport","tz":"America/New_York","lat":43.6271,"lon":-72.30537},"KBTV":{"name":"Burlington, Burlington International Airport","tz":"America/New_York","lat":44.46806,"lon":-73.15028}},"eventVersion":2,"eventLast":2026,"eventThrough":"2026-12-19"};
  manifest=saved('inventory',null);
  if(!manifest?.stations?.KPSM||!manifest.eventThrough)manifest=baseline;
  // The embedded station index keeps navigation available during an inventory outage.
  const refreshIndex=async()=>{
   try{
    const res=await fetch(data+'hourly.json',{signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error();
    const next=await res.json();if(!next.stations?.KPSM||!next.eventThrough)throw Error();
    if(next.eventThrough>=manifest.eventThrough){manifest=next;save('inventory',next)}
    $('inventoryNote').hidden=true
   }catch{$('inventoryNote').hidden=false;$('inventoryDate').textContent=manifest.eventThrough}
  };
  $('retryIndex').onclick=refreshIndex;refreshIndex();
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
theme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme);ctrl=new AbortController();init();
})();
