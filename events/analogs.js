'use strict';
const $=id=>document.getElementById(id),val=id=>$(id).value;
const {fields,profiles,codes}=AnalogCore,params=new URLSearchParams(location.search);
const epoch=Date.UTC(1991,0,1),H=36e5,iso=i=>new Date(epoch+i*H).toISOString().slice(0,10);
const stamp=i=>new Date(epoch+i*H).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',timeZone:'UTC'});
const node=(type,text)=>Object.assign(document.createElement(type),{textContent:text});
let events,manifest,worker,q,data,match,busy=false;
const selected=()=>Array.from($('checks').querySelectorAll('input:checked'),c=>c.value);
function profile(k,keys=profiles[k]){
 $('profile').value=k;
 if(keys)for(const c of $('checks').querySelectorAll('input'))c.checked=keys.includes(c.value)
}
function choose(id){
 $('event').value=id;
 const e=events.find(e=>e.id===id);
 if(!e)return;
 const [date,hour]=e.marks[e.focus][0].split(' ');
 $('date').value=date;$('hour').value=+hour;
 const thermal=['Cold','Heat'].includes(e.category);
 profile(thermal?'thermal':e.category==='Wind'?'wind':e.category==='Flooding'?'wet':'storm');
 $('clock').checked=thermal
}
function link(){
 const s=new URLSearchParams({event:val('event'),station:q.station,date:val('date'),hour:val('hour'),radius:q.radius,season:q.season,clock:+q.clock,keys:q.keys.join(','),metric:val('metric'),at:match.at});
 history.replaceState(null,'','?'+s);$('copy').textContent='Copy comparison link'
}
function clear(){
 if(busy){worker.terminate();worker=null;busy=false}
 $('status').textContent='Choose Find similar to compare these settings.';
 $('go').disabled=false;$('progress').hidden=$('copy').hidden=$('results').hidden=true;
 data=null
}
function error(message){clear();$('status').textContent=message}
function run(initial=false){
 clear();
 if(!$('query').reportValidity())return;
 q={station:val('station'),keys:selected(),radius:+val('radius'),center:(Date.parse(val('date'))-epoch)/H + +val('hour'),last:manifest.eventLast,to:manifest.eventThrough,season:+val('season'),clock:$('clock').checked,partial:true};
 if(!q.keys.length)return error('Choose at least one measurement.');
 $('go').disabled=busy=true;$('progress').hidden=false;$('progress').removeAttribute('value');
 $('status').textContent='Reading '+q.station+' observations…';
 if(!worker)worker=new Worker('analog-worker.js?v=2');
 worker.onerror=()=>error('Search interrupted. Retry the search.');
 worker.onmessage=({data:r})=>{
  if(r.error)return error(r.error);
  if(r.total){
   $('progress').value=r.done/r.total;
   $('status').textContent=r.done===r.total?'Comparing hourly patterns…':'Reading '+r.done+' of '+r.total+' archive blocks…';
   return
  }
  busy=$('go').disabled=false;$('progress').hidden=true;data=r.result;
  const skipped=data.skipped||[];q.keys=q.keys.filter(k=>!skipped.includes(k));
  if(!data.matches.length)return error('No other windows met the coverage rules. Try fewer measurements or a wider calendar range.');
  $('status').textContent=q.station+' · '+(2*q.radius+1)+' hours · '+data.count.toLocaleString()+' eligible windows. Lower distance is closer.'+(skipped.length?' Left out for too few reports: '+skipped.map(k=>fields[k][0].toLowerCase()).join(', ')+'.':'');
  $('results').hidden=$('copy').hidden=false;
  $('metric').replaceChildren();
  for(const k of q.keys)$('metric').add(new Option(fields[k][0],k));
  const metric=initial&&params.get('metric');
  $('metric').value=q.keys.includes(metric)?metric:q.keys.includes('SLP')?'SLP':q.keys[0];
  $('list').replaceChildren(node('small','Rank · center time · distance'));
  data.matches.forEach((m,i)=>{
   const b=node('button',(i+1)+'. '+stamp(m.at));b.append(node('b',m.score.toFixed(3)));
   b.onclick=()=>pick(i);$('list').append(b)
  });
  const index=initial?data.matches.findIndex(m=>m.at===Number(params.get('at'))):0;
  pick(Math.max(0,index))
 };
 worker.postMessage(q)
}
function replay(at,label){
 const a=node('a',label),from=iso(at-q.radius),to=iso(at+q.radius),hour=at-(Date.parse(from)-epoch)/H;
 const regional='KPSM KCON KDAW KMHT K1P1 KLEB KBTV KALB KSFM KPWM KBVY KBOS KORH'.split(' ').includes(q.station);
 const field=({wind:'g',SLP:'p',T:'t',Td:'td',D:'w',V:'v',wx:'v'})[val('metric')];
 if(regional)a.href='../stories/?'+new URLSearchParams({event:'custom',station:q.station,from,to,hour,field});
 else{
  const [y,m,d]=iso(at).split('-');a.href='../#/'+q.station+'/'+y+'-'+y+'/h/'+y+'/'+(+m)+'/'+(+d);
  a.textContent=label.replace('Replay','Open day')
 }
 return a
}
function pick(i){
 match=data.matches[i];
 const buttons=$('list').querySelectorAll('button');
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
 const list=$('list');list.scrollLeft=buttons[i].offsetLeft-buttons[0].offsetLeft;
 $('matchTitle').textContent='Match '+(i+1)+' of '+data.matches.length+' · Distance '+match.score.toFixed(3)+' · '+(100*match.coverage).toFixed(1)+'% of reference readings paired';
 const named=events.find(e=>iso(match.at)>=e.from&&iso(match.at)<=e.to);
 $('heading').textContent=stamp(match.at);
 if(named){
  const library=node('a','In the library · '+named.name+' ↗');
  library.href='library.html?find='+encodeURIComponent(named.name);
  $('heading').append(node('br',''),node('small',''));
  $('heading').lastChild.append(library)
 }
 const sorted=q.keys.slice().sort((a,b)=>match.fields[a].loss-match.fields[b].loss);
 $('insight').textContent=sorted.length>1?'Closest on the scoring scale · '+fields[sorted[0]][0]+'. Largest difference · '+fields[sorted.at(-1)][0]+'.':'Ranked by '+fields[sorted[0]][0].toLowerCase()+' alone.';
 $('comparison').replaceChildren();
 for(const k of q.keys){
  const row=node('tr',''),cell=node('td',''),button=node('button',fields[k][0]);
  button.onclick=()=>{$('metric').value=k;update()};button.dataset.key=k;cell.append(button);
  const {mae,pairs}=match.fields[k];
  row.append(cell,node('td',k==='wx'?(100*mae).toFixed(1)+'%':(+mae.toFixed(fields[k][1]==='°F'?0:2))+' '+fields[k][1]),node('td',pairs+' / '+(2*q.radius+1)));
  $('comparison').append(row)
 }
 $('cursor').min=-q.radius;$('cursor').max=q.radius;$('cursor').value=0;
 update()
}
function update(){
 const k=val('metric');
 $('hint').textContent=k==='wx'?'Top row in teal · reference. Bottom row in orange · match. Gray indicates missing reports.':'Move the slider to compare hours. Solid teal shows the reference and dashed orange shows the match. Gaps indicate missing observations or a direction crossing north.';
 $('comparison').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===k));
 $('actions').replaceChildren(replay(q.center,'Replay reference ↗'),replay(match.at,'Replay match ↗'));
 const describe=series=>{
  const v=series[k].filter(x=>x!=null);
  if(k==='wx')return v.filter(x=>x!==0).length+' hours with a listed code';
  if(k==='D')return v.length+' non-calm direction readings';
  return (+Math.min(...v).toFixed(fields[k][1]==='°F'?0:2))+' to '+(+Math.max(...v).toFixed(fields[k][1]==='°F'?0:2))+' '+fields[k][1]
 };
 $('details').textContent='Reference · '+describe(data.reference)+'  /  Match · '+describe(match.series);
 draw();link()
}
function draw(){
 if(!data||$('results').hidden)return;
 const k=val('metric'),c=$('plot'),w=c.clientWidth,h=c.clientHeight,z=Math.min(2,devicePixelRatio||1);
 c.width=w*z;c.height=h*z;
 const g=c.getContext('2d');g.scale(z,z);
 const R=q.radius,j=+$('cursor').value,a=data.reference[k],b=match.series[k];
 const colors=['#097b77','#ba5819'];
 $('offset').textContent=!j?'Center hour':Math.abs(j)+' h '+(j<0?'before':'after')+' center';
 for(const [id,center,series,name] of [['ref',q.center,a,'Reference'],['other',match.at,b,'Match']]){
  const v=series[R+j],text=v===null?'Missing':k==='wx'?codes(v):(+v.toFixed(fields[k][1]==='°F'?0:2))+' '+fields[k][1];
  $(id).replaceChildren(node('b',name),node('div',stamp(center+j)),node('b',text))
 }
 const left=k==='wx'?94:48,right=w-10,x=i=>left+i/(2*R)*(right-left);
 const all=[...a,...b].filter(v=>v!=null);
 let lo=k==='D'?0:Math.min(...all),hi=k==='D'?360:Math.max(...all);
 if(lo===hi){lo--;hi++}
 const y=v=>12+(hi-v)/(hi-lo)*(h-37);
 g.font='11px system-ui';g.textAlign='right';g.fillStyle='#466572';
 if(k==='wx'){
  const names=['Rain / drizzle','Snow','Fog','Thunder','Freezing rain','Blowing snow','Ice pellets'];
  const step=(h-24)/7;
  names.forEach((s,t)=>{
   g.fillStyle='#466572';g.fillText(s,left-5,(t+.5)*step+5);
   [a,b].forEach((seq,m)=>seq.forEach((v,i)=>{
    g.fillStyle=v===null?'#d3dbe0':colors[m];
    if(v==null||codes(v).split(', ').includes(['rain','snow','fog','thunder','freezing rain','blowing snow','ice pellets'][t]))g.fillRect(x(i)-1,t*step+m*step*.41+3,Math.max(1,(right-left)/(2*R)*.8),step*.36)
   }))
  })
 }else{
  for(let t=0;t<=4;t++){
   const v=lo+(hi-lo)*t/4;
   g.fillText(String(+v.toFixed(fields[k][1]==='°F'?0:hi-lo<5?2:1)),left-4,y(v)+4);
   g.fillStyle='#dbe6e9';g.fillRect(left,y(v),right-left,1);g.fillStyle='#466572'
  }
  ;[a,b].forEach((seq,m)=>{
   g.strokeStyle=g.fillStyle=colors[m];g.lineWidth=2;g.setLineDash(m?[5,3]:[]);
   g.beginPath();seq.forEach((v,i)=>{
    if(v==null)return;
    if(seq[i-1]==null||k==='D'&&Math.abs(v-seq[i-1])>180)g.moveTo(x(i),y(v));else g.lineTo(x(i),y(v));
    g.fillRect(x(i)-1,y(v)-1,2,2)
   });g.stroke();g.setLineDash([]);
   const v=seq[R+j];if(v!=null){g.beginPath();g.arc(x(R+j),y(v),4,0,2*Math.PI);g.fill()}
  })
 }
 g.fillStyle='#153b49';g.fillRect(x(R+j),3,1,h-24);
 for(const t of [-R,0,R]){g.textAlign=t<0?'left':t?'right':'center';g.fillText((t>0?'+':'')+t+'h',x(t+R),h-5)}
 c.onpointerdown=e=>{$('cursor').value=Math.round(2*R*(e.offsetX-left)/(right-left)-R);draw()}
}
async function init(){
 [events,manifest]=await Promise.all(['../stories/events.json','../data/hourly.json'].map(async u=>(await fetch(u)).json()));
 for(const [id,s] of Object.entries(manifest.stations))s.name=globalThis.CityNames?.[id]||s.name;
 for(const e of events)$('event').add(new Option(e.from.slice(0,4)+' · '+e.name,e.id));
 for(const id of Object.keys(manifest.stations).sort())$('station').add(new Option(id+' · '+manifest.stations[id].name,id));
 for(let i=0;i<24;i++)$('hour').add(new Option((i%12||12)+(i<12?' AM':' PM'),i));
 for(const [k,[name]] of Object.entries(fields)){
  const l=node('label',''),c=node('input','');c.type='checkbox';c.value=k;l.append(c,name);$('checks').append(l)
 }
 $('station').value='KPSM';$('date').max=manifest.eventThrough;
 choose('march01');
 if(events.some(e=>e.id===params.get('event')))choose(params.get('event'));
 if(params.get('event')==='custom'||params.has('date')&&!params.has('event'))$('event').value='custom';
 for(const key of ['station','hour','radius','season'])if([...$(key).options].some(o=>o.value===params.get(key)))$(key).value=params.get(key);
 if(params.has('date'))$('date').value=params.get('date');
 if(params.has('clock'))$('clock').checked=params.get('clock')==='1';
 const keys=params.get('keys')?.split(',');
 if(keys?.length)profile(Object.keys(profiles).find(k=>profiles[k].join()===keys.join())||'custom',keys);
 else if(Object.hasOwn(profiles,params.get('profile')))profile(params.get('profile'));
 $('query').oninput=e=>{if(e.target.id==='date')clear()};
 $('query').onchange=e=>{
  clear();
  if(e.target.id==='event')choose(val('event'));
  if(['date','hour'].includes(e.target.id))$('event').value='custom';
  if(e.target.id==='profile')profile(val('profile'));
  if(e.target.closest('#checks'))$('profile').value='custom'
 };
 $('query').onsubmit=e=>{e.preventDefault();run()};
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Link copied'}catch{prompt('Copy comparison link',location.href)}};
 $('metric').onchange=update;$('cursor').oninput=draw;window.addEventListener('resize',draw);
 run(true)
}
init().catch(()=>error('Could not open the archive. Reload to retry.'));
