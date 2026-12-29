'use strict';
(()=>{
const $=id=>document.getElementById(id), months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const hour=h=>(h%12||12)+(h<12?' AM':' PM'),date=i=>new Date(epoch+dayMs*i).toISOString().slice(0,10);
const temp=x=>x==null||x===missing?'—':Math.round(x/100)+'°', pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—',num=x=>x.toLocaleString('en-US');
const coast={KPSM:'Portsmouth',KBVY:'Beverly',KPWM:'Portland',KBOS:'Boston'};
const inland={KMHT:'Manchester',KDAW:'Rochester',KCON:'Concord',KSFM:'Sanford',K1P1:'Plymouth',KLEB:'Lebanon',KBTV:'Burlington',KORH:'Worcester'};
let manifest,defaults,q,F,R,seq=0,selected,dates=[],limit;
const cache=new Map();
function fill(id,list){
 for(const [value,text] of list)$(id).add(new Option(text,value))
}
function set(values){
 for(const [key,fallback] of Object.entries(defaults)){
  const el=$(key);el.value=values[key]??fallback;
  if(!el.value||!el.validity.valid)el.value=fallback
 }
 $('extra').open=$('wind').value==='sector'
}
async function chunk(path,size){
 if(!cache.has(path)){
  if(cache.size>=65)cache.delete(cache.keys().next().value);
  const task=fetch('../data/'+path).then(async r=>{
   if(!r.ok)throw Error(path);
   const bytes=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   return unpack(bytes,size)
  }).catch(err=>{cache.delete(path);throw err});
  cache.set(path,task)
 }
 return cache.get(path)
}
async function load(x,token){
 const fields={},jobs=[],last=manifest.eventLast;
 const window={from:x.y0+'-01-01',to:x.y1+'-12-31',last,rules:[['Tdelta3']]};
 for(const [field,id,k] of [['a',x.coast,'T'],['b',x.inland,'T'],['w',x.coast,'W'],['d',x.coast,'D']]){
  const arr=fields[field]=new Int32Array(24*offset(last+1)).fill(missing);
  for(const [file,start,size] of parts(window,k)){
   jobs.push(async()=>arr.set(await chunk(id+'/events-v2/'+file+'.gzdata',size),start))
  }
 }
 let done=0,total=jobs.length;
 await Promise.all(Array.from({length:6},async()=>{
  while(token===seq&&jobs.length){
   await jobs.shift()();
   if(token===seq)$('status').textContent='Matching observations · '+(++done)+' / '+total+' files'
  }
 }));
 return fields
}
function saveURL(){
 const url=new URL(location.href);url.hash='';
 url.search=new URLSearchParams({...q,wind:q.wind?'sector':'all',pattern:$('pattern').value});
 if(selected&&$('trace').dataset.link==='yes')url.searchParams.set('day',date(selected.day));
 history.replaceState(null,'',url);$('copy').textContent='Copy link'
}
function resetView(){
 seq++;$('results').hidden=true;$('go').disabled=!manifest;$('status').textContent='Select Compare hours to update.'
}
async function run(day='',auto=false){
 const token=++seq,x={};
 for(const k in defaults)x[k]=typeof defaults[k]==='number'?+$(k).value:$(k).value;
 x.wind=x.wind==='sector';
 $('results').hidden=true;
 if(x.y0>x.y1||x.h0>x.h1){$('status').textContent='Choose an end year and hour at or after the start.';return}
 $('go').disabled=true;$('status').textContent='Loading matched hours…';
 try{
  const fields=await load(x,token);if(token!==seq)return;
  q=x;F=fields;
  const end=Math.min(offset(x.y1+1),1+(Date.parse(manifest.eventThrough)-epoch)/dayMs);
  R=compareCoast(q,F,offset(x.y0),end);
  $('status').textContent='';$('results').hidden=false;
  summary();matrix();scatter();showDays(day);saveURL();
  if(auto&&day&&selected&&date(selected.day)===day)$('trace').scrollIntoView({block:'center'});
  if(!auto)$('hero').scrollIntoView({block:'start'})
 }catch(e){
  if(token===seq){seq++;$('go').disabled=false;$('results').hidden=true;$('status').textContent='Could not read the archive. Select Compare hours to retry.';console.error(e)}
 }finally{if(token===seq)$('go').disabled=false}
}
function summary(){
 const n=R.selected.length,avg=R.sum/n,year=q.y0===q.y1?q.y0:q.y0+'–'+q.y1;
 $('summary').textContent=coast[q.coast]+' vs. '+inland[q.inland]+' · '+year+' · '+months[q.m0-1]+'–'+months[q.m1-1]+' · '+hour(q.h0)+'–'+hour(q.h1)+' ET · '+(q.wind?q.dir0+'–'+q.dir1+'° at ≥'+q.speed+' mph':'All winds');
 $('mean').textContent=n?temp(Math.abs(avg))+'F':'No pairs';
 $('direction').textContent=!n?'Try a wider period or remove the wind filter.':Math.abs(avg)<5?'Average temperatures were equal to 0.1°F':(avg>0?'Warmer inland':'Warmer at the coast')+' on average across '+num(n)+' hours';
 $('freq').textContent=pct(R.hits,n);$('threshold').textContent=num(R.hits)+' hours at least '+q.gap+'°F warmer inland';
 $('loss').textContent=pct(R.missed,R.warm);$('warmth').textContent=num(R.missed)+' of '+num(R.warm)+' inland hours ≥'+q.warm+'°F stayed below that at the coast';
 $('coverage').textContent=num(R.paired)+' of '+num(R.possible)+' temperature pairs available ('+pct(R.paired,R.possible)+') · '+num(R.possible-R.paired)+' missing'+(q.wind?' · '+num(R.paired-R.windKnown)+' pairs missing wind data':'')+(q.y1===manifest.eventLast?' · Preliminary through '+manifest.eventThrough:'');
 $('axes').textContent='Horizontal · '+q.coast+' °F. Vertical · '+q.inland+' °F.';
 $('csv').disabled=!n;$('cName').textContent=q.coast;$('iName').textContent=q.inland
}
function matrix(){
 const root=$('matrix');root.replaceChildren();
 for(let h=-1;h<24;h++){
  const l=document.createElement('span');l.textContent=h>=0&&h%3===0?String(h):'';root.append(l)
 }
 let focus;
 R.cells.forEach(({n,sum},i)=>{
  const m=Math.floor(i/24),h=i%24;
  if(h===0){const label=document.createElement('span');label.textContent=months[m];root.append(label)}
  const b=document.createElement('button'),v=sum/n;
  b.style.background=n<10?'#e2e8e7':'color-mix(in srgb,'+(v>=0?'#146491':'#a54321')+' '+Math.min(100,Math.abs(v)/12)+'%,#f7f5ee)';
  b.title=months[m]+' · '+hour(h)+' ET · '+(n<10?'Insufficient data':(v>0?'+':'')+temp(v)+'F inland minus coast')+' · '+num(n)+' pairs';
  b.setAttribute('aria-label',b.title);
  b.onclick=()=>{root.querySelector('.active')?.classList.remove('active');b.classList.add('active');$('cell').textContent=b.title};
  if(m===q.m0-1&&h===q.h0)focus=b;
  root.append(b)
 });
 focus.click()
}
function canvas(id){
 const c=$(id),w=c.clientWidth,h=c.clientHeight,dpr=window.devicePixelRatio||1;
 c.width=w*dpr;c.height=h*dpr;
 const ctx=c.getContext('2d');ctx.scale(dpr,dpr);ctx.font='11px system-ui';ctx.fillStyle='#44616a';
 return {ctx,w,h}
}
function line(ctx,x,y,x2,y2,color,width=1){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
}
function scatter(){
 const {ctx,w,h}=canvas('scatter');
 if(!R.selected.length){ctx.fillText('No matching hours',20,40);return}
 let lo=Infinity,hi=-Infinity,max=0;
 const bins=[];
 for(const [id,n] of R.scatter){
  const x=Math.floor(id/1000),y=id-x*1000-300;
  bins.push([2*x+1,2*y+1,n]);lo=Math.min(lo,x*2,y*2);hi=Math.max(hi,x*2+2,y*2+2);max=Math.max(max,n)
 }
 lo=Math.floor(lo/10)*10;hi=Math.ceil(hi/10)*10;
 const size=Math.min(w-42,h-33),left=(w-size)/2+8,step=size/(hi-lo);
 const X=v=>left+(v-lo)*step,Y=v=>h-24-(v-lo)*step;
 ctx.textAlign='center';
 for(let i=lo;i<=hi;i+=hi-lo>100?20:10){
  line(ctx,X(i),Y(lo),X(i),Y(hi),'#e1eae8');line(ctx,X(lo),Y(i),X(hi),Y(i),'#e1eae8');
  ctx.fillText(i,X(i),h-6);ctx.fillText(i,left-16,Y(i)+4)
 }
 for(const [x,y,n] of bins){
  ctx.fillStyle='rgba(0,105,111,'+(.12+.88*Math.log1p(n)/Math.log1p(max))+')';ctx.fillRect(X(x-1),Y(y+1),step*2,step*2)
 }
 line(ctx,X(lo),Y(lo),X(hi),Y(hi),'#b05026',1.5)
}
function showDays(day){
 const split=$('pattern').value==='split';
 dates=R.days.map(r=>({day:r.day,...(split?r.diverge:r.peak)})).filter(r=>r.i!==undefined).sort((a,b)=>b.gap-a.gap||b.day-a.day);
 $('cases').textContent=num(dates.length)+' dates · '+(split?'Coast fell ≥5°F while inland rose over 3 hours. ':'')+'Each date shows its largest qualifying inland minus coastal difference. Select a date for its hourly trace.';
 $('days').scrollTop=0;limit=35;selected=dates.find(r=>date(r.day)===day)||dates[0];
 $('trace').dataset.link=selected&&date(selected.day)===day?'yes':'no';
 $('trace').hidden=!selected;
 table();if(selected)trace()
}
function table(){
 const list=$('rows');list.replaceChildren();
 const rows=dates.slice(0,limit);
 if(selected&&!rows.includes(selected))rows.unshift(selected);
 for(const item of rows){
  const {i,day,gap}=item,tr=document.createElement('tr');
  tr.classList.toggle('current',item===selected);
  tr.innerHTML='<td><button>'+date(day)+'</button></td><td>'+hour(i%24)+'</td><td class="c">'+temp(F.a[i])+'</td><td class="i">'+temp(F.b[i])+'</td><td>'+(gap>0?'+':'')+temp(gap)+'</td>';
  tr.querySelector('button').onclick=()=>{selected=item;$('trace').dataset.link='yes';list.querySelector('.current')?.classList.remove('current');tr.classList.add('current');trace();saveURL();$('trace').scrollIntoView({block:'center'})};list.append(tr)
 }
 $('more').hidden=limit>=dates.length
}
function trace(){
 const {i,day}=selected;
 $('case').textContent=date(day)+' · '+hour(i%24)+' ET';
 $('desc').textContent='Coastal wind '+(F.w[i]===missing?'unavailable':F.w[i]===0?'calm':(F.d[i]===missing?'direction unavailable':F.d[i]/100+'°')+' at '+(F.w[i]/100).toFixed(1)+' mph')+($('pattern').value==='split'?' · 3-hour changes '+temp(F.a[i]-F.a[i-3])+' coast, +'+temp(F.b[i]-F.b[i-3])+' inland':'');
 const [year,m,d]=date(day).split('-');
 $('links').innerHTML=[q.coast,q.inland].map((code,j)=>'<a class="'+(j?'i':'c')+'" href="../#/'+code+'/'+year+'-'+year+'/h/'+year+'/'+Number(m)+'/'+Number(d)+'">● '+code+' · '+temp(j?F.b[i]:F.a[i])+'F ↗</a>').join('');
 plotDay()
}
function plotDay(){
 const {i,day}=selected,{ctx,w,h}=canvas('dayPlot');
 const series=[F.a,F.b].map(a=>Array.from(a.slice(day*24,day*24+24),x=>x===missing?null:x/100)),values=series.flat().filter(v=>v!==null);
 const min=Math.floor((Math.min(...values)-1)/5)*5,max=Math.ceil((Math.max(...values)+1)/5)*5;
 const X=x=>32+(w-48)*x/23,Y=y=>h-24-(h-36)*(y-min)/(max-min);
 ctx.textAlign='center';
 for(let t=min;t<=max;t+=max-min>35?10:5){line(ctx,32,Y(t),w-16,Y(t),'#dde8e6');ctx.fillText(t+'°',14,Y(t)+4)}
 for(let j=0;j<24;j+=3)ctx.fillText(hour(j),X(j),h-5);
 line(ctx,X(i%24),12,X(i%24),h-24,'#748b8e');
 series.forEach((row,k)=>row.forEach((t,j)=>{
  if(t===null)return;
  const col=k?'#ae4a22':'#0e7290';
  if(j&&row[j-1]!==null)line(ctx,X(j-1),Y(row[j-1]),X(j),Y(t),col,2);
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(X(j),Y(t),j===i%24?4:1.7,0,2*Math.PI);ctx.fill()
 }))
}
$('filters').oninput=resetView;
$('filters').onsubmit=e=>{e.preventDefault();run()};
$('wind').onchange=()=>{$('extra').open=$('wind').value==='sector'};
$('pattern').onchange=()=>{showDays();saveURL()};
$('more').onclick=()=>{limit+=50;table()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Copied'}catch{prompt('Copy this link',location.href)}};
$('csv').onclick=()=>{
 const rows=['Date_ET,Hour_ET,'+q.coast+'_F,'+q.inland+'_F,Inland_minus_coast_F,Coast_wind_from_deg,Coast_wind_mph'];
 for(const i of R.selected)rows.push([date(Math.floor(i/24)),i%24,F.a[i]/100,F.b[i]/100,(F.b[i]-F.a[i])/100,F.d[i]===missing?'':F.d[i]/100,F.w[i]===missing?'':F.w[i]/100].join(','));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.join('\r\n')],{type:'text/csv'}));a.download=q.coast+'-'+q.inland+'-paired.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
window.addEventListener('resize',()=>{if(!$('results').hidden){scatter();if(selected)plotDay()}});
async function init(){
 const res=await fetch('../data/hourly.json',{cache:'no-cache'});manifest=await res.json();
 for(const [id,s] of Object.entries(manifest.stations))s.name=globalThis.CityNames?.[id]||s.name;
 if(manifest.eventVersion!==2)throw Error('Archive version');
 for(const [id,map] of Object.entries({coast,inland}))fill(id,Object.entries(map).filter(([k])=>manifest.stations[k]?.tz==='America/New_York').map(([k,n])=>[k,n+' · '+k]));
 for(const s of ['0','1']){
  fill('y'+s,Array.from({length:manifest.eventLast-1990},(_,i)=>[i+1991,i+1991]));
  fill('m'+s,months.map((m,i)=>[i+1,m]));fill('h'+s,Array.from({length:24},(_,i)=>[i,hour(i)]))
 }
 defaults={coast:'KPSM',inland:'KMHT',y0:1991,y1:manifest.last,m0:4,m1:6,h0:12,h1:17,wind:'all',dir0:45,dir1:160,speed:3,warm:70,gap:20};
 $('reset').disabled=false;
 const values=Object.fromEntries(new URLSearchParams(location.search));
 set(values);$('pattern').value=values.pattern==='split'?'split':'peak';
 $('reset').onclick=()=>{set({});$('pattern').value='peak';run('',true)};
 $('go').disabled=false;await run(values.day,true)
}
init().catch(e=>{$('status').textContent='Station list unavailable. Reload to retry.';console.error(e)})
})();
