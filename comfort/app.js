'use strict';
(()=>{
const $=id=>document.getElementById(id),months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const params=Object.fromEntries(new URLSearchParams(location.search));
const monthDays=[31,29,31,30,31,30,31,31,30,31,30,31];
const stamp=d=>new Date(epoch+d*dayMs).toISOString().slice(0,10),num=n=>n.toLocaleString('en-US');
const percent=(a,b,d=1)=>b?(100*a/b).toFixed(d)+'%':'—';
const hour=h=>(h%12||12)+(h<12?' AM':' PM');
const cache=new Map();
let manifest,defaults,q,stats,ids,sequence=0,m=+params.month-1,day=+params.date;
if(!Number.isInteger(m)||m<0||m>11)m=3;
if(!Number.isInteger(day)||day<1||day>monthDays[m])day=1;
const version='events-v2';
function hours(){
 const n=+$('h1').value-Number($('h0').value)+1;
 $('hours').textContent=n>0?n+' local clock hours per day, including both endpoints.':'Choose an end hour at or after the first hour.';
 if(n>0&&+$('required').value>n)$('required').value=n
}
function populate(p){
 for(const [key,v] of Object.entries(defaults)){
  const el=$(key);el.value=p[key]??v;
  if(!el.validity.valid||(!el.value&&v!==''&&key!=='b'))el.value=v
 }
 hours()
}
async function read(id,file,n){
 const path='../data/'+id+'/'+version+'/'+file+'.gzdata';
 if(!cache.has(path)){
  if(cache.size>99)cache.delete(cache.keys().next().value);
  cache.set(path,fetch(path).then(async r=>{
   if(!r.ok)throw Error(path);
   return unpack(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),n)
  }).catch(e=>{cache.delete(path);throw e}))
 }
 return cache.get(path)
}
async function build(auto=false){
 const token=++sequence;
 const x=Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,typeof v==='number'?+$(k).value:$(k).value]));
 x.wind=x.wind===''?null:+x.wind;x.dry=x.rain==='dry';x.feels=x.measure==='feels';
 $('results').hidden=true;$('go').disabled=false;
 if(x.a===x.b||x.h0>x.h1||x.low>x.high||x.required>x.h1-x.h0+1||x.y0>x.y1){
  $('status').textContent='Check that destinations differ, ranges are in order and the required hours fit the window.';return
 }
 $('go').disabled=true;
 const places=[x.a,x.b].filter(Boolean),last=manifest.eventLast,jobs=[];
 const keys=['T'];if(x.feels)keys.push('WC','HI');if(x.feels||x.wind!==null)keys.push('W');if(x.dry)keys.push('P');
 const sets=places.map(id=>{
  const obj={};
  for(const key of keys){
   const arr=obj[key]=new Int32Array(offset(last+1)*24).fill(missing);
   for(const [file,begin,n] of parts({last,from:x.y0+'-01-01',to:x.y1+'-12-31',rules:[]},key)){
    jobs.push(async()=>arr.set(await read(id,file,n),begin))
   }
  }
  return obj
 });
 let count=0;const total=jobs.length;
 $('status').textContent='Loading hourly records…';
 try{
  await Promise.all(Array.from({length:6},async()=>{
   while(sequence===token&&jobs.length){
    await jobs.shift()();
    if(sequence===token)$('status').textContent='Reading hourly records · '+(++count)+' / '+total
   }
  }));
  if(sequence!==token)return;
  const end=Math.min(offset(x.y1+1),1+(Date.parse(manifest.eventThrough)-epoch)/dayMs);
  q=x;ids=places;stats=comfortStats(sets,q,offset(q.y0),end);
  $('cards').replaceChildren();
  stats.forEach(({all:b},i)=>{
   const c=document.createElement('div');c.className='card';
   c.innerHTML='<h2></h2><small>'+q.y0+'–'+(q.y1===last?manifest.eventThrough+' preliminary':q.y1)+' · '+hour(q.h0)+'–'+hour(q.h1)+'</small>'+
    '<div class="numbers">'+[[b.h,b.n,'Hours'],[b.d,b.days,'Good days'],[b.t,b.trips,q.run+'-day starts']].map(([a,n,t])=>'<div><strong>'+percent(a,n)+'</strong><small>'+t+'</small></div>').join('')+'</div>'+
    '<small>'+num(b.n)+' of '+num(b.possible)+' hours usable · '+num(b.possible-b.n)+' missing · '+b.years+' years represented</small>';
   c.querySelector('h2').textContent=ids[i]+' · '+manifest.stations[ids[i]].name;$('cards').append(c)
  });
  $('metric').options[0].textContent=q.run+' good days in a row';
  $('status').textContent=stats[0].all.n?(places.length===2?'Comparison uses only common dates and local hours.':''):'No usable hours. Widen the years or change stations.';
  $('results').hidden=false;$('go').disabled=false;render();
  if(!auto)$('cards').scrollIntoView()
 }catch(e){
  if(sequence===token){sequence++;$('status').textContent='Unable to load one or more records. Select Build calendar to retry.';$('go').disabled=false;console.error(e)}
 }
}
function metric(b){
 return $('metric').value==='trip'?[b.t,b.trips]:$('metric').value==='hour'?[b.h,b.n]:[b.d,b.days]
}
function save(){
 const opts=Object.fromEntries(Object.keys(defaults).map(k=>[k,q[k]??'']));
 const url=new URL(location.href);
 url.search=new URLSearchParams({...opts,metric:$('metric').value,month:m+1,date:day});
 history.replaceState(null,'',url);$('share').textContent='Copy link'
}
function render(){
 $('legend').innerHTML='■ '+ids[0]+(ids[1]?' above &nbsp; <b>■ '+ids[1]+' below</b>':'')+' · Darker shades mean higher historical percentages.';
 $('months').replaceChildren();
 for(let j=0;j<12;j++){
  const b=document.createElement('button'),arr=stats.map(s=>metric(s.months[j]));
  b.innerHTML=months[j]+'<span class="bars">'+arr.map(([a,n])=>'<i style="height:'+(n?100*a/n:0)+'%"></i>').join('')+'</span>'+arr.map(([a,n])=>percent(a,n,0)).join('<br>');
  b.setAttribute('aria-pressed',m===j);b.onclick=()=>{m=j;day=Math.min(day,monthDays[m]);render()};$('months').append(b)
 }
 $('monthly').innerHTML='<h2>'+months[m]+' · '+$('metric').selectedOptions[0].textContent+'</h2><small>'+stats.map((s,i)=>ids[i]+' '+percent(...metric(s.months[m]))).join(' &nbsp; · &nbsp; ')+'</small>';
 $('calendar').replaceChildren();
 for(let d=1;d<=monthDays[m];d++){
  const b=document.createElement('button');b.textContent=d;b.setAttribute('aria-pressed',day===d);
  const label=[months[m]+' '+d];
  stats.forEach((s,i)=>{
   const c=s.cells[m*32+d],[a,n]=metric(c),span=document.createElement('span');
   const v=a/n;span.textContent=percent(a,n,0);span.style.background=n?'color-mix(in srgb,'+(i?'#315885':'#076c5c')+' '+(8+92*v)+'%,white)':'#e8eeed';
   if(v>.55)span.style.color='white';span.title=ids[i]+' · '+a+' / '+n+' · '+c.years+' years with data';label.push(span.title);b.append(span)
  });
  b.setAttribute('aria-label',label.join(' · '));
  b.onclick=()=>{day=d;for(const el of $('calendar').children)el.setAttribute('aria-pressed',el===b);detail()};$('calendar').append(b)
 }
 $('key').textContent='Calendar dates 1–'+monthDays[m]+'. A dash means no qualifying sample. Choose a date for exact counts.';
 detail()
}
function detail(){
 save();
 $('detail').innerHTML='<h2>'+months[m]+' '+day+' · historical odds</h2>';
 stats.forEach((s,i)=>{
  const c=s.cells[m*32+day],lines=s.records.filter(r=>r.j===m*32+day);
  const text=(a,n)=>percent(a,n)+' ('+a+'/'+n+')';
  const box=document.createElement('div');
  box.innerHTML='<b>'+ids[i]+' · '+c.years+' years with observations</b><p>Comfortable hours '+text(c.h,c.n)+'<br>Good days '+text(c.d,c.days)+'<br>'+q.run+'-day stretches '+text(c.t,c.trips)+'</p>'+
  '<small>'+num(c.possible-c.n)+' missing hours · '+c.days+' complete days · '+c.trips+' complete starts</small>'+
  '<details><summary>Individual years and daily reports</summary>'+lines.slice().reverse().map(r=>{
   const [y,mo,d]=stamp(r.day).split('-');
   return '<p><a href="../#/'+ids[i]+'/'+y+'-'+y+'/h/'+y+'/'+Number(mo)+'/'+Number(d)+'">'+y+' ↗</a> · '+r.count+' of '+r.known+' observed hours · '+(r.trip===null?'Incomplete stretch':r.trip?'Qualifying stretch':'Below target')+'</p>'
  }).join('')+'</details>';
  $('detail').append(box)
 })
}
$('filters').oninput=()=>{sequence++;$('results').hidden=true;$('go').disabled=!manifest;$('status').textContent='Rebuild to apply changes.'};
$('h0').onchange=$('h1').onchange=hours;
$('filters').onsubmit=e=>{e.preventDefault();build()};
$('filters').onreset=e=>{e.preventDefault();if(defaults){m=3;day=1;populate({});build(true)}};
$('metric').onchange=()=>{q.metric=$('metric').value;render()};
$('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('share').textContent='Copied'}catch{prompt('Copy link',location.href)}};
$('csv').onclick=()=>{
 const lines=['Station,Local date,Usable hours,Comfortable hours,Good day,Qualifying start,Consecutive days,First hour,Last hour,Minimum hours,Measure,Min F,Max F,Wind cap mph,Precipitation'];
 stats.forEach((s,i)=>s.records.forEach(r=>lines.push([ids[i],stamp(r.day),r.known,r.count,r.ok??'',r.trip??'',q.run,q.h0,q.h1,q.required,q.measure,q.low,q.high,q.wind??'',q.rain].join(','))));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}));a.download=ids.join('-')+'-comfort.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
async function init(){
 manifest=await (await fetch('../data/hourly.json',{cache:'no-cache'})).json();
 for(const [id,s] of Object.entries(manifest.stations))s.name=globalThis.CityNames?.[id]||s.name;
 if(manifest.eventVersion!==2)throw Error();
 for(const id of Object.keys(manifest.stations).sort())for(const k of ['a','b'])$(k).add(new Option(id+' · '+manifest.stations[id].name,id));
 for(let i=0;i<24;i++)for(const id of ['h0','h1'])$(id).add(new Option(hour(i),i));
 for(let i=1;i<=14;i++)$('run').add(new Option(i,i));
 for(let y=1991;y<=manifest.eventLast;y++)for(const id of ['y0','y1'])$(id).add(new Option(y,y));
 defaults={a:'KPSM',b:'KMLB',h0:6,h1:18,low:50,high:100,required:8,run:3,measure:'feels',y0:1991,y1:manifest.last,wind:'',rain:'any',metric:'trip'};
 populate(params);await build(true)
}
init().catch(e=>{$('status').textContent='Airport list unavailable. Reload to retry.';console.error(e)})
})();
