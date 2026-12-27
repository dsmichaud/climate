// Fast path for archived stations. Independent of the full-record report loader.
(()=>{
const dlg=document.createElement('dialog');
dlg.id='hourlyClimate';
dlg.innerHTML=`<style>
#hourlyClimate{width:min(850px,96vw);max-width:96vw;max-height:93dvh;background:#f6f8f7;color:#173746;border:none;border-radius:16px;padding:0 18px 20px;margin:auto;overflow:auto;font:15px/1.45 system-ui;font-variant-numeric:tabular-nums;overscroll-behavior:contain}
#hourlyClimate::backdrop{background:#092632aa}
#hourlyClimate *{box-sizing:border-box}
#hourlyClimate .top{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;background:#f6f8f7;padding:12px 0;font:26px Georgia}
#hourlyClimate button,#hourlyClimate select{border:1px solid #b8cece;padding:7px;color:#104d50;background:white;border-radius:7px;min-height:39px;font:16px system-ui;min-width:0;cursor:pointer}
#hourlyClimate select{display:block;width:100%;margin-top:4px}
#hourlyClimate .ctrl{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#hourlyClimate .double{grid-column:span 2}
#hourlyClimate label,#hourlyClimate small,#hourlyClimate summary{font:13px/1.4 system-ui;color:#41606b;display:block}
#hourlyClimate .panel{background:white;border:1px solid #d6e4e1;border-radius:10px;margin-top:10px;padding:12px}
#hourlyClimate .cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#hourlyClimate .card{background:#123f47;color:#fff;border-radius:10px;padding:12px;margin-top:10px}
#hourlyClimate .card small{color:#cce3df}
#hourlyClimate b{font-weight:650}
#hourlyClimate strong{font-size:22px;display:block;color:#ffdea1}
#hourlyClimate svg{width:100%;display:block;height:auto;cursor:crosshair}
#hourlyClimate summary{cursor:pointer;font-weight:bold;padding:12px 0}
#hourlyClimate .scroll{overflow:auto}
#hourlyClimate table{font-size:14px;width:100%;border-collapse:collapse;white-space:nowrap}
#hourlyClimate td,#hourlyClimate th{padding:7px;text-align:right;border-bottom:1px solid #cdd}
#hourlyClimate tr.active{background:#d5ece7}
#hourlyClimate [hidden]{display:none!important}
#hourlyClimate .live{margin:10px 0 0;color:#075b58}
#hourlyClimate .hint{margin-top:8px}
@media(max-width:650px){#hourlyClimate{padding:0 11px 16px}#hourlyClimate .ctrl{grid-template-columns:repeat(2,minmax(0,1fr))}#hourlyClimate .card{padding:9px}#hourlyClimate .panel{padding:9px}#hourlyClimate .top{font-size:23px}}
</style>
<div class="top">Hourly climate<button id="hx" aria-label="Close hourly climate">Close ×</button></div>
<div class="ctrl">
<label class="double">Station<select id="hs"></select></label>
<label>Compare with<select id="hb"><option value="">Off</option></select></label>
<label>Baseline<select id="hp"></select></label>
<label>Month<select id="hm"></select></label><label>Day<select id="hd"></select></label>
<label>Local hour<select id="hh"></select></label><label>Measure<select id="hv"></select></label>
</div>
<small id="ha" class="hint" role="status"></small><div id="hout"></div>
<details><summary>Methods, coverage and limitations</summary>
Airport observations from the Iowa Environmental Mesonet, using the full report’s nearest-hour rules and quality checks. Each station uses local clock time. A repeated fall hour contributes at most once. The spring gap remains missing. Years shown count actual samples, including partial years. No gaps are filled. Exact records use only the selected date and hour. Ties show the earliest low and latest high.
<br><br>Temperature and dew point curves and live ranks pool the same hour within ±7 calendar days, with at least 30 readings. February 29 joins February 28 only in that window. Ranks split ties. Other curves use exact samples. Heat index requires at least 80°F and a dew point. Wind chill requires ≤50°F and wind above 3 mph. Gusts count reported gusts only.
<br><br>Weather percentages count coded occurrences among routine reports. Missing codes and observing changes can understate frequencies. Sky, wind and visibility use their own valid counts. Forecast flags compare NWS point forecasts with station observations for this baseline and require at least ten exact years. A flag is a potential exceedance, not an observed record.
</details>`;
document.body.append(dlg);
const $=id=>dlg.querySelector('#h'+id),v=id=>$(id).value,cache=new Map(),live=new Map();
const months='January February March April May June July August September October November December'.split(' ');
const names=['Temperature','Dew point','Humidity','Wind speed','Gust','Visibility','Heat index','Wind chill'],units=['°F','°F','%',' mph',' mph',' mi','°F','°F'];
const hour=i=>(i%12||12)+(i<12?' AM':' PM'),days=[31,29,31,30,31,30,31,31,30,31,30,31];
const opt=(id,t,x)=>$(id).add(new Option(t,x)),fmt=(n,u='',measure=u)=>Number.isFinite(n)?(measure==='°F'?Math.round(n):+n.toFixed(1))+u:'—';
months.forEach((m,i)=>opt('m',m,i+1));names.forEach((n,i)=>opt('v',n,i));
for(let i=0;i<24;i++)opt('h',hour(i),i);
let manifest,seq=0,notice='',initialized=false;
function fillDays(){
 const d=+v('d')||1;$('d').replaceChildren();
 for(let i=1;i<=days[v('m')-1];i++)opt('d',i,i);
 $('d').value=Math.min(d,days[v('m')-1])
}
function clock(at,tz){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:tz,month:'numeric',day:'numeric',hour:'numeric',hourCycle:'h23',minute:'numeric'}).formatToParts(at);
 return Object.fromEntries(parts.map(p=>[p.type,+p.value]))
}
async function open(id){
 $('out').replaceChildren();if(!dlg.open)dlg.showModal();
 $('a').textContent='Loading hourly climate…';
 try{
 if(!initialized){
 const r=await fetch('data/hourly.json',{cache:'no-cache'});if(!r.ok)throw Error();
 manifest=await r.json();
 const last=manifest.last;
 for(let station of Object.keys(manifest.stations).sort()){
 opt('s',station+' · '+(globalThis.CityNames?.[station]||manifest.stations[station].name),station);opt('b',station,station)
 }
 for(let p of ['1991-2020','1991-'+last,(last-9)+'-'+last])opt('p',p.replace('-','–'),p);
 initialized=true
 }
 const ok=Object.hasOwn(manifest.stations,id);
 $('s').value=ok?id:(manifest.stations.KPSM?'KPSM':Object.keys(manifest.stations)[0]);
 notice=ok?'':'Station not archived. Showing '+v('s')+'. ';
 $('b').value='';let t=clock(Date.now(),manifest.stations[v('s')].tz);
 $('m').value=t.month;fillDays();$('d').value=t.day;$('h').value=t.hour;
 draw()
 }catch(e){$('a').textContent='Hourly data unavailable. Close and reopen to retry.'}
}
function pack(id,period,m){
 const key=id+'/hourly-'+period+'-'+m;
 if(!cache.has(key)){
 if(cache.size>=12)cache.delete(cache.keys().next().value);
 cache.set(key,fetch('data/'+key+'.gzdata').then(r=>{
 if(!r.ok)throw Error(key);
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
 }).catch(e=>{cache.delete(key);throw e}))
 }
 return cache.get(key)
}
const index=(d,h)=>(d-1)*24+h;
function rank(p,d,h,x,j){
 let below=0,n=0,ord=Core.doyOf(p.month-1,d);
 for(let k=-7;k<=7;k++)for(let a of p.samples[(ord+k+365)%365][h][j]){
 below+=a<x?1:a===x?0.5:0;n++
 }
 return n>=30?'percentile '+Math.round(100*below/n)+', n='+n:'insufficient history'
}
function current(id){
 if(live.has(id)&&Date.now()-live.get(id).time<180000)return live.get(id);
 let meta={...manifest.stations[id],id},item={time:Date.now(),fc:[],obs:null};live.set(id,item);
 function update(){if(dlg.open&&v('s')===id&&live.get(id)===item)draw()}
 Data.fetchRecent(meta).then(a=>{item.obs=a.filter(o=>Number.isFinite(o.value)&&Date.now()-o.at<10800000&&o.at<=Date.now()).sort((a,b)=>b.at-a.at)[0]}).catch(()=>{}).finally(()=>{item.obsDone=true;update()});
 (async()=>{
 const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();return (await r.json()).properties};
 const url=(await get('https://api.weather.gov/points/'+meta.lat.toFixed(4)+','+meta.lon.toFixed(4))).forecastHourly;
 if(!url?.startsWith('https://api.weather.gov/'))return;
 item.fc=(await get(url)).periods.filter(p=>Number.isFinite(p.temperature)&&Date.parse(p.endTime)>Date.now()).map(p=>({
 ...clock(Date.parse(p.startTime),meta.tz),t:p.temperatureUnit==='C'?p.temperature*1.8+32:p.temperature,
 td:Number.isFinite(p.dewpoint?.value)?p.dewpoint.value*1.8+32:null
 }))
 })().catch(()=>{}).finally(()=>{item.fcDone=true;update()});
 return item
}
function card(p,d,h,j){
 let s=p.rows[index(d,h)][j],u=units[j],possible=0;
 for(let y=p.from;y<=p.to;y++)if(p.month!==2||d!==29||new Date(Date.UTC(y,1,29)).getUTCDate()===29)possible++;
 const best=p.rows.filter((r,i)=>i%24===h&&r[j]).sort((a,b)=>b[j][7]-a[j][7])[0];
 const ix=best?Math.floor(p.rows.indexOf(best)/24)+1:0;
 return '<div class="card"><small>'+p.id+' · '+hour(h)+' · '+(s?.[0]||0)+'/'+possible+' years</small>'+
 (s?'<strong>'+fmt(s[1],u)+' mean</strong><small>P10 / 50 / 90</small>'+[2,3,4].map(i=>fmt(s[i],'',u)).join(' / ')+'<br>Low '+fmt(s[5],u)+' · '+s[6]+'<br>High '+fmt(s[7],u)+' · '+s[8]:'No valid readings')+
 (best?'<small class="hint">Month high at '+hour(h)+'</small>'+fmt(best[j][7],u)+' · '+months[p.month-1].slice(0,3)+' '+ix+', '+best[j][8]:'')+'</div>'
}
function frequencies(c){
 const pct=(x,n)=>n?Math.round(1000*x/n)/10+'%':'—';
 function group(label,n,list){return '<b>'+label+' · '+n+'</b><br>'+list.join(' · ')}
 function dist(label,i,labels){
 let n=c.slice(i,i+labels.length).reduce((a,b)=>a+b,0);
 return group(label,n,labels.map((x,k)=>x+' '+pct(c[i+k],n)))
 }
 return [dist('Wind',0,['N','NE','E','SE','S','SW','W','NW','Calm']),dist('Sky',9,['Clear','Few','Scattered','Broken','Overcast / VV']),
 group('Reports',c[14],['Rain/drizzle','Snow','Fog','Thunder'].map((x,i)=>x+' '+pct(c[15+i],c[14]))),
 group('Visibility',c[19],[1,3,5].map((x,i)=>'Below '+x+' mi '+pct(c[20+i],c[19])))].join('<br><br>')
}
function graph(a,b,d,h,j,fc){
 const curve=p=>Array.from({length:24},(_,i)=>{
 let r=p.rows[index(d,i)],s=r[j];
 return j<2?r[9+j]?.slice(1):s?.slice(2,5)
 });
 let main=curve(a),other=b?curve(b):[],forecast=main.map((_,i)=>fc.find(x=>x.hour===i)?.[j?'td':'t']);
 let values=[...main.flat(),...other.flat(),...forecast].filter(Number.isFinite);
 if(!values.length)return '<small>No curve for this date.</small>';
 const lo=Math.floor(Math.min(...values))-1,hi=Math.ceil(Math.max(...values))+1;
 let w=dlg.clientWidth<540?370:720,x=i=>40+(w-59)*i/23,y=n=>158-140*(n-lo)/(hi-lo);
 let svg='<svg viewBox="0 0 '+w+' 188" role="img" aria-label="Hourly climate and forecast in local time">';
 for(let i=0;i<=4;i++){
 let t=lo+(hi-lo)*i/4;
 svg+='<path stroke="#e0e8e7" d="M40 '+y(t)+'H'+(w-14)+'"/><text x="34" y="'+(y(t)+4)+'" font-size="12" text-anchor="end">'+fmt(t,'',units[j])+'</text>'
 }
 for(let i of [0,4,8,12,16,20,23])svg+='<text x="'+x(i)+'" y="179" text-anchor="middle" font-size="12">'+i+'</text>';
 for(let i=1;i<24;i++)if(main[i]&&main[i-1])svg+='<polygon fill="#d0e7ee" points="'+[[i-1,0],[i,0],[i,2],[i-1,2]].map(([k,f])=>x(k)+','+y(main[k][f])).join(' ')+'"/>';
 function line(arr,color){
 arr.forEach((n,i)=>{if(Number.isFinite(n)){
 if(Number.isFinite(arr[i-1]))svg+='<path fill="none" stroke="'+color+'" stroke-width="2.3" d="M'+x(i-1)+' '+y(arr[i-1])+'L'+x(i)+' '+y(n)+'"/>';
 svg+='<circle fill="'+color+'" cx="'+x(i)+'" cy="'+y(n)+'" r="'+(i===h?4:1.7)+'"/>'
 }})
 }
 svg+='<path stroke="#596873" stroke-dasharray="4 3" d="M'+x(h)+' 8V159"/>';
 line(main.map(s=>s?.[1]),'#11635e');line(other.map(s=>s?.[1]),'#b7551a');line(forecast,'#972f68');
 return svg+'</svg><small><b style="color:#11635e">'+a.id+' median</b> · P10–90 shading'+(b?' · <b style="color:#b7551a">'+b.id+' median</b>':'')+(forecast.some(Number.isFinite)?' · <b style="color:#972f68">NWS forecast</b>':'')+' · '+(j<2?'±7 days':'Exact date')+'</small>'
}
async function draw(){
 const token=++seq,id=v('s'),m=+v('m'),d=+v('d'),h=+v('h'),j=+v('v'),period=v('p'),tz=manifest.stations[id].tz;
 if(v('b')===id)$('b').value='';
 const other=v('b'),item=current(id);
 $('a').textContent='Loading '+id+'…';
 try{
 const [a,b]=await Promise.all([pack(id,period,m),other?pack(other,period,m):null]);
 if(token!==seq)return;
 let fc=j<2?item.fc.filter(f=>f.month===m&&f.day===d):[],u=units[j],s=a.rows[index(d,h)];
 $('a').textContent=notice+months[m-1]+' '+d+' · '+hour(h)+' local · '+id+' · '+tz;
 $('out').innerHTML='<div class="cards"'+(!b?' style="grid-template-columns:1fr"':'')+'>'+card(a,d,h,j)+(b?card(b,d,h,j):'')+'</div>'+
 '<div id="hlive" class="live"></div><div class="panel"><b>'+names[j]+' · '+u+' · '+months[m-1].slice(0,3)+' '+d+'</b>'+
 graph(a,b,d,h,j,fc)+'<small>Tap the graph to select an hour.</small><div id="hfc"></div></div>'+
 '<details><summary>'+id+' · All 24 hours and records</summary><div class="scroll"><table><thead><tr><th>Hour</th><th>Mean</th><th>Low</th><th>High</th><th>Years</th></tr></thead><tbody>'+
 Array.from({length:24},(_,i)=>{let t=a.rows[index(d,i)][j];return '<tr class="'+(h===i?'active':'')+'"><td>'+hour(i)+'</td><td>'+fmt(t?.[1],'',u)+'</td><td>'+fmt(t?.[5],'',u)+(t?' ('+t[6]+')':'')+'</td><td>'+fmt(t?.[7],'',u)+(t?' ('+t[8]+')':'')+'</td><td>'+(t?.[0]||0)+'</td></tr>'}).join('')+'</tbody></table></div></details>'+
 '<div class="panel"><b>'+id+' · '+hour(h)+' frequencies</b><small>Exact date · counts by measure</small><br>'+frequencies(s[8])+'</div>';
 const svg=dlg.querySelector('svg');
 if(svg)svg.onclick=e=>{let r=svg.getBoundingClientRect(),w=svg.viewBox.baseVal.width;$('h').value=Math.max(0,Math.min(23,Math.round(((e.clientX-r.left)*w/r.width-40)*23/(w-59))));draw()};
 if(item.obs){
 const t=clock(item.obs.at,tz),at=clock(Math.floor((item.obs.at+1800000)/3600000)*3600000,tz);
 const livePack=await pack(id,period,at.month);
 if(token!==seq)return;
 const describe=(x,k)=>fmt(x,'°F')+' ('+rank(livePack,at.day,at.hour,Math.round(x*100)/100,k)+')';
 $('live').textContent=id+' at '+t.hour+':'+String(t.minute).padStart(2,'0')+' local · '+describe(item.obs.value,0)+(Number.isFinite(item.obs.td)?' · Dew point '+describe(item.obs.td,1):'')
 }else $('live').textContent=item.obsDone?'No station temperature in the last 3 hours.':'Checking recent reports…';
 if(j<2){
 let f=fc.find(f=>f.hour===h),x=f?.[j?'td':'t'];
 if(Number.isFinite(x))$('fc').textContent='Forecast '+fmt(x,u)+' · '+rank(a,d,h,x,j);
 const threats=[];
 for(const month of new Set(item.fc.map(f=>f.month))){
 const p=await pack(id,period,month);if(token!==seq)return;
 for(let f of item.fc.filter(f=>f.month===month)){
 const stats=p.rows[index(f.day,f.hour)][j],temp=f[j?'td':'t'];
 if(stats?.[0]>=10&&Number.isFinite(temp)&&(temp>stats[7]||temp<stats[5]))threats.push({f,temp,limit:temp>stats[7]?stats[7]:stats[5]})
 }}
 let msg=document.createElement('small');msg.className='hint';
 msg.textContent=!item.fcDone?'Checking NWS forecast…':!item.fc.length?'NWS hourly forecast unavailable.':threats.length?threats.length+' forecast hours beyond sampled '+names[j].toLowerCase()+' records · '+period:'No forecast exceedances found among hours with ≥10 years.';
 $('fc').append(msg);
 if(threats.length){
 const list=document.createElement('select');list.setAttribute('aria-label','Forecast record candidates');list.add(new Option('View potential records',''));
 threats.forEach(({f,temp,limit},i)=>list.add(new Option(f.month+'/'+f.day+' '+hour(f.hour)+' · '+fmt(temp,u)+' vs '+fmt(limit,u),i)));
 list.onchange=()=>{if(list.value==='')return;let f=threats[list.value].f;$('m').value=f.month;fillDays();$('d').value=f.day;$('h').value=f.hour;draw()};$('fc').append(list)
 }
 }
 }catch(e){if(token===seq){$('a').textContent='Could not load this month. Change the selection to retry.';if(!$('out').querySelector('.card'))$('out').replaceChildren()}console.warn(e)}
}
for(let k of ['m','d','h','v','p','s','b'])$(k).onchange=()=>{if(k==='m')fillDays();notice='';$('out').replaceChildren();draw()};
$('x').onclick=()=>dlg.close();
dlg.onclose=()=>{seq++;const u=new URL(location.href);u.searchParams.delete('hourly');history.replaceState(history.state,'',u)};
document.addEventListener('click',e=>{const a=e.target.closest('[data-hourly]');if(!a||e.ctrlKey||e.metaKey)return;e.preventDefault();open(a.dataset.hourly||'KPSM')});
setInterval(()=>{if(dlg.open&&initialized&&document.visibilityState==='visible'&&Date.now()-(live.get(v('s'))?.time||0)>=180000)draw()},60000);
let id=new URL(location.href).searchParams.get('hourly');if(id)open(id.toUpperCase())
})();
