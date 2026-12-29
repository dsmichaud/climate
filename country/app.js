'use strict';
(async()=>{
 const $=id=>document.getElementById(id),D=Digest,q=new URLSearchParams(location.search);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const stored=k=>{try{return localStorage.getItem(k)}catch{return null}};
 // Same units as the rest of the site.
 const metric=/^si/.test(stored('stationClimate.units')||''),u=metric?'°C':'°F';
 const fmt={mean:v=>`${(metric?(v-32)/1.8:v).toFixed(1).replace('-','−')}${u}`,diff:v=>`${(metric?v/1.8:v).toFixed(1)}${u}`,p:v=>metric?`${Math.round(v*25.4)} mm`:`${v.toFixed(2)} in`,snow:v=>metric?`${+(v*2.54).toFixed(1)} cm`:`${+v.toFixed(1)} in`};
 const json=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);return r.json()};
 let data,map;
 try{[data,map]=await Promise.all([json('../data/country/ranks.json'),json('map.json')]);if(data.version!==1)throw Error()}
 catch{$('wait').textContent='The city ranks did not load. Reload the page to try again.';return}
 const cities=map.cities.map(([sid,name,state,region,x,y])=>({sid,name:name+', '+state,region,x,y,row:data.rows[sid]})).filter(c=>c.row);
 const bySid=new Map(cities.map(c=>[c.sid,c])),regions=[...new Set(map.cities.map(c=>c[3]))];
 const order=['Northeast','Southeast','Midwest','Plains and Texas','West','Alaska','Hawaii'].filter(r=>regions.includes(r));
 const yr=D.parts(data.windows.year.end),whole=yr[1]===11&&yr[2]===31;
 const WORDS={t:['warmest','coldest'],p:['wettest','driest'],snow:['snowiest','least snowy']};
 const COLORS={t:[['#7f2d0c','#cf6a2e','#f0b18a'],['#123f6b','#3a7dbb','#a3c6e4']],p:[['#123f6b','#3a7dbb','#a3c6e4'],['#6b4a12','#b28438','#e0c48f']]};COLORS.snow=COLORS.p;
 const PLAIN='#b3bfc2',SIZE=[7,5.5,4.3,3.1];
 // Start on the visitor's own station when it has a city record here, else on the most unusual city.
 const recent=(()=>{try{const x=JSON.parse(stored('sc-recent')||'[]')[0];return typeof x==='string'?x:x?.id}catch{}})();
 const mine=Object.keys(data.pages).find(sid=>data.pages[sid]===recent);
 const S={win:({7:'d7',30:'d30',year:'year'})[q.get('show')]||'d30',by:['t','p','snow'].includes(q.get('by'))?q.get('by'):'t',region:order.includes(q.get('where'))?q.get('where'):'',city:bySid.has(q.get('city'))?q.get('city'):'',low:({low:true,high:false})[q.get('order')]??null,all:false};
 const get=c=>c.row[S.win]?.[S.by],shared=r=>r[3]>4;
 /** 0 record, 1 second or third, 2 fourth to tenth, 3 the rest. A value many years share, such as no snow, is not a rank. */
 const level=r=>shared(r)?3:r[0]===1?0:r[0]<=3?1:r[0]<=10?2:3;
 const color=r=>{const l=level(r);return l===3?PLAIN:COLORS[S.by][r[1]>0?0:1][l]};
 // From 1, the warm, wet or snowy end of the record, down to 0.
 const standing=r=>r[1]>0?1-(r[0]-.5)/r[2]:(r[0]-.5)/r[2];
 const size=x=>S.by==='t'?x.dep:x.v-x.usual;
 const seg=(el,items,now,pick)=>{el.innerHTML=items.map(([k,t])=>`<button type="button" data-k="${k}" aria-pressed="${k===now}">${t}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(b){pick(b.dataset.k);draw();el.querySelector(`[data-k="${b.dataset.k}"]`)?.focus()}}};
 const value=(k,x)=>k==='t'?`${fmt.diff(Math.abs(x.dep))} ${x.dep>=0?'above':'below'} normal`:fmt[k](x.v);
 const chosen=()=>cities.filter(c=>!S.region||c.region===S.region);
 let shown=[],spots=[],hot=null;

 // How many of the cities shown are in their top three at one end. The list starts from the busier end.
 const ends=(d,l=1)=>shown.filter(c=>{const r=get(c).rank;return r[1]===d&&level(r)<=l}).length;
 function lead(){
  const n=shown.length;
  if(!n){$('lead').textContent='No cities here can be ranked for these dates.';return}
  const said=[1,-1].map(d=>({k:ends(d),top:ends(d,0),w:WORDS[S.by][d>0?0:1]})).filter(x=>x.k).sort((a,b)=>b.k-a.k);
  const best=x=>!x.top?'':x.k===1?', the '+x.w+' on record':x.top===x.k?`, all of them at the ${x.w} on record`:`, including ${x.top} at the ${x.w} on record`;
  $('lead').textContent=!said.length?`None of ${n} cities is in its top three for these dates.`
   :said.map((x,i)=>`${x.k}${i?'':` of ${n} cities`} ${x.k===1?'ranks in its':'rank in their'} three ${x.w}${best(x)}.`).join(' ');
 }
 function frame(){ // the part of the map to show, in map units
  const box=S.region?map.cities.filter(c=>c[3]===S.region):null;
  if(!box)return [0,25,map.width-45,map.height-25];
  const xs=box.map(c=>c[4]),ys=box.map(c=>c[5]),pad=S.region==='Hawaii'?22:32;
  let x=Math.min(...xs)-pad,y=Math.min(...ys)-pad,w=Math.max(...xs)+pad-x,h=Math.max(...ys)+pad-y;
  if(h>w*.85){const k=h/.85;x-=(k-w)/2;w=k}if(h<w*.5){y-=(w*.5-h)/2;h=w*.5}
  return [x,y,w,h];
 }
 function paint(){
  const el=$('map'),w=el.clientWidth;if(!w)return;
  const [x,y,bw,bh]=frame(),k=w/bw,h=Math.round(bh*k),grow=Math.max(.78,Math.min(1.15,w/620))*(S.region?1.35:1);
  el.setAttribute('viewBox',`0 0 ${w} ${h}`);el.setAttribute('height',h);
  spots=shown.map(c=>({c,x:(c.x-x)*k,y:(c.y-y)*k,l:level(get(c).rank)}));
  const dots=[3,2,1,0].map(l=>spots.filter(s=>s.l===l).map(s=>`<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${(SIZE[l]*grow).toFixed(1)}" fill="${color(get(s.c).rank)}" stroke="#fff" stroke-width="1"/>`).join('')).join('');
  const ring=spots.find(s=>s.c.sid===S.city);
  el.innerHTML=`<path class="land" d="${map.outline}" transform="scale(${k}) translate(${-x} ${-y})"/>${dots}<g id="hot"></g>${ring?`<circle cx="${ring.x}" cy="${ring.y}" r="${SIZE[ring.l]*grow+4}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>`:''}`;
  el.setAttribute('aria-label',`Map of ${shown.length} cities. ${$('lead').textContent} The same ranks are in the list below.`);
 }
 function key(){
  const [a,b]=WORDS[S.by],cap=s=>s[0].toUpperCase()+s.slice(1),has=new Set(shown.map(c=>{const r=get(c).rank,l=level(r);return l===3?'3':l+(r[1]>0?'+':'-')}));
  const items=[['0+',cap(a)+' on record'],['1+','2nd or 3rd '+a],['2+','4th to 10th '+a],['3','In between'],['2-','4th to 10th '+b],['1-','2nd or 3rd '+b],['0-',cap(b)+' on record']];
  $('key').innerHTML=items.filter(([id])=>has.has(id)).map(([id,text])=>`<span><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="${Math.min(6.5,SIZE[+id[0]])}" fill="${id==='3'?PLAIN:COLORS[S.by][id[1]==='+'?0:1][+id[0]]}"/></svg>${text}</span>`).join('');
 }
 function card(){
  const c=bySid.get(S.city),row=c?.row[S.win];
  if(!c){$('card').innerHTML='<p>Tap a city on the map or in the list.</p>';return}
  const w=data.windows[S.win],end=row?.end??w.end,start=S.win==='year'?w.start:w.start-(w.end-end),rows=[];
  for(const [k,label] of [['t','Temperature'],['p','Precipitation'],['snow','Snow']]){
   const x=row?.[k];if(!x){rows.push(`<dt>${label}</dt><dd>Not ranked<small>Too few days or years on file</small></dd>`);continue}
   const [r,dir,,ties]=x.rank,word=WORDS[k][dir>0?0:1],say=k==='t'?fmt.mean:fmt[k];
   const best=x.best&&!shared(x.rank)?`${r===1?ties?'Tied with':'Previous '+word:word[0].toUpperCase()+word.slice(1)}: ${x.best[1]}, ${say(x.best[0])}`:'';
   const now=k==='t'?`Average ${say(x.v)}, ${value(k,x)}`:`${say(x.v)}, usually ${say(x.usual)}`;
   rows.push(`<dt>${label}</dt><dd><b>${esc(D.rankText(k,x.rank))}</b>${now}<small>${best?best+'. ':''}Record since ${x.first}</small></dd>`);
  }
  const page=data.pages[c.sid],dates=S.win==='year'&&whole&&end===w.end?String(yr[0]):`${D.brief(start)} to ${D.brief(end)}`;
  $('card').innerHTML=`<h2>${esc(c.name)}</h2><p>${dates}</p><dl>${rows.join('')}</dl><p><a href="../city/?city=${c.sid}">Normals and records</a></p>${page?`<p><a href="../#/${page}/1900-${new Date().getFullYear()}/graphs">Open the station pages</a></p>`:''}`;
 }
 function list(){
  const [a,b]=WORDS[S.by],cap=s=>s[0].toUpperCase()+s.slice(1),k=S.by,down=S.low??ends(-1)>ends(1);
  $('order').innerHTML=[a,b].map((t,i)=>`<option value="${i}">${cap(t)} first</option>`).join('');$('order').value=down?1:0;
  $('lh').textContent=S.region||'All cities';
  $('vh').textContent=k==='t'?'Against normal':'Total';
  // Ranks shared by many years go last, whichever end is first.
  const sorted=[...shown].sort((p,r)=>{const x=get(p),y=get(r);return shared(x.rank)-shared(y.rank)||(standing(y.rank)-standing(x.rank)||size(y)-size(x))*(down?-1:1)});
  $('rows').innerHTML=(S.all?sorted:sorted.slice(0,12)).map(c=>{const x=get(c),end=c.row[S.win].end;
   return `<tr class="${level(x.rank)<=1?'top':''}${c.sid===S.city?' on':''}"><td><button type="button" data-sid="${c.sid}">${esc(c.name)}</button>${end!=null?`<small>to ${D.day(end)}</small>`:''}</td><td>${k==='t'?(x.dep>=0?'+':'−')+fmt.diff(Math.abs(x.dep)):`${fmt[k](x.v)}<small>usually ${fmt[k](x.usual)}</small>`}</td><td>${esc(D.rankText(k,x.rank))}</td></tr>`}).join('');
  $('more').hidden=sorted.length<=12;$('more').textContent=S.all?'Show fewer':`Show all ${sorted.length}`;
  const without=map.cities.filter(c=>!S.region||c[3]===S.region).length-shown.length;
  $('left').textContent=without?`${without} ${without===1?'city is':'cities are'} not ranked here, with too few days or years on file.`:'';
 }
 function save(){
  const p=new URLSearchParams();if(S.win!=='d30')p.set('show',S.win==='d7'?7:'year');if(S.by!=='t')p.set('by',S.by);if(S.region)p.set('where',S.region);if(S.low!==null)p.set('order',S.low?'low':'high');if(S.city&&S.asked)p.set('city',S.city);
  history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));
 }
 function choose(sid,scroll){
  const c=bySid.get(sid);if(!c)return;
  S.city=sid;S.asked=true;if(S.region&&c.region!==S.region)S.region='';
  draw();if(scroll)$('city').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
 function draw(){
  seg($('win'),[['d7','7 days'],['d30','30 days'],['year',whole?String(yr[0]):yr[0]+' so far']],S.win,k=>S.win=k);
  seg($('by'),[['t','Temperature'],['p',innerWidth<420?'Precip.':'Precipitation'],['snow','Snow']],S.by,k=>{S.by=k;S.low=null});
  $('region').value=S.region;$('tip').hidden=true;hot=null;
  shown=chosen().filter(get);
  // Until the visitor picks a city, the card shows their own station's or the most unusual one here.
  if(!S.asked){const far=c=>get(c).rank[0]/get(c).rank[2],ranked=shown.filter(c=>!shared(get(c).rank));S.city=shown.some(c=>c.sid===mine)?mine:ranked.sort((a,b)=>far(a)-far(b))[0]?.sid||shown[0]?.sid||''}
  lead();key();paint();card();list();save();
 }
 // The nearest city to the pointer, close enough for a fingertip.
 const near=(e,reach)=>{const b=$('map').getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let m=null,d=reach*reach;for(const s of spots){const v=(s.x-x)**2+(s.y-y)**2;if(v<d){d=v;m=s}}return m};
 $('map').addEventListener('click',e=>{const s=near(e,28);if(s)choose(s.c.sid)});
 $('map').addEventListener('pointermove',e=>{
  if(e.pointerType==='touch')return;
  const s=near(e,24),t=$('tip');
  if(s!==hot){hot=s;$('hot').innerHTML=s?`<circle cx="${s.x}" cy="${s.y}" r="9" fill="none" stroke="var(--ink)" stroke-width="2"/>`:''}
  t.hidden=!s;if(!s)return;
  const x=get(s.c),b=document.createElement('b');b.textContent=s.c.name;t.replaceChildren(b,D.rankText(S.by,x.rank)+', '+value(S.by,x));
  const r=t.getBoundingClientRect();t.style.left=Math.max(8,Math.min(innerWidth-r.width-8,e.clientX+14))+'px';t.style.top=Math.max(8,e.clientY-r.height-14)+'px';
 });
 $('map').addEventListener('pointerleave',()=>{hot=null;$('tip').hidden=true;const g=$('hot');if(g)g.innerHTML=''});
 $('rows').onclick=e=>{const b=e.target.closest('[data-sid]');if(b)choose(b.dataset.sid,true)};
 $('more').onclick=()=>{S.all=!S.all;list()};
 $('order').onchange=e=>{S.low=e.target.value==='1';list();save()};
 $('region').innerHTML='<option value="">Whole country</option>'+order.map(r=>`<option>${r}</option>`).join('');
 $('region').onchange=e=>{S.region=e.target.value;S.all=false;if(S.region&&bySid.get(S.city)?.region!==S.region)S.asked=false;draw()};
 $('names').innerHTML=[...cities].sort((a,b)=>a.name<b.name?-1:1).map(c=>`<option value="${esc(c.name)}">`).join('');
 const find=exact=>{const s=$('find').value.trim().toLowerCase();if(!s)return;const c=cities.find(c=>c.name.toLowerCase()===s)||!exact&&(cities.find(c=>c.name.toLowerCase().startsWith(s))||cities.find(c=>c.name.toLowerCase().includes(s)));if(c){$('find').value='';$('find').blur();choose(c.sid)}};
 $('find').oninput=()=>find(true);$('find').onchange=()=>find(false);$('find').onkeydown=e=>{if(e.key==='Enter')find(false)};
 $('sub').textContent=`U.S. cities against their own official records, through ${D.day(data.through)}. Updated each night.`;
 $('wait').hidden=true;for(const id of ['ranks','list','how'])$(id).hidden=false;
 S.asked=!!S.city;
 new ResizeObserver(()=>paint()).observe($('map').parentElement);
 draw();
})();
