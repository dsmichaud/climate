'use strict';
const $=id=>document.getElementById(id),el=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x};
const sites={
 KPSM:['Portsmouth',84,53],KDAW:['Rochester',61,38],KCON:['Concord',42,46],KMHT:['Manchester',46,64],
 K1P1:['Plymouth',52,19],KLEB:['Lebanon',30,32],KBTV:['Burlington',22,10],KALB:['Albany',11,68],
 KSFM:['Sanford',71,22],KPWM:['Portland',90,35],KBVY:['Beverly',78,72],KBOS:['Boston',60,85],KORH:['Worcester',36,84]
};
const fields={p:['Sea-level pressure','hPa',[980,990,1000,1010,1020]],t:['Temperature','°F',[15,25,32,40,60]],v:['Visibility','mi',[.25,.5,1,3,6]],w:['Wind','kt',[5,10,20,30,40]],g:['Gust','kt',[15,25,35,45,55]],td:['Dew point','°F',[10,20,30,40,55]]};
const codeNames={SN:'snow',RA:'rain',FZRA:'freezing rain',FZDZ:'freezing drizzle',DZ:'drizzle',FG:'fog',FZFG:'freezing fog',BR:'mist',BLSN:'blowing snow',PL:'ice pellets',HZ:'haze',SHRA:'rain showers',SHSN:'snow showers',TSRA:'thunderstorm with rain'};
const day=86400000,query=Object.fromEntries(new URLSearchParams(location.search));
let match,inMatch,events,borders,index,current,base,rows,token=0,timer,selected,windows,lastSite;
function parseDate(s){return Date.parse(s+'T00:00:00Z')}
const iso=t=>new Date(t).toISOString().slice(0,10);
const fmt=t=>new Date(t).toLocaleString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const val=x=>x==null?'—':String(x);
const degree=v=>v==null?null:Math.round(v);
const thermal=k=>k==='t'||k==='td';
const label=(r,key)=>r?.[key]==null?'—':(thermal(key)?degree(r[key]):r[key])+' '+fields[key][1];
const dateOK=x=>/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(parseDate(x))&&iso(parseDate(x))===x;
const layer=()=>$('field').value,site=()=>$('station').value;
async function json(path){const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error(path);return r.json()}
const {annual,extract}=EventNarrative;
function stop(){if(timer&&!$('replay').hidden)save();clearInterval(timer);timer=null;$('play').textContent='▶ Play'}
function play(){
 if(timer){stop();return}
 if(+$('clock').value>=+$('clock').max)move(0);
 $('play').textContent='Ⅱ Pause';
 timer=setInterval(()=>{
  const i=+$('clock').value,end=+$('clock').max;
  move(i>=end?0:Math.min(end,i+(window.StormImages?.stride(60)||1)));
  if(+$('clock').value>=end&&!$('repeatPlay').checked)stop();
 },+$('speed').value)
}
function move(i){$('clock').value=i;draw();if(!timer)save()}
function save(){
 const url=new URL(location.href),args={event:current.id};
 if($('plotStyle').value==='numbers')args.style='numbers';
 if(current.id==='custom')Object.assign(args,{from:current.from,to:current.to});
 Object.assign(args,{station:site(),field:layer(),hour:$('clock').value});
 if(match)args.match=match.join(',');
 url.search=new URLSearchParams(args);history.replaceState(null,'',url);$('copy').textContent='Copy this moment'
}
function custom(from,to){
 return {id:'custom',from,to,field:'t',name:'Custom replay',lead:'Your weather window',marks:[],text:'Select a station to see the observed temperature range, lowest pressure and strongest reported gust. Use the timeline to compare conditions across the region.'}
}
function valid(from,to){
 return dateOK(from)&&dateOK(to)&&from>='1991-01-01'&&to<=$('to').max&&from<=to&&parseDate(to)-parseDate(from)<14*day
}
// Include 23:59 on the last date so late routine reports remain accessible.
function frame(i){return base+Math.min(i*3600000,(+$('clock').max)*3600000-60000)}
function hourOf(mark){return (parseDate(mark[0].slice(0,10))-base)/day*24+Number(mark[0].slice(11))}
async function load(e,opts={}){
 stop();const serial=++token;current=e;lastSite=null;window.NwsReader?.start(e,stop);
 $('picker').value=e.id;$('dates').hidden=e.id!=='custom';$('from').value=e.from;$('to').value=e.to;
 $('intro').hidden=false;$('replay').hidden=$('log').hidden=$('retry').hidden=true;
 $('headline').textContent=e.lead;$('history').textContent=e.text;
 $('period').textContent=(e.id==='custom'?'':e.name+' · ')+fmt(parseDate(e.from)).replace(/, \d+:.*/,'')+' to '+fmt(parseDate(e.to)).replace(/, \d+:.*/,'');
 $('source').hidden=!e.source;
 if(e.source){$('source').href=e.source;$('source').textContent=e.credit+' ↗'}
 base=parseDate(e.from);const end=parseDate(e.to),n=(end-base)/day*24+24;
 const bounds=String(opts.match||'').split(',').map(Number);
 match=e.id==='custom'&&bounds.length===3&&bounds.every(Number.isSafeInteger)&&bounds[0]>=0&&bounds[1]<=n*60&&bounds[0]<bounds[1]&&bounds[2]>=bounds[0]&&bounds[2]<bounds[1]?bounds:null;
 inMatch=!!match;
 $('recap').open=false;
 const fresh={},jobs=[],failed=[];
 for(const id of Object.keys(sites)){
  fresh[id]=[];
  for(let y=+e.from.slice(0,4);y<=+e.to.slice(0,4);y++){
   if(!index[id]?.years.includes(y))continue;
   jobs.push(async()=>{
    for(let attempt=0;attempt<2;attempt++){
     if(serial!==token)return;
     try{fresh[id].push(...extract(await annual(id,y),e.from,e.to));return}
     catch{if(attempt===1)failed.push(id+' '+y)}
    }
   })
  }
 }
 let done=0;const total=jobs.length;
 $('progress').hidden=false;$('progress').max=total||1;$('progress').value=0;
 $('status').textContent='Requesting '+total+' station files…';
 await Promise.all(Array.from({length:4},async()=>{
  while(serial===token&&jobs.length){
   await jobs.shift()();
   if(serial!==token)return;
   $('progress').value=++done;$('status').textContent='Reading station files · '+done+' of '+total
  }
 }));
 if(serial!==token)return;
 $('progress').hidden=true;$('retry').hidden=!failed.length;
 rows=fresh;windows={};
 const reporting=Object.keys(rows).filter(id=>rows[id].length);
 $('status').textContent=reporting.length+' of '+Object.keys(sites).length+' airports reporting · '+Object.values(rows).reduce((n,r)=>n+r.length,0).toLocaleString()+' reports'+(failed.length?' · Download failed for '+failed.join(', '):'');
 $('coverage').textContent=Object.keys(rows).map(id=>id+' · '+rows[id].length).join('  /  ');
 if(!reporting.length){$('status').textContent+=' · No observations loaded for this period. Try another date or retry.';return}
 const misses=Object.keys(rows).filter(id=>!rows[id].length);
 if(misses.length)$('status').textContent+=' · No reports loaded for '+misses.join(', ');
 for(const [id,list] of Object.entries(rows)){
  list.sort((a,b)=>a.ts-b.ts);
  let j=-1;
  windows[id]=Array.from({length:n+1},(_,i)=>{
   const ts=base+Math.min(i*3600000,n*3600000-60000);
   while(list[j+1]?.ts<=ts)j++;
   return j>=0&&ts-list[j].ts<=3600000?list[j]:null
  })
 }
 $('clock').max=n;$('first').textContent=e.from;$('last').textContent=e.to;
 const focal=e.marks[e.focus],defaultStation=focal?.[1]||(reporting.includes('KPSM')?'KPSM':reporting[0]);
 $('station').value=Object.hasOwn(sites,opts.station)?opts.station:defaultStation;
 $('field').value=Object.hasOwn(fields,opts.field)?opts.field:e.field;
 $('marks').replaceChildren();
 for(const mark of e.marks){
  const b=el('button',mark[2]);b.onclick=()=>{stop();$('station').value=mark[1];$('field').value=e.field;move(hourOf(mark))};$('marks').append(b)
 }
 if(!e.marks.length){
  const all=reporting.flatMap(id=>rows[id].map(r=>({...r,id})));
  const notes=[];
  for(const [key,title,sign] of [['p','Lowest pressure',-1],['g','Strongest gust',1],['v','Lowest visibility',-1]]){
   const best=all.filter(r=>r[key]!==null&&r.ts<base+n*3600000).sort((a,b)=>sign*(b[key]-a[key]))[0];
   if(!best)continue;
   notes.push(title+' · '+sites[best.id][0]+' reported '+label(best,key)+' at '+fmt(best.ts)+' ET.');
   const b=el('button',title);b.onclick=()=>{stop();$('station').value=best.id;$('field').value=key;move(Math.ceil((best.ts-base)/3600000))};$('marks').append(b)
  }
  if(notes.length)$('history').textContent='Among the available routine reports in this window, these were the regional extremes. '+notes.join(' ');
 }
 $('replay').hidden=$('log').hidden=false;
 const fallback=focal?hourOf(focal):Math.min(n,Math.ceil((rows[defaultStation][0].ts-base)/3600000));
 move(Number.isInteger(+opts.hour)&&+opts.hour>=0&&+opts.hour<=n?+opts.hour:fallback)
}
function ctx(id){
 const c=$(id),w=c.clientWidth,h=c.clientHeight,r=window.devicePixelRatio||1;c.width=w*r;c.height=h*r;
 const g=c.getContext('2d');g.scale(r,r);return [g,w,h]
}
function map(i,k){
 const models=ReplayPlots.setup();
 const [g,w,h]=ctx('base'),xy=(lo,la)=>[(lo+74.55)/5.4*w,(44.98-la)/3.38*h];
 g.strokeStyle='#6491a2';g.fillStyle='#285064';g.lineWidth=1;
 for(const ring of borders){
  g.beginPath();ring.forEach(([x,y],n)=>g[n?'lineTo':'moveTo'](...xy(x,y)));g.closePath();g.fill();g.stroke()
 }
 const bins=fields[k][2],palette=['#88bcf3','#a7dde9','#beeadc','#f6ecb8','#ffc48e','#ff9385'];
 if(k==='p'||k==='v')palette.reverse();
 $('pins').replaceChildren();if(!models)$('legend').replaceChildren();
 if(!models)palette.forEach((color,j)=>{const s=el('span',j?'≥'+bins[j-1]:'<'+bins[0]);s.style.background=color;$('legend').append(s)});
 for(const [id,[name,x,y]] of Object.entries(sites)){
  const r=windows[id][i],v=r?.[k],geo=index[id]?.meta;
  if(geo){
   const [a,b]=xy(geo.lon,geo.lat);
   g.beginPath();g.moveTo(a,b);g.lineTo(x*w/100,y*h/100);g.strokeStyle='#a6cbd4';g.stroke();
   g.beginPath();g.arc(a,b,2,0,Math.PI*2);g.fillStyle='#fff';g.fill()
  }
  const btn=el('button');btn.className='pin'+(site()===id?' current':'');
  btn.style.left=x+'%';btn.style.top=y+'%';btn.style.background=v==null?'#a1b2bd':palette[bins.filter(t=>v>=t).length];
  btn.title=name+' · '+label(r,k)+(r?' · '+fmt(r.ts):'');
  if(models)ReplayPlots.draw(btn,id,r);
  else btn.append(el('span',id),v==null?'—':String(+v.toFixed(thermal(k)?0:k==='v'?2:1)));
  btn.onclick=()=>{stop();$('station').value=id;move(i)};$('pins').append(btn)
 }
}
function plot(i,k){
 const [g,w,h]=ctx('chart'),pts=rows[site()].filter(r=>r[k]!==null),vs=pts.map(r=>r[k]);
 g.fillStyle='#3a5667';g.font='11px system-ui';
 if(!pts.length){g.fillText('No readings for this variable',12,45);return}
 const lo=Math.min(...vs),hi=Math.max(...vs),X=t=>42+(w-54)*t/(+$('clock').max),Y=v=>hi===lo?h/2:13+(h-42)*(hi-v)/(hi-lo);
 for(const v of new Set([lo,hi])){
  g.fillText(+v.toFixed(thermal(k)?0:2),1,Y(v)+4);g.strokeStyle='#d2e1e7';g.beginPath();g.moveTo(42,Y(v));g.lineTo(w-10,Y(v));g.stroke()
 }
 const stride=24*Math.max(1,Math.ceil((+$('clock').max)/24/Math.floor((w-54)/50)));
 for(let j=0;j<+$('clock').max;j+=stride)g.fillText(iso(base+j*3600000).slice(5),X(j)-10,h-7);
 g.strokeStyle='#137a82';g.fillStyle='#137a82';g.lineWidth=2;let previous;
 for(const r of pts){
  const x=X((r.ts-base)/3600000),y=Y(r[k]);
  if(previous&&r.ts-previous.ts<=80*60000){g.beginPath();g.moveTo(previous.x,previous.y);g.lineTo(x,y);g.stroke()}
  g.fillRect(x-1.5,y-1.5,3,3);previous={x,y,ts:r.ts}
 }
 g.strokeStyle='#db7237';g.beginPath();g.moveTo(X(i),4);g.lineTo(X(i),h-22);g.stroke()
}
function recap(){
 const id=site(),near=EventNarrative.peers(Object.fromEntries(Object.keys(rows).filter(k=>index[k]?.meta).map(k=>[k,index[k].meta])),id);
 const [start,end,anchor]=inMatch?match.map(x=>base+x*60000):[base,base+(+$('clock').max)*3600000,null];
 $('interval').hidden=!match;
 $('interval').textContent=inMatch?'Summarize full replay':'Summarize matched interval';
 $('recapTitle').textContent=id+' · '+(inMatch?'Matched interval':'Full replay')+' weather summary';
 const summary=EventNarrative.summarize({id,series:rows,near,start,end,anchor,context:inMatch});
 EventNarrative.render($('recapBody'),summary,m=>{
  stop();$('field').value=m.key;move(Math.ceil((m.ts-base)/3600000));
  $('map').scrollIntoView({block:'center'})
 })
}
$('interval').onclick=()=>{inMatch=!inMatch;recap()};
$('recap').ontoggle=()=>{if($('recap').open)stop()};
function draw(){
 const i=+$('clock').value,k=layer(),id=site(),r=windows[id][i];
 window.NwsReader?.tick(frame(i));
 $('stamp').textContent=fmt(frame(i))+' ET';
 const thermal=['Heat','Cold'].includes(current.category);
 $('analogs').href='../#/'+id+'/1900-'+new Date().getFullYear()+'/analogs?'+new URLSearchParams({stretch:1,date:iso(frame(i)),hour:new Date(frame(i)).getUTCHours(),like:thermal?'thermal':current.category==='Wind'?'wind':'storm',clock:thermal?1:0});
 const mark=current.marks.findIndex(a=>hourOf(a)===i&&a[1]===id);
 $('chapter').hidden=mark<0;
 if(mark>=0)$('chapter').textContent=current.marks[mark][3];
 Array.from($('marks').children).forEach((b,j)=>b.classList.toggle('active',mark===j));
 map(i,k);plot(i,k);$('trendTitle').textContent=id+' · '+fields[k][0]+' ('+fields[k][1]+')';
 $('time').textContent=r?'Observed '+fmt(r.ts)+' ET':'No report within the preceding hour';
 $('stats').replaceChildren();
 for(const field of ['t','td','p','w','g','v']){
  const box=el('div');box.append(el('small',fields[field][0]),el('b',label(r,field)));$('stats').append(box)
 }
 const weather=r?.wx?r.wx.split(/\s+/).map(s=>(s[0]==='+'?'heavy ':s[0]==='-'?'light ':'')+(codeNames[s.replace(/^[-+]/,'')]||s)).join(', '):'';
 $('obs').textContent=!r?'No report':(r.wx?r.wx+' · '+weather:'No weather code')+(r.dir!=null?' · Wind '+(r.w===0?'calm':r.dir+'°'):'');
 if(lastSite!==id){
  lastSite=id;recap();
  const vals=k=>rows[id].map(r=>r[k]).filter(v=>v!==null),T=vals('t'),P=vals('p'),G=vals('g');
  $('storyline').textContent=rows[id].length?[rows[id].length+' reports',T.length?degree(Math.min(...T))+' to '+degree(Math.max(...T))+'°F':'',P.length?'Min '+Math.min(...P)+' hPa':'',G.length?'Top gust '+Math.max(...G)+' kt':''].filter(Boolean).join(' · '):'No observations in this interval.';
  const table=el('table'),head=el('tr');for(const x of columns)head.append(el('th',x));table.append(head);
  for(const row of rows[id]){const tr=el('tr');for(const x of record(row))tr.append(el('td',val(x)));table.append(tr)}
  $('table').replaceChildren(table)
 }
}
const columns=['Local ET','Temp °F','Dew °F','SLP hPa','Wind kt','Gust kt','From °','Vis mi','Weather'];
const record=r=>[new Date(r.ts).toISOString().slice(0,16).replace('T',' '),degree(r.t),degree(r.td),r.p,r.w,r.g,r.dir,r.v,r.wx];
$('back').onclick=()=>{stop();move(+$('clock').value-1)};
$('next').onclick=()=>{stop();move(+$('clock').value+1)};
$('play').onclick=play;$('speed').onchange=()=>{if(timer){stop();play()}};
$('plotStyle').value=query.style==='numbers'?'numbers':'models';
for(const id of ['plotStyle','field','station','clock'])$(id).oninput=()=>{if(id==='field')$('plotStyle').value='numbers';stop();move(+$('clock').value)};
$('chart').onclick=e=>{stop();move(Math.round((e.offsetX-42)/($('chart').clientWidth-54)*(+$('clock').max)))};
$('picker').onchange=()=>{
 stop();const id=$('picker').value;
 if(id==='custom'){$('picker').value=current.id;$('dates').hidden=false;$('from').focus();return}
 if(id==='superstorm'){location.href='../storm1993/';return}
 load(events.find(e=>e.id===id))
};
$('custom').onclick=()=>{stop();$('dates').hidden=false;$('from').focus()};
$('dates').onsubmit=e=>{
 e.preventDefault();const a=$('from').value,b=$('to').value;
 if(!valid(a,b)){$('to').setCustomValidity('Choose 1–14 days in chronological order.');$('to').reportValidity();return}
 load(custom(a,b))
};
$('dates').oninput=()=>$('to').setCustomValidity('');
$('retry').onclick=()=>load(current,{match:match?.join(','),station:site(),field:layer(),hour:$('clock').value});
$('copy').onclick=async()=>{stop();save();try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Copied'}catch{prompt('Copy replay link',location.href)}};
$('csv').onclick=()=>{
 const lines=[columns.join(','),...rows[site()].map(r=>record(r).map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(','))];
 const a=el('a');a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}));a.download=site()+'-'+current.from+'-reports.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
window.addEventListener('resize',()=>{if(!$('replay').hidden)draw()});
async function init(){
 const [catalog,shapes,inventory]=await Promise.all([json('events.json'),json('borders.json'),json('../data/index.json')]);
 events=catalog.filter(e=>e.id!=='storm93');borders=shapes;index=inventory.stations;
 for(const [k,[name,unit]] of Object.entries(fields))$('field').add(new Option(name+' · '+unit,k));
 for(const [k,[name]] of Object.entries(sites))$('station').add(new Option(k+' · '+name,k));
 for(const e of events){
  $('picker').add(new Option(e.name+' · '+e.from.slice(0,7),e.id));
  if(e.id==='bob')$('picker').add(new Option('Superstorm of March 1993 ↗','superstorm'))
 }
 $('picker').add(new Option('Custom dates…','custom'));
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
 for(const id of ['from','to']){$(id).min='1991-01-01';$(id).max=today}
 const e=query.event==='custom'&&valid(query.from,query.to)?custom(query.from,query.to):events.find(ev=>ev.id===query.event)||events[0];
 await load(e,query)
}
init().catch(e=>{$('status').textContent='Could not open the storm archive. Reload to retry.';console.error(e)})
