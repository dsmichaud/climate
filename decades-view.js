// Ten-year averages drawn into Long record, for any station (the calculations are in decades.js).
// mount(host, {id, load, years, link, same}): `load` gives {book, info, source}, `link(page)` an address at this station.
(()=>{
'use strict';
/** A daily record as rows {date, tmax, tmin, prcp, snow} in °F and inches, in the layout decades.js reads. Impossible days are left out. */
function book(rows){
 const DAY=864e5,ok=Number.isFinite,cols={hi:'tmax',lo:'tmin',p:'prcp',snow:'snow'},fields={};
 const good=rows.filter(r=>/^\d{4}-\d\d-\d\d$/.test(r.date)&&!(r.tmax<r.tmin)&&!(r.tmax-r.tmin>90)).sort((a,b)=>a.date<b.date?-1:1);
 for(const [k,c] of Object.entries(cols)){
  const have=good.filter(r=>ok(r[c])&&(k==='p'?r[c]>=0&&r[c]<45:k==='snow'?r[c]>=0&&r[c]<80:r[c]>=-90&&r[c]<=135));if(!have.length)continue;
  const at=r=>Date.parse(r.date)/DAY,base=at(have[0]),data=Array(at(have.at(-1))-base+1).fill(null);for(const r of have)data[at(r)-base]=r[c];
  fields[k]={base,data};
 }
 return fields.hi&&fields.lo?{until:good.filter(r=>ok(r.tmax)&&ok(r.tmin)).at(-1).date,fields}:null;
}
/** NOAA's adjustment from then/network.json: [first year, [[years, value], ...], shifts]. */
const info=x=>x?{first:x[0],adj:x[1].flatMap(([n,v])=>Array(n).fill(v)),shifts:x[2]}:{};
const HTML=`<p id="dc-wait" role="status">Loading…</p>
<section id="dc-one" hidden><div class="ctl cn"><label class="tsel">Show <select id="dc-show"></select></label><label class="tsel">Compare with <select id="dc-then"></select></label></div>
<h2 id="dc-said"></h2><p class="lead" id="dc-also"></p>
<p class="key"><span><i class="dot"></i>one year</span><span><i class="bar"></i>ten-year average</span><span id="dc-dash"><i class="dash"></i>with station changes taken out</span></p>
<div id="dc-chart"></div><p id="dc-year" aria-live="polite"></p><h3 id="dc-mh"></h3><div id="dc-months"></div></section>
<section id="dc-all" hidden><h2>Ten-year averages</h2><div class="wide"><table id="dc-table" class="few"></table></div><button type="button" class="tbtn" id="dc-more"></button><p class="foot" id="dc-foot"></p></section>
<section id="dc-site" hidden><h2>Changes at the station</h2><div id="dc-changes"></div></section>
<details id="dc-how" hidden><summary>How this is counted</summary><p>A year needs 350 days with both a high and a low, and a ten-year average needs eight such years. Highs and lows are rounded to whole degrees before days are counted. The freeze-free season runs from the last low of <span data-at="32">32°F</span> or below in spring to the first in fall. A winter is named for the year it ends.</p><p>“Unclear” marks a change no larger than the usual swings from year to year could produce.</p><p>NOAA’s adjusted record is <a href="https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-monthly">GHCN-Monthly, version 4</a>. It compares each station with its neighbors and takes out shifts they did not share, such as a move, a new sensor or building nearby. NOAA works it out again as new months arrive, so the corrected figures can shift by a degree where a station has changed often. It covers average temperature only, so day counts, rain and snow are as measured.</p></details>`;
async function mount(host,o){
 host.classList.add('dc');host.innerHTML=HTML;
 const $=id=>host.querySelector('#dc-'+id),T=ThenNow,q=new URLSearchParams(location.hash.split('?')[1]||''),finite=Number.isFinite;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const stored=k=>{try{return localStorage.getItem(k)}catch{return null}};
 // Same units as the rest of the site.
 const metric=/^si/.test(stored('stationClimate.units')||''),deg=metric?'°C':'°F';
 const conv={t:v=>metric?(v-32)/1.8:v,days:v=>v,p:v=>metric?v*25.4:v,snow:v=>metric?v*2.54:v};
 const at=v=>metric?`${String(+((v-32)/1.8).toFixed(1)).replace('-','−')}°C`:`${v}°F`,inch=metric?'25 mm':'1 in';
 const unit={t:deg,days:'days',p:metric?'mm':'in',snow:metric?'cm':'in'},word={p:metric?'mm':'inches',snow:metric?'cm':'inches'};
 // Decimals are set for a whole row, so every change matches the two figures beside it.
 const places=row=>row.unit==='t'?1:row.unit==='p'?metric?0:1:Math.min(...row.cells.filter(Boolean).map(c=>conv[row.unit](c.mean)))<10?1:0;
 const num=(v,d)=>v.toFixed(d).replace(/^-(0(\.0+)?)$/,'$1').replace('-','−'),plus=(v,d)=>(+v.toFixed(d)>0?'+':'')+num(v,d);
 const shown=(row,i,extra=0)=>+(conv[row.unit](row.cells[i].mean+extra)).toFixed(places(row));
 const label=r=>r.group==='d'?r.id==='wet'?`${inch} or more of precipitation`:`a ${r.name} of ${at(r.at)} or ${r.dir>0?'above':'below'}`:r.name;
 const title=r=>r.group==='d'?`Days with ${label(r)}`:r.long||r.name;
 const span=b=>`${b.from}–${b.to}`,brief=b=>`${b.from}–${String(b.to).slice(2)}`;
 const json=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);return r.json()};
 const date=d=>new Date(Date.UTC(2025,0,1+Math.round(d))).toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric'});
 let S,row,wide=0;const name=x=>globalThis.CityNames?.[x]||x;
 for(const x of host.querySelectorAll('[data-at]'))x.textContent=at(+x.dataset.at);
 const page=o.link;
 const shifts=()=>[...new Set((S.info.shifts||[]).map(s=>+s.slice(0,4)).filter(y=>y>=S.blocks[S.then].from&&y<=S.last))];
 const now=()=>S.blocks.length-1,gap=()=>S.blocks[now()].from-S.blocks[S.then].from;

 // The answer in one sentence, then what a reader needs to judge it.
 function words(){
  const a=S.blocks[S.then],z=S.blocks[now()],d=places(row),x=shown(row,S.then),y=shown(row,now()),c=y-x,same=!+c.toFixed(d),both=[row.cells[S.then],row.cells[now()]];
  const more=Math.abs(c).toFixed(d),A=span(a),Z=span(z),than=(up,down)=>same?`the same as in ${A}`:`${more}${row.unit==='t'?'°':''} ${c>0?up:down} than in ${A}`,from=same?`the same as in ${A}`:`${c>0?'up':'down'} from ${num(x,d)} in ${A}`;
  $('said').textContent=row.id==='mean'?`${Z} averaged ${num(y,1)}${deg}, ${than('warmer','colder')}`:row.group==='t'?`${row.id==='high'?'Highs':'Lows'} averaged ${num(y,1)}${deg} in ${Z}, ${than('warmer','colder')}`
   :row.id==='season'?`${num(y,d)} days without a freeze in ${Z}, ${than('longer','shorter')}`:row.id==='rain'?`${num(y,d)} ${word.p} of precipitation a year in ${Z}, ${from}`:row.id==='snow'?`${num(y,d)} ${word.snow} of snow a winter in ${Z}, ${from}`
   :`${num(y,d)} days a year with ${label(row)} in ${Z}, ${from}`;
  const say=[],fix=T.adjusted(S,S.then),near=T.region(S,S.then),scale=metric?1/1.8:1,close=gap()<30;
  if(!close&&!T.differs(...both))say.push('That is within the usual swings from year to year.');
  if(row.id==='mean'){
   if(fix&&!shifts().length)say.push('NOAA has found no change at the station in these years.');
   else if(fix){
    const v=+(shown(row,now(),fix.now)-shown(row,S.then,fix.then)).toFixed(1);
    say.push(`With the changes NOAA found at the station taken out, the ${v<0?'fall':'rise'} is ${Math.abs(v).toFixed(1)}°.`);
    if(Math.abs(v-c)>=scale)say.push('With a gap that wide, the true size is uncertain.');
   }else if(near!==null)say.push(`NOAA’s adjusted records at ${T.list(S.info.region.of.map(name))} rose ${(near*scale).toFixed(1)}° over the same years.`);
   else say.push('NOAA has no adjusted record here to check that against.');
  }
  let html=esc(say.join(' '));
  if(close){
   const far=S.usable[0]===S.then&&S.info.near;
   html+=` Only ${gap()} years apart, so chance plays a large part.${far?` <a href="#/${far[0]}/1900-${new Date().getFullYear()}/longrec?decades=1">${esc(name(far[0]))}</a> goes back to ${far[1]}.`:''}`;
  }
  $('also').innerHTML=html.trim();$('also').hidden=!html.trim();
 }

 const ticks=(a,b,n)=>{const raw=(b-a)/n,p=10**Math.floor(Math.log10(raw)),s=[1,2,5,10].find(k=>k*p>=raw)*p,o=[];for(let v=Math.ceil(a/s-1e-9)*s;v<=b+1e-9;v+=s)o.push(+v.toFixed(6));return o};
 function chart(){
  const w=Math.max(280,$('chart').clientWidth),h=w<520?250:300,l=34,r=6,t=22,b=24,f=conv[row.unit],pts=T.yearly(S,row).map(([y,v])=>[y,f(v)]),d=places(row);
  const blocks=S.blocks.map((x,i)=>({...x,i,v:row.cells[i]&&f(row.cells[i].mean)})),fix=row.id==='mean'?S.blocks.map((x,i)=>T.adjusted(S,i)):[];
  const y0=Math.min(pts[0][0],blocks.find(x=>finite(x.v)).from),y1=S.last;let lo=Math.min(...pts.map(p=>p[1])),hi=Math.max(...pts.map(p=>p[1]));
  const pad=(hi-lo||1)*.07;hi+=pad;lo=row.unit!=='t'&&lo-pad*3<0?0:lo-pad;
  const X=y=>l+(y-y0+.5)/(y1-y0+1)*(w-l-r),Y=v=>t+(hi-v)/(hi-lo)*(h-t-b),tone=i=>i===S.then?'var(--then)':i===now()?'var(--now)':'#7d8b91',each=X(y0+10)-X(y0);
  let o=ticks(lo,hi,4).map(v=>`<line x1="${l}" x2="${w-r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--soft)"/><text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${num(v,v%1?1:0)}</text>`).join('');
  for(const x of blocks){
   const left=Math.max(X(x.from-.5),l);
   o+=`<line x1="${left}" x2="${left}" y1="${h-b}" y2="${h-b+5}" stroke="var(--rule)"/>`;
   if(each>62)o+=`<text x="${(left+X(x.to+.5))/2}" y="${h-6}" text-anchor="middle">${brief(x)}</text>`;else if(x.from>=y0)o+=`<text x="${left+2}" y="${h-6}">${x.from}</text>`;
  }
  o+=`<line x1="${l}" x2="${w-r}" y1="${h-b}" y2="${h-b}" stroke="var(--rule)"/>`;
  const size=w<520?2.4:3.2;
  for(const [y,v] of pts){const i=blocks.findIndex(x=>y>=x.from&&y<=x.to),on=i===S.then||i===now();o+=`<circle cx="${X(y).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${size}" fill="${on?tone(i):'#a9b6b9'}"${on?' fill-opacity=".45"':''}/>`}
  for(const x of blocks)if(fix[x.i])o+=`<line x1="${X(x.from-.35)}" x2="${X(x.to+.35)}" y1="${Y(f(row.cells[x.i].mean+fix[x.i].then))}" y2="${Y(f(row.cells[x.i].mean+fix[x.i].then))}" stroke="${tone(x.i)}" stroke-width="2" stroke-dasharray="4 3"/>`;
  for(const x of blocks)if(finite(x.v)){
   const main=x.i===S.then||x.i===now(),over=fix[x.i]&&f(row.cells[x.i].mean+fix[x.i].then)>x.v&&Y(x.v)-Y(f(row.cells[x.i].mean+fix[x.i].then))<20;
   o+=`<line x1="${X(x.from-.35)}" x2="${X(x.to+.35)}" y1="${Y(x.v)}" y2="${Y(x.v)}" stroke="${tone(x.i)}" stroke-width="4" stroke-linecap="round"/><text class="v${main?' b':''}" x="${(X(Math.max(x.from,y0)-.5)+X(x.to+.5))/2}" y="${over?Y(x.v)+(main?18:16):Y(x.v)-8}" text-anchor="middle">${num(x.v,d)}</text>`;
  }
  $('chart').innerHTML=`<svg viewBox="0 0 ${w} ${h}" tabindex="0" role="img" aria-label="${esc(title(row))} by year with ten-year averages. Arrow keys step through the years.">${o}<circle id="hit" r="6" fill="none" stroke="var(--ink)" stroke-width="2" visibility="hidden"/></svg>`;
  const svg=$('chart').firstChild,one=v=>num(v,row.unit==='t'||row.unit==='p'&&!metric||row.unit==='snow'?1:0)+(row.unit==='t'?deg:' '+(row.unit==='days'&&v===1?'day':unit[row.unit])),open=y=>row.id==='snow'?`<a href="${page('hs/'+y)}">${y-1}–${String(y).slice(2)}</a>`:`<a href="${page('h/'+y)}">${y}</a>`;
  const best=dir=>pts.reduce((m,p)=>(p[1]-m[1])*dir>=0?p:m),top=best(1),low=best(-1);
  const rest=`${{t:'Warmest',p:'Wettest',snow:'Snowiest',days:row.id==='season'?'Longest':'Most'}[row.unit]}: ${open(top[0])}, ${one(top[1])}. ${{t:'Coldest',p:'Driest',snow:'Least',days:row.id==='season'?'Shortest':'Fewest'}[row.unit]}: ${open(low[0])}, ${one(low[1])}.`;
  $('year').innerHTML=rest;let k=-1;
  const mark=i=>{k=i;const [y,v]=pts[i],c=$('hit');c.setAttribute('cx',X(y));c.setAttribute('cy',Y(v));c.setAttribute('visibility','visible');$('year').innerHTML=`${open(y)}: ${one(v)}`};
  const point=e=>{const box=svg.getBoundingClientRect(),x=(e.clientX-box.left)/box.width*w;mark(pts.reduce((m,p,i)=>Math.abs(X(p[0])-x)<Math.abs(X(pts[m][0])-x)?i:m,0))};
  svg.addEventListener('pointermove',point);svg.addEventListener('pointerdown',point);
  svg.addEventListener('keydown',e=>{const s={ArrowLeft:-1,ArrowRight:1}[e.key];if(s){e.preventDefault();mark(k<0?s>0?0:pts.length-1:Math.min(pts.length-1,Math.max(0,k+s)))}});
  $('dash').hidden=!fix.some(Boolean);
 }

 function months(){
  const m=T.monthly(S,row,S.then);
  $('mh').textContent=row.id==='season'?'When freezes end and begin':`Change by month, ${row.unit==='t'?deg:unit[row.unit]}`;
  if(row.id==='season'){
   const f=T.freezes(S,S.then),line=(t,[a,b])=>`<p class="lead">${t}: <b>${date(a)}</b> then, <b>${date(b)}</b> now</p>`;
   $('months').innerHTML=f?line('Last in spring',f.spring)+line('First in fall',f.fall):'';return
  }
  const f=v=>row.unit==='t'?v*(metric?1/1.8:1):conv[row.unit](v),seen=m.map(x=>({...x,x:f(x.d)})),most=Math.max(...seen.map(x=>Math.abs(x.x)),.01),d=row.unit==='p'&&!metric||most<10?1:0;
  const w=Math.max(280,$('months').clientWidth),up=Math.max(0,...seen.map(x=>x.x)),down=Math.max(0,...seen.map(x=>-x.x)),unitH=88/(up+down||1),top=18,zero=top+up*unitH,h=zero+down*unitH+18+20,each=w/seen.length,bar=Math.min(38,each-8);
  $('months').innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(seen.map(x=>`${x.name} ${plus(x.x,d)}`).join(', '))}">`+seen.map((x,n)=>{
   const c=(n+.5)*each,s=x.name.slice(0,each<40?1:3),tall=Math.max(1.5,Math.abs(x.x)*unitH),y=x.x>=0?zero-tall:zero;
   return `<rect x="${c-bar/2}" y="${y}" width="${bar}" height="${tall}" rx="2" fill="var(--now)"${x.clear?'':' fill-opacity=".35"'}/><text class="v" x="${c}" y="${x.x>=0?y-5:y+tall+14}" text-anchor="middle">${plus(x.x,d)}</text><a href="${page('m/'+(x.m+1))}" aria-label="${x.name}"><text x="${c}" y="${h-4}" text-anchor="middle">${s}</text></a>`}).join('')+`<line x1="0" x2="${w}" y1="${zero}" y2="${zero}" stroke="var(--rule)"/></svg>${seen.some(x=>!x.clear)?'<p class="foot">Pale bars are within the usual swings from year to year.</p>':''}`;
 }

 function table(){
  const kind=i=>i===S.then?'a':i===now()?'z':'o',cols=S.blocks.map((b,i)=>i),none='<span aria-label="too few years">–</span>';
  const line=r=>{const d=places(r),x=r.cells[S.then],y=r.cells[now()],c=x&&y?shown(r,now())-shown(r,S.then):NaN,clear=x&&y&&T.differs(x,y);
   return `<tr${r===row?' class="on"':''}><td><button type="button" data-show="${r.id}">${esc(label(r)).replace(/^./,c=>c.toUpperCase())}</button></td>${cols.map(i=>`<td class="${kind(i)}">${r.cells[i]?num(shown(r,i),d):none}</td>`).join('')}<td class="${clear?'':'un'}">${finite(c)?plus(c,d)+(clear?'':'<small>unclear</small>'):none}</td></tr>`};
  const fix=S.blocks.map((b,i)=>T.adjusted(S,i)),mean=S.rows[0],set=i=>shown(mean,i,fix[i].then);
  const sub=fix.at(-1)&&fix.some((x,i)=>x&&i<now())?`<tr class="sub"><td>Station changes taken out</td>${cols.map(i=>`<td class="${kind(i)}">${fix[i]?num(set(i),1):none}</td>`).join('')}<td>${fix[S.then]?plus(set(now())-set(S.then),1):none}</td></tr>`:'';
  const head=(t,rows)=>rows.length?`<tr><th scope="rowgroup" colspan="${cols.length+2}"><span>${t}</span></th></tr>${rows.map(r=>line(r)+(r===mean?sub:'')).join('')}`:'',of=g=>S.rows.filter(r=>r.group===g);
  const last=of('s').map(r=>({...r,name:`${r.name}, ${unit[r.unit]}`}));
  $('table').innerHTML=`<thead><tr><th></th>${cols.map(i=>`<th scope="col" class="${kind(i)}">${brief(S.blocks[i])}</th>`).join('')}<th scope="col">Change</th></tr></thead><tbody>${head(`Temperature, ${deg}`,of('t'))}${head('Days a year with',of('d'))}${head('Season, rain and snow',last)}</tbody>`;
  if(row.group==='s')$('table').querySelector(`[data-show="${row.id}"]`)?.closest('tr').classList.add('on');
  const missing=S.missing,part=S.through<S.last+'-12-31';
  $('foot').innerHTML=[missing.length?`Too few complete years to compare ${T.list(missing)}.`:'',part?`${S.last} runs through ${new Date(S.through).toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric'})}.`:'',`<a href="${page('longrec')}">Every year on file</a>`].filter(Boolean).join(' ');
  $('more').hidden=S.blocks.length<3;$('more').textContent=$('table').classList.contains('few')?`Show all ${S.blocks.filter((b,i)=>S.rows[0].cells[i]).length} ten-year averages`:'Show only the two compared';
 }

 function changes(){
  const I=S.info,o=[],full=s=>new Date(s).toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'}),k=metric?1/1.8:1;
  if(I.moved){
   const [when,from,hi,lo,what]=I.moved;
   o.push(`${what?'The '+what+' have':'Readings have'} come from the airport since ${full(when)}. Before that they came from ${from}, and those years are left out.`);
   if(finite(hi))o.push(`On days both reported, highs at the airport were ${Math.abs(hi*k).toFixed(1)}° ${hi>0?'warmer':'colder'} and lows ${Math.abs(lo*k).toFixed(1)}° ${lo>0?'warmer':'colder'}.`);
  }
  if(I.note)o.push(I.note);
  if(I.moves)o.push(...I.moves);
  if(S.source)o.push(S.source);
  const years=shifts();
  if(years.length)o.push(`Measured against neighboring stations, NOAA found ${years.length===1?'a shift':'shifts'} in ${T.list(years)}.`);
  $('changes').innerHTML=o.map(x=>`<p>${esc(x)}</p>`).join('');$('site').hidden=!o.length;
 }

 function draw(){
  $('then').innerHTML=S.usable.map(i=>`<option value="${i}">${span(S.blocks[i])}</option>`).join('');$('then').value=S.then;
  const group=(t,g)=>`<optgroup label="${t}">${S.rows.filter(r=>r.group===g).map(r=>`<option value="${r.id}">${esc(title(r))}</option>`).join('')}</optgroup>`;
  $('show').innerHTML=group('Temperature','t')+group('Days','d')+group('Season, rain and snow','s');$('show').value=row.id;
  if(!row.cells[S.then]){const i=S.usable.find(i=>row.cells[i]);if(i===undefined)row=S.rows[0];else S.then=i;$('then').value=S.then;$('show').value=row.id}
  words();wide=$('chart').clientWidth;chart();months();table();changes();
  const p=new URLSearchParams({decades:1});if(row.id!=='mean')p.set('show',row.id);if(S.then!==S.first0)p.set('then',S.blocks[S.then].from);
  history.replaceState(history.state,'',location.hash.split('?')[0]+'?'+p);
 }
 $('then').onchange=e=>{S.then=+e.target.value;draw()};
 $('show').onchange=e=>{row=S.rows.find(r=>r.id===e.target.value);draw()};
 $('table').onclick=e=>{const b=e.target.closest('[data-show]');if(!b)return;row=S.rows.find(r=>r.id===b.dataset.show);draw();$('one').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});$('show').focus({preventScroll:true})};
 $('more').onclick=()=>{$('table').classList.toggle('few');table()};
 let got;try{got=await o.load()}catch(e){console.error(e)}
 if(!host.isConnected)return;
 if(!got?.book){$('wait').textContent=got?.why||'The daily record did not load. Try again in a moment.';return}
 S=T.build(got.book,got.info||{});
 if(!S){$('wait').textContent='Fewer than two full ten-year stretches are on file here.';return}
 S.source=got.source;S.first0=S.then;
 // The same kind of day has other thresholds in another climate.
 const want=q.get('show'),kind=x=>String(x).replace(/\d+$/,'');
 row=S.rows.find(r=>r.id===want)||S.rows.filter(r=>kind(r.id)===kind(want)).at(-1)||S.rows[0];
 const from=S.usable.find(i=>S.blocks[i].from===+q.get('then'));if(from!==undefined)S.then=from;
 $('wait').hidden=true;for(const x of ['one','all','how'])$(x).hidden=false;draw();
 new ResizeObserver(()=>{if(host.isConnected&&!$('one').hidden&&$('chart').clientWidth!==wide){wide=$('chart').clientWidth;chart();months()}}).observe($('chart'));
}
const api={mount,book,info};if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.DecadesView=api;
})();
