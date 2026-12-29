'use strict';
(async()=>{
 const $=id=>document.getElementById(id),D=Digest,q=new URLSearchParams(location.search);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const stored=k=>{try{return localStorage.getItem(k)}catch{return null}};
 // Same units as the rest of the site.
 const metric=/^si/.test(stored('stationClimate.units')||''),u=metric?'°C':'°F';
 const fmt={t:v=>`${Math.round(metric?(v-32)/1.8:v)}${u}`.replace("-","−"),diff:v=>`${(metric?v/1.8:v).toFixed(1)}${u}`,p:v=>metric?`${Math.round(v*25.4)} mm`:`${v.toFixed(2)} in`,snow:v=>metric?`${+(v*2.54).toFixed(1)} cm`:`${+v.toFixed(1)} in`};
 let data;
 const json=async(url,ms)=>{const r=await fetch(url,{signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error(r.status);return r.json()};
 try{data=await json('../data/digest.json',12000);if(data.version!==1)throw Error()}
 catch{ // tonight's file is missing: work it out here from the same station records
  try{
   const {stations}=await json('../data/index.json',20000),ids=Object.keys(stations),books=[],queue=[...ids];let n=0;
   await Promise.all([1,2,3,4].map(async()=>{while(queue.length){const id=queue.shift();books.push(await HistoryRanks.load(id).catch(()=>({id})));$('wait').textContent=`Reading station records, ${++n} of ${ids.length}…`}}));
   await new Promise(r=>setTimeout(r,30));
   data=D.build(books,id=>({name:(globalThis.CityNames?.[id]||stations[id].meta.name||id)+(stations[id].meta.state?', '+stations[id].meta.state:'')}),{weeks:4})
  }catch{}
 }
 if(!data){$('wait').textContent='The station records did not load. Reload the page to try again.';return}
 const notes=await StationNotes.load('../data/');
 // The U.S. cities, in the same shape. Without them the archived stations stand alone.
 let cities=null,nation=null;
 try{[cities,nation]=await Promise.all([json('../data/country/ranks.json',20000),json('../data/country/weeks.json',20000)]);if(cities.version!==1||nation.version!==2)throw Error()}catch{cities=nation=null}
 const STEP=6,MORE=30,RECS=12,ORDER=['Northeast','Southeast','Midwest','Plains and Texas','West','Alaska','Hawaii'];
 const favs=(()=>{try{return JSON.parse(stored('sc-favs')||'[]').map(x=>typeof x==='string'?x:x?.id).filter(id=>data.stations[id])}catch{return []}})();
 const wins=data.windows,yr=D.parts(wins.year.end),whole=yr[1]===11&&yr[2]===31,pick=(k,all)=>all.includes(q.get(k))?q.get(k):'';
 const S={win:({7:'d7',30:'d30',year:'year'})[q.get('show')]||'d30',by:pick('by',['t','p','snow'])||'t',mine:q.get('mine')==='1'&&favs.length>0,week:Math.max(0,data.weeks.findIndex(w=>D.iso(w.start)===q.get('week'))),
  time:pick('time',['ever','month','date']),type:pick('type',['warm','cold','snow','precip']),region:pick('region',ORDER),state:/^[A-Z]{2}$/.test(q.get('state'))?q.get('state'):'',n:STEP,recs:RECS};
 // A city that is also an archived station opens the station's own pages.
 const own=id=>data.stations[id]?id:nation?.pages[id],name=id=>data.stations[id]?.name||nation.names[id],state=id=>name(id).slice(-2),region=id=>nation?.regions[state(id)]||'';
 const link=(id,path,city)=>own(id)?`../#/${own(id)}/1900-${new Date().getFullYear()}/${path}`:city||`../city/?city=${id}`;
 const seg=(el,items,now,set)=>{el.innerHTML=items.map(([k,t])=>`<button type="button" data-k="${k}" aria-pressed="${k===now}">${t}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(b){set(b.dataset.k);draw();el.querySelector(`[data-k="${b.dataset.k}"]`)?.focus()}}};
 const list=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0];
 const tones=()=>S.by==='t'?['warm','cool']:['wet','dry'];
 const rank=(r,dir)=>{const t=D.place5(r,dir);return t&&`<span class="rk">${t}</span>`};
 /** Every place once: the cities, then the archived stations that are not one of them. */
 function places(){
  const mine=Object.entries(wins[S.win].rows);
  if(S.mine)return mine.filter(([id])=>favs.includes(id));
  if(!cities)return mine;
  const twice=Object.values(cities.pages);
  return [...Object.entries(cities.rows).filter(([,x])=>x[S.win]).map(([id,x])=>[id,x[S.win]]),...mine.filter(([id])=>!twice.includes(id))];
 }
 function ranks(){
  const w=wins[S.win],k=S.by,y=D.parts(w.end),path=S.win==='d30'?'graphs':S.win==='year'?`h/${y[0]}`:`h/${y[0]}/${y[1]+1}`;
  const size=x=>k==='t'?x.dep:x.v-x.usual,f=k==='t'?fmt.diff:fmt[k],show=S.win==='d7'?7:S.win==='year'?'year':30;
  const rows=places().filter(([,x])=>x[k]).map(([id,x])=>({id,x:x[k],d:size(x[k]),end:x.end??w.end})).filter(r=>!/^0(\.0+)? ?\D*$/.test(f(Math.abs(r.d))));
  const side=dir=>rows.filter(r=>r.d*dir>0).sort((a,b)=>dir*(b.d-a.d)),both=[side(1),side(-1)];
  const card=(r,dir)=>`<a class="c" href="${link(r.id,path,`../country/?show=${show}&by=${k}&city=${r.id}`)}"><span class="n">${esc(name(r.id))}</span><span class="row"><b>${D.signed(r.d,f)}</b>${rank(r.x.rank,dir)}</span>${r.end<w.end?`<small>to ${D.brief(r.end)}</small>`:''}</a>`;
  const [warm,cool]=tones();$('above').parentElement.className=warm;$('below').parentElement.className=cool;
  $('over').textContent='Above normal'+(both[0].length?' · '+both[0].length:'');$('under').textContent='Below normal'+(both[1].length?' · '+both[1].length:'');
  ['above','below'].forEach((id,i)=>$(id).innerHTML=both[i].slice(0,S.n).map(r=>card(r,i?-1:1)).join('')||'<p class="foot">None</p>');
  $('dates').textContent=S.win==='year'&&whole?String(yr[0]):`${D.brief(w.start)} to ${D.brief(w.end)}`;
  const most=Math.max(both[0].length,both[1].length);
  $('wider').hidden=most<=STEP;$('wider').textContent=S.n<most?'Show more':'Show fewer';$('wider').onclick=()=>{S.n=S.n<most?S.n+MORE:STEP;ranks()};
  // Temperatures from a station whose thermometer has drifted come with the caution from the nightly check-up.
  const seen=k==='t'?both.flatMap(a=>a.slice(0,S.n)).filter(r=>own(r.id)&&StationNotes.text(notes[own(r.id)],{from:D.iso(w.start),to:D.iso(r.end)})):[];
  $('caution').hidden=!seen.length;
  $('caution').innerHTML=seen.length?`${seen.length===1?'One station here has':seen.length+' stations here have'} drifted from nearby airports, which can move a rank: ${list(seen.map(r=>`<a href="../checkup/?station=${own(r.id)}">${esc(name(r.id).replace(/, ..$/,''))}</a>`))}.`:'';
  const without=Object.keys(data.stations).filter(id=>!w.rows[id]?.[k]&&(!S.mine||favs.includes(id))&&(S.mine||!Object.values(cities?.pages||{}).includes(id)));
  $('left').textContent=without.length?`Archived stations not ranked for these dates, with too few days on file: ${list(without.map(id=>data.stations[id].name))}.`:'';
 }
 const TONE={warm:'warm',runUp:'warm',up:'warm',high:'warm',cool:'cool',runDown:'cool',down:'cool',low:'cool',wet:'wet',rain:'wet',snowy:'wet',white:'wet'};
 let now;
 function week(){
  now=D.whole(data,S.week,nation,S.mine?favs:null);
  const got=D.facts(now,fmt),one=new Map(got.map(x=>[x.k,x]));
  $('wh').textContent='Week of '+D.day(now.start);
  $('weekLead').textContent=D.summary(now);$('weekLead').hidden=!$('weekLead').textContent;
  // A pair keeps its sides, so an empty card holds the place of one with nothing to show.
  const EMPTY={warm:'Warmest for the time of year',cool:'Coldest for the time of year',runUp:'Longest run above normal',runDown:'Longest run below normal',up:'Day furthest above normal',down:'Day furthest below normal'};
  $('facts').innerHTML=[['warm','cool'],['runUp','runDown'],['up','down'],['high','low'],['wet','rain'],['snowy','white']].filter(p=>p.some(k=>one.has(k))).flat().map(k=>{const x=one.get(k);
   if(!x)return `<div class="c f ${TONE[k]}"><small class="k">${EMPTY[k]||''}</small>None</div>`;
   return `<a class="c f ${TONE[k]}" href="${link(x.id,x.path)}"><small class="k">${x.label}</small><span class="n">${esc(name(x.id))}</span><span class="row"><b>${x.text}</b>${x.note?`<small>${x.note}</small>`:rank(x.rank,k==='cool'?-1:1)}</span></a>`}).join('');
  records();
 }
 const SCOPE=[['ever','All-time'],['month','Monthly'],['date','Daily']],TYPE=[['warm','Warm'],['cold','Cold'],['snow','Snow'],['precip','Precip']];
 function records(){
  const all=now.records,fits=(r,skip)=>(skip==='time'||!S.time||r.scope===S.time)&&(skip==='type'||!S.type||D.kind(r)===S.type)&&(skip==='region'||!S.region||region(r.id)===S.region)&&(skip==='state'||!S.state||state(r.id)===S.state);
  const rows=all.filter(r=>fits(r)),on=S.time||S.type||S.region||S.state;
  $('records').textContent=!all.length?'No records set':`${on?rows.length+' of '+all.length:all.length} record${all.length===1?'':'s'} set or tied`;
  for(const id of ['time','type','where'])$(id).hidden=!all.length;
  // Each card counts what it would show with the other choices as they are. Tapping a chosen card clears it.
  const cards=(key,items,of)=>{$(key).innerHTML=items.map(([k,t])=>{const n=all.filter(r=>fits(r,key)&&of(r)===k).length;return `<button type="button" data-k="${k}" aria-pressed="${S[key]===k}"${n||S[key]===k?'':' disabled'}><b>${n}</b>${t}</button>`}).join('');
   $(key).onclick=e=>{const b=e.target.closest('button');if(!b)return;S[key]=S[key]===b.dataset.k?'':b.dataset.k;S.recs=RECS;records();save();$(key).querySelector(`[data-k="${b.dataset.k}"]`)?.focus()}};
  cards('time',SCOPE,r=>r.scope);cards('type',TYPE,D.kind);
  const menu=(key,first,items)=>{$(key).innerHTML=`<option value="">${first}</option>`+items.map(k=>`<option${k===S[key]?' selected':''}>${k}</option>`).join('')};
  const regions=new Set(all.map(r=>region(r.id))),states=new Set(all.filter(r=>!S.region||region(r.id)===S.region).map(r=>state(r.id)));
  if(S.region)regions.add(S.region);if(S.state)states.add(S.state);
  menu('region','All regions',ORDER.filter(r=>regions.has(r)));menu('state','All states',[...states].sort());$('region').hidden=!nation;
  $('recs').innerHTML=rows.slice(0,S.recs).map(r=>{const [y,m,d]=D.parts(r.t),k=D.kind(r);
   return `<a class="c" href="${link(r.id,`h/${y}/${m+1}/${d}`)}"><span class="n">${esc(name(r.id))}</span><small class="n">${esc(r.head.replace(/ on record$/,''))}</small><span class="row"><b>${D.value(r,fmt)}</b><small>${D.brief(r.t)}, ${r.years} yr</small></span></a>`}).join('')||(all.length?'<p class="foot">No records match.</p>':'');
  $('more').hidden=rows.length<=RECS;$('more').textContent=S.recs<rows.length?`Show ${Math.min(MORE*2,rows.length-S.recs)} more`:'Show fewer';
  $('more').onclick=()=>{S.recs=S.recs<rows.length?S.recs+MORE*2:RECS;records()};
 }
 // Links to what is below the ranking, named as the sections are.
 function jumps(){
  const items=[['week',$('wh').textContent],['records','Records']];
  $('jumps').innerHTML=items.map(([id,text])=>`<a href="#${id}">${esc(text)}</a>`).join('');$('jumps').hidden=false;
 }
 function save(){
  const p=new URLSearchParams();if(S.win!=='d30')p.set('show',S.win==='d7'?7:'year');if(S.by!=='t')p.set('by',S.by);if(S.mine)p.set('mine',1);if(S.week||q.get('week'))p.set('week',D.iso(data.weeks[S.week].start));
  for(const k of ['time','type','region','state'])if(S[k])p.set(k,S[k]);
  history.replaceState(null,'',location.pathname+(p.size?'?'+p:''))
 }
 function draw(){
  if(favs.length){$('who').hidden=false;seg($('who'),[['all','All'],['mine','My stations']],S.mine?'mine':'all',k=>{S.mine=k==='mine';S.n=STEP;S.recs=RECS})}
  seg($('win'),[['d7','7 days'],['d30','30 days'],['year',whole?String(yr[0]):yr[0]+' so far']],S.win,k=>{S.win=k;S.n=STEP});
  seg($('by'),[['t','Temperature'],['p',innerWidth<420?'Precip.':'Precipitation'],['snow','Snow']],S.by,k=>{S.by=k;S.n=STEP});
  ranks();week();jumps();save();
 }
 $('weeks').innerHTML=data.weeks.map((w,i)=>`<option value="${i}">${D.brief(w.start)} to ${D.brief(w.end)}, ${D.parts(w.end)[0]}</option>`).join('');
 $('weeks').value=S.week;$('weeks').onchange=e=>{S.week=+e.target.value;S.recs=RECS;draw()};
 $('region').onchange=e=>{S.region=e.target.value;if(S.region&&S.state&&nation?.regions[S.state]!==S.region)S.state='';S.recs=RECS;records();save()};
 $('state').onchange=e=>{S.state=e.target.value;S.recs=RECS;records();save()};
 // Addresses from before the cities joined the list still land in the right place.
 const jump={week:'week',records:'records',cities:'week',runs:'week','city-records':'records'}[location.hash.slice(1)];
 $('wait').hidden=true;for(const id of ['ranks','week','how'])$(id).hidden=false;
 draw();
 if(jump)$(jump).scrollIntoView({behavior:'instant'})
})();
