'use strict';
const $=id=>document.getElementById(id), make=(tag,text,cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const places={KPSM:'Portsmouth NH',KCON:'Concord NH',KBOS:'Boston MA',KBTV:'Burlington VT',KLEB:'Lebanon NH',KDAW:'Rochester NH',KMHT:'Manchester NH'};
const metrics={g:['Peak gust',' kt'],v:['Lowest visibility in snow',' mi'],p:['Lowest pressure',' hPa'],t:['Highest temperature','°F'],cold:['Lowest temperature','°F'],rain:['Heaviest one-hour rain',' in']};
const presets={Heat:'heat',Cold:'cold01',Severe:'storm',Snow:'snow',Tropical:'pressure',Wind:'wind',Ice:'ice',Flooding:'wet'};
const colors={Snow:'#28658c',Tropical:'#006960',Wind:'#665399',Ice:'#32659b',Heat:'#a0451f',Cold:'#2b537f',Flooding:'#23667e',Severe:'#9c433c'};
const params=new URLSearchParams(location.search),fields=['find','type','decade','airport','order'];
let items,saved=new Set();
try{saved=new Set(JSON.parse(localStorage.getItem('climateLibrary')||'[]'))}catch{}
const mon='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const when=t=>{const [,m,d]=t.slice(0,10).split('-').map(Number),h=+t.slice(11,13);return mon[m-1]+' '+d+', '+(h%12||12)+t.slice(13,16)+(h<12?' AM':' PM')+' ET'};
const span=(a,b)=>{const [y,m,d]=a.split('-').map(Number),[,m2,d2]=b.split('-').map(Number);return mon[m-1]+' '+d+'–'+(m2===m?'':mon[m2-1]+' ')+d2+', '+y};
function link(title,url,cls){const a=make('a',title,cls);a.href=url;return a}
function replay(e,peak){
 if(e.id==='storm93')return '../storm1993/';
 const p=new URLSearchParams({event:e.id});
 if(peak){
  p.set('station',peak[0]);p.set('field',({cold:'t',rain:'v'})[e.key]||e.key);
  p.set('hour',Math.ceil((Date.parse(peak[2].replace(' ','T')+'Z')-Date.parse(e.from))/3600000));
 }
 return '../stories/?'+p
}
function render(){
 const term=$('find').value.trim().toLowerCase(),site=$('airport').value,sort=$('order').value,metric=sort==='gust'?'g':sort;
 const url=new URL(location.href);url.search='';
 for(const f of fields)if($(f).value)url.searchParams.set(f,$(f).value);
 if($('only').checked)url.searchParams.set('only','1');
 history.replaceState(null,'',url);
 const rows=[];
 for(const e of items){
  if($('type').value&&e.category!==$('type').value||$('decade').value&&!e.from.startsWith($('decade').value)||$('only').checked&&!saved.has(e.id))continue;
  if(![e.name,e.from,e.category,e.text,...e.peaks.map(([id])=>id+' '+places[id])].join(' ').toLowerCase().includes(term))continue;
  if(metrics[metric]&&e.key!==metric)continue;
  const sign=['cold','p','v'].includes(e.key)?1:-1;
  const peak=e.peaks.filter(p=>!site||p[0]===site).sort((a,b)=>sign*(a[1]-b[1]))[0];
  if(peak)rows.push({e,peak,rank:sign*peak[1]})
 }
 rows.sort((a,b)=>metrics[metric]?a.rank-b.rank:(sort==='old'?1:-1)*a.e.from.localeCompare(b.e.from));
 $('count').textContent=rows.length?rows.length+' of '+items.length+' events':'No matches. Try clearing the filters.';
 const cards=$('cards');cards.replaceChildren();
 for(const {e,peak} of rows){
  const card=make('article',''),top=make('div','','row'),save=make('button',saved.has(e.id)?'★ Saved':'☆ Save');
  card.style.setProperty('--ink',colors[e.category]);save.setAttribute('aria-pressed',saved.has(e.id));
  save.onclick=()=>{
   if(saved.has(e.id))saved.delete(e.id);else saved.add(e.id);
   try{localStorage.setItem('climateLibrary',JSON.stringify([...saved]))}catch{$('info').textContent='Storage unavailable. Saves last until this tab reloads.'}
   if($('only').checked)render();else{save.textContent=saved.has(e.id)?'★ Saved':'☆ Save';save.setAttribute('aria-pressed',saved.has(e.id))}
  };
  top.append(make('b',e.category+' · '+e.from.slice(0,4),'tag'),save);
  const [label,unit]=metrics[e.key],box=make('div','','peak');
  box.append(make('small',label),make('strong',(unit==='°F'?Math.round(peak[1]):peak[1])+unit+' · '+places[peak[0]].replace(/ (?=[A-Z]{2}$)/,', ')),make('small',peak[0]+' · '+when(peak[2])));
  const details=make('details','');details.append(make('summary','Story & station readings'),make('p',e.text));
  for(const p of e.peaks){
   const text=p[0]+' · '+(unit==='°F'?Math.round(p[1]):p[1])+unit+' · '+when(p[2]);
   details.append(e.id==='storm93'?make('span',text,'obs'):link(text+' ↗',replay(e,p),'obs'))
  }
  if(e.key==='rain')details.append(make('p','Hourly amounts are from airport reports. Replay opens on visibility.','obs'));
  details.append(link(e.credit+' ↗',e.source,'obs'));
  const footer=make('footer','');
  footer.append(link('▶ Replay',replay(e,site?peak:null),'go'),link('Find similar','analogs.html?event='+e.id+'&station='+(site||'KPSM')),link('Search by conditions','../#/'+(site||'KPSM')+'/1900-'+new Date().getFullYear()+'/find?preset='+presets[e.category]));
  card.append(top,make('h2',e.name),make('small',span(e.from,e.to)),box,details,footer);cards.append(card)
 }
}
fetch('../stories/events.json').then(r=>r.json()).then(events=>{
 items=events;
 for(const cat of [...new Set(items.map(e=>e.category))].sort())$('type').add(new Option(cat,cat));
 for(const y of [...new Set(items.map(e=>e.from.slice(0,3)))].sort())$('decade').add(new Option(y+'0s',y));
 for(const [id,name] of Object.entries(places))$('airport').add(new Option(id+' · '+name,id));
 for(const f of fields)if(params.has(f))$(f).value=params.get(f);
 $('only').checked=params.has('only');$('filters').oninput=render;$('filters').onsubmit=e=>e.preventDefault();$('only').onchange=render;
 $('reset').onclick=()=>{$('filters').reset();$('only').checked=false;render()};render()
}).catch(()=>{$('count').textContent='Could not load the library. Reload to retry.'});

function bookmarks(){
 let rows=[];
 try{rows=JSON.parse(localStorage.getItem('discoveredEvents')||'[]')}catch{}
 if(!Array.isArray(rows))return;
 $('bookmarks').hidden=!rows.length;
 $('bookmarks').open=location.hash==='#bookmarks'||$('bookmarks').open;
 $('mine').replaceChildren();
 for(const r of rows){
  const box=make('div',''),remove=make('button','Remove');
  if(!r?.link?.startsWith?.(new URL('./',location.href).href+'?'))continue;
  box.append(link(r.title,r.link),make('p',r.criteria));
  if(r.replay?.startsWith('../stories/?'))box.append(link('▶ Replay',r.replay));
  remove.onclick=()=>{
   try{localStorage.setItem('discoveredEvents',JSON.stringify(rows.filter(x=>x!==r)));bookmarks()}catch{remove.textContent='Storage unavailable'}
  };
  box.append(remove);$('mine').append(box)
 }
}
bookmarks();
window.addEventListener('pageshow',bookmarks);
