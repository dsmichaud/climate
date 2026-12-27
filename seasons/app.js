'use strict';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const metrics=[['60','First 60°F'],['70','First 70°F'],['80','First 80°F'],['90','First 90°F'],['spring','Last spring freeze'],['fall','First fall freeze'],['span','Freeze-free days'],['lastSnow','Last spring snow'],['firstSnow','First fall snow']];
let key=metrics.some(([k])=>k===params.get('metric'))?params.get('metric'):'70',stations,data,years,serial=0;
const month='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const name=k=>metrics.find(([id])=>id===k)[1];
const ordinal=d=>d.slice(5)==='02-29'?58.5:(Date.parse('2001'+d.slice(4))-Date.UTC(2001,0,1))/864e5;
const md=d=>month[+d.slice(5,7)-1]+' '+Number(d.slice(8));
function fmt(k,v){
 if(v===null)return '—';
 if(k==='span')return v+' days';
 if(typeof v==='string')return md(v);
 return md(new Date(Date.UTC(2001,0,1+Math.round(v))).toISOString().slice(0,10))
}
function status(k,[v,s,n]){
 if(s==='gap')return n+' missing day'+(n===1?'':'s');
 return {ok:'Confirmed',ongoing:'So far',future:'Window ahead',pending:'Not yet',missing:'No data',none:k==='span'?'No freeze pair':'None'}[s]
}
const value=(k,v)=>k==='span'?v:ordinal(v);
function stats(k){
 const last=$('base').value==='normal'?2020:+data.asof.slice(0,4)-1;
 const points=years.map(y=>({y,r:data.years[y][k]})).filter(p=>p.r[1]==='ok').map(p=>({y:p.y,v:value(k,p.r[0])}));
 const sorted=points.filter(p=>p.y<=last).sort((a,b)=>a.v-b.v),n=sorted.length;
 const mid=n<5?null:Math.round((sorted[(n-1)>>1].v+sorted[n>>1].v)/2);
 const row=data.years[$('year').value][k],v=row[1]==='ok'?value(k,row[0]):null;
 const pct=mid===null||v===null?null:Math.round(100*sorted.reduce((s,p)=>s+(p.v<v?1:p.v===v ? 0.5 : 0),0)/n);
 return {last,points,sorted,n,mid,row,v,pct}
}
function difference(k,d){
 if(d===0)return 'At median';
 return Math.abs(d)+' day'+(Math.abs(d)===1?'':'s')+' '+(k==='span'?(d<0?'shorter':'longer'):(d<0?'earlier':'later'))
}
function graph({points,mid}){
 const chart=$('chart');chart.style.display='block';
 const w=Math.max(215,chart.clientWidth),year=+$('year').value;
 if(!points.length){chart.replaceChildren();chart.style.display='none';return}
 chart.style.display='block';
 const lo=Math.min(...points.map(p=>p.v)),hi=Math.max(...points.map(p=>p.v));
 const X=y=>6+(w-71)*(y-years[0])/(years.at(-1)-years[0]),Y=v=>hi===lo?55:97-(v-lo)*81/(hi-lo);
 const label=(x,y,t,clr='#c5dfdc',anchor='start')=>'<text x="'+x+'" y="'+y+'" fill="'+clr+'" text-anchor="'+anchor+'" font-size="11">'+t+'</text>';
 let svg='';
 for(const v of new Set([lo,hi])){
  svg+='<path d="M5 '+Y(v)+'H'+(w-59)+'" stroke="#39616a"/>'+label(w-54,Y(v)+4,fmt(key,v))
 }
 if(mid!==null)svg+='<path d="M5 '+Y(mid)+'H'+(w-59)+'" stroke="#a5ceca" stroke-dasharray="4 4"/>';
 for(const y of [years[0],2000,2010,2020,years.at(-1)])if(y===years.at(-1)||X(years.at(-1))-X(y)>33)svg+=label(X(y),124,y,'#c5dfdc',y===years[0]?'start':'middle');
 for(const {y,v} of points){
  const selected=+y===year;
  svg+='<circle cx="'+X(y)+'" cy="'+Y(v)+'" r="'+(selected?5.5:3.1)+'" fill="'+(selected?'#ffda8d':'#78cabb')+'"><title>'+y+' · '+fmt(key,data.years[y][key][0])+'</title></circle>'
 }
 chart.innerHTML=svg;chart.setAttribute('aria-label',name(key)+' by year. Exact values are in the year-by-year table.')
}
function render(){
 const id=$('station').value,year=$('year').value,st=stations[id];
 $('status').textContent='';$('content').hidden=false;
 const url=new URL(location.href);url.search=new URLSearchParams({station:id,year,metric:key,base:$('base').value});url.hash='';
 history.replaceState(null,'',url);$('copy').textContent='Copy link';
 $('events').href='../events/?station='+id;$('raw').href='../data/'+id+'/seasons.json';
 $('stationName').textContent=id+'  ·  '+st.name+'  /  '+year;
 $('chosen').textContent=year;$('rows').replaceChildren();
 for(const [k,title] of metrics){
  const {row,mid,v,pct,n}=stats(k),[date,s,,x]=row;
  const button=document.createElement('button');button.setAttribute('aria-pressed',k===key);
  const note=s!=='ok'?status(k,row):x!=null?x+(k.endsWith('Snow')?' in':'°F'):'Between freezes';
  const change=mid!==null&&v!==null?difference(k,v-mid):n+' confirmed';
  button.innerHTML='<span>'+title+'</span><span><strong>'+fmt(k,date)+'</strong><small class="'+(s==='gap'?'flag':'')+'">'+note+'</small></span><span>'+fmt(k,mid)+'<small>'+change+'</small></span><span class="pct">'+(pct===null?'':'P'+pct+'<span class="track"><i style="left:'+pct+'%"></i></span>')+'</span>';
  button.onclick=()=>{key=k;render();$('hero').scrollIntoView({block:'start'});$('rows').querySelector('[aria-pressed=true]').focus({preventScroll:true})};
  $('rows').append(button)
 }
 const info=stats(key),{row,mid,v,n,sorted,last,pct}=info;
 $('headline').innerHTML=name(key)+' · <strong>'+(row[0]===null?status(key,row):fmt(key,row[0]))+'</strong>';
 const base='1991–'+last;
 $('insight').textContent=(v===null&&row[0]!==null?status(key,row)+' · ':'')+(mid===null?'Too few confirmed years for a comparison.':(v===null?'':difference(key,v-mid)+' · P'+pct+' · ')+base+' median '+fmt(key,mid));
 $('caption').textContent=n+' confirmed years in '+base+(info.points.length?' · Dots show confirmed years.':'')+(mid!==null?' Dashed line = median.':'');
 graph(info);
 $('title').textContent=name(key)+' by year';
 const edge=p=>fmt(key,data.years[p.y][key][0])+' ('+p.y+')';
 $('extremes').textContent=n?base+' · '+(key==='span'?'Shortest ':'Earliest ')+edge(sorted[0])+' · '+(key==='span'?'Longest ':'Latest ')+edge(sorted.at(-1)):'No confirmed occurrences in this period.';
 $('past').replaceChildren();
 for(const y of years.slice().reverse()){
  const r=data.years[y][key],tr=document.createElement('tr');
  if(String(y)===year)tr.style.background='#e7f4f0';
  const delta=r[1]==='ok'&&mid!==null?difference(key,value(key,r[0])-mid):'—';
  tr.innerHTML='<td><button>'+y+'</button></td><td>'+fmt(key,r[0])+'</td><td>'+delta+'</td><td>'+status(key,r)+(key.endsWith('Snow')?' · '+data.snow[y]:'')+'</td>';
  tr.querySelector('button').onclick=()=>{$('year').value=y;render();$('hero').scrollIntoView()};$('past').append(tr)
 }
 $('coverage').textContent='Archive cutoff '+data.asof+' · Latest IEM high '+(data.high||'unavailable')+' and low '+(data.low||'unavailable')+'. '+year+' snow source · '+(['missing','future'].includes(data.years[year].firstSnow[1])&&data.years[year].lastSnow[1]==='missing'?'No reports':data.snow[year])+(year===data.asof.slice(0,4)?' · Latest snow report '+(data.snowfall||'unavailable'):'')+'.';
}
async function get(path){
 const r=await fetch('../data/'+path,{cache:'no-cache'});if(!r.ok)throw Error(r.status);return r.json()
}
async function load(year){
 const token=++serial;
 $('status').textContent='Reading annual records…';$('content').hidden=true;$('year').disabled=$('base').disabled=true;
 try{
  const d=await get($('station').value+'/seasons.json');if(token!==serial)return;
  data=d;years=Object.keys(d.years).map(Number);
  $('year').replaceChildren(...years.slice().reverse().map(y=>new Option(y,y)));
  if(years.includes(+year))$('year').value=year;
  $('year').disabled=$('base').disabled=false;render()
 }catch(e){if(token===serial)$('status').textContent='Unable to read this station. Try another airport or reload.';console.error(e)}
}
$('csv').onclick=()=>{
 const rows=[['Station','Year','Milestone','Date or days','Status','Missing days in search','Reading','Unit','Source']];
 for(const y of years)for(const [k,title] of metrics){
  const r=data.years[y][k];rows.push([$('station').value,y,title,r[0]??'',status(k,r),r[2],r[3]??'',k==='span'?'days':k.endsWith('Snow')?'in':'F',k.endsWith('Snow')?data.snow[y]:'IEM'])
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=$('station').value+'-milestones.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Copied'}catch{prompt('Copy this link',location.href)}};
$('station').onchange=()=>load($('year').value);$('year').onchange=$('base').onchange=render;
window.addEventListener('resize',()=>{if(data&&!$('content').hidden)graph(stats(key))});
get('hourly.json').then(m=>{
 for(const [id,s] of Object.entries(m.stations))s.name=globalThis.CityNames?.[id]||s.name;
 stations=m.stations;
 for(const id of Object.keys(stations).sort())$('station').add(new Option(id+' · '+stations[id].name,id));
 const id=params.get('station');$('station').value=Object.hasOwn(stations,id)?id:'KPSM';
 if(params.get('base')==='all')$('base').value='all';
 return load(params.get('year'))
}).catch(()=>{$('status').textContent='Airport list unavailable. Reload to retry.'});
